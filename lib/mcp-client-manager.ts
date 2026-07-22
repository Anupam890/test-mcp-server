import { Client } from "@modelcontextprotocol/sdk/client/index.js";

interface McpServerConfig {
  id: string;
  name: string;
  transport: "stdio" | "http";
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  enabled: boolean;
}

interface McpTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  serverName: string;
  serverId: string;
}

interface ConnectedServer {
  id: string;
  name: string;
  client: Client;
  tools: McpTool[];
}

function isVercel(): boolean {
  return !!process.env.VERCEL || !!process.env.VERCEL_ENV;
}

function getConfigFromEnv(): McpServerConfig[] {
  const servers: McpServerConfig[] = [];
  const configured = (process.env.MCP_SERVERS || "snowflake").split(",").map((s) => s.trim());

  for (const id of configured) {
    const upper = id.toUpperCase().replace(/-/g, "_");
    const name = process.env[`MCP_${upper}_NAME`] || id;
    const transport = (process.env[`MCP_${upper}_TRANSPORT`] || "http") as "stdio" | "http";
    const url = process.env[`MCP_${upper}_URL`];
    const command = process.env[`MCP_${upper}_COMMAND`];
    const argsRaw = process.env[`MCP_${upper}_ARGS`];

    const env: Record<string, string> = {};
    const envRaw = process.env[`MCP_${upper}_ENV`];
    if (envRaw) {
      for (const pair of envRaw.split(",")) {
        const [k, v] = pair.split("=");
        if (k && v) env[k.trim()] = v.trim();
      }
    }

    servers.push({
      id,
      name,
      transport: isVercel() ? "http" : transport,
      command: isVercel() ? undefined : command,
      args: argsRaw ? JSON.parse(argsRaw) : undefined,
      url,
      env,
      enabled: true,
    });
  }

  return servers;
}

async function readConfigFromFile(): Promise<McpServerConfig[]> {
  if (isVercel()) return getConfigFromEnv();

  try {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const configPath = path.join(process.cwd(), "mcp-config.json");
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, "utf-8"));
    }
  } catch {}

  return getConfigFromEnv();
}

class McpClientManager {
  private connections: Map<string, ConnectedServer> = new Map();
  private initialized = false;

  private async connectStdioServer(config: McpServerConfig): Promise<void> {
    if (this.connections.has(config.id)) return;

    const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");
    const path = await import("node:path");

    const nodeDir = path.dirname(process.execPath);
    const effectivePath = `${nodeDir}${path.delimiter}${process.env.PATH || ""}`;

    const transport = new StdioClientTransport({
      command: config.command!,
      args: config.args,
      env: {
        ...process.env as Record<string, string>,
        ...(config.env || {}),
        PATH: effectivePath,
      },
    });

    const client = new Client({ name: "orbitai-client", version: "1.0.0" });
    await client.connect(transport);

    const toolsResult = await client.listTools();
    const tools: McpTool[] = (toolsResult.tools || []).map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema as Record<string, unknown> | undefined,
      serverName: config.name,
      serverId: config.id,
    }));

    this.connections.set(config.id, { id: config.id, name: config.name, client, tools });
    console.log(`[MCP] Connected (stdio) to ${config.name} with ${tools.length} tools`);
  }

  private async connectHttpServer(config: McpServerConfig): Promise<void> {
    if (this.connections.has(config.id)) return;

    const { StreamableHTTPClientTransport } = await import("@modelcontextprotocol/sdk/client/streamableHttp.js");

    const transport = new StreamableHTTPClientTransport(
      new URL(config.url!),
      { requestInit: { headers: { "Content-Type": "application/json" } } }
    );

    const client = new Client({ name: "orbitai-client", version: "1.0.0" });
    await client.connect(transport);

    const toolsResult = await client.listTools();
    const tools: McpTool[] = (toolsResult.tools || []).map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema as Record<string, unknown> | undefined,
      serverName: config.name,
      serverId: config.id,
    }));

    this.connections.set(config.id, { id: config.id, name: config.name, client, tools });
    console.log(`[MCP] Connected (http) to ${config.name} with ${tools.length} tools`);
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    const configs = (await readConfigFromFile()).filter((s) => s.enabled);

    for (const config of configs) {
      try {
        if (config.transport === "http" && config.url) {
          await this.connectHttpServer(config);
        } else if (config.transport === "stdio" && config.command && !isVercel()) {
          await this.connectStdioServer(config);
        }
      } catch (err) {
        console.error(`[MCP] Failed to connect to ${config.name}:`, err instanceof Error ? err.message : err);
      }
    }

    this.initialized = true;
  }

  async getAvailableTools(): Promise<McpTool[]> {
    await this.initialize();
    const allTools: McpTool[] = [];
    for (const conn of this.connections.values()) {
      allTools.push(...conn.tools);
    }
    return allTools;
  }

  async callTool(toolName: string, args: Record<string, unknown>): Promise<string> {
    await this.initialize();

    for (const conn of this.connections.values()) {
      const tool = conn.tools.find((t) => t.name === toolName);
      if (tool) {
        try {
          const result = await conn.client.callTool({ name: toolName, arguments: args });
          const contents = result.content as Array<{ type: string; text?: string }>;
          return contents
            .filter((c) => c.type === "text" && c.text)
            .map((c) => c.text!)
            .join("\n") || JSON.stringify(result.content);
        } catch (err) {
          return `Error calling tool ${toolName}: ${err instanceof Error ? err.message : String(err)}`;
        }
      }
    }

    return `Tool "${toolName}" not found in any connected MCP server.`;
  }

  async disconnect(): Promise<void> {
    for (const conn of this.connections.values()) {
      try {
        await conn.client.close();
      } catch {}
    }
    this.connections.clear();
    this.initialized = false;
  }

  async refresh(): Promise<void> {
    await this.disconnect();
    await this.initialize();
  }
}

export const mcpClientManager = new McpClientManager();
