import { NextResponse } from "next/server";

export interface McpServerConfig {
  id: string;
  name: string;
  transport: "stdio" | "http";
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  enabled: boolean;
}

function isVercel(): boolean {
  return !!process.env.VERCEL || !!process.env.VERCEL_ENV;
}

function getDefaultConfig(): McpServerConfig[] {
  const servers: McpServerConfig[] = [];
  const configured = (process.env.MCP_SERVERS || "snowflake").split(",").map((s) => s.trim());

  for (const id of configured) {
    const upper = id.toUpperCase().replace(/-/g, "_");
    servers.push({
      id,
      name: process.env[`MCP_${upper}_NAME`] || id,
      transport: (process.env[`MCP_${upper}_TRANSPORT`] || "http") as "stdio" | "http",
      command: process.env[`MCP_${upper}_COMMAND`],
      args: process.env[`MCP_${upper}_ARGS`] ? JSON.parse(process.env[`MCP_${upper}_ARGS`]!) : undefined,
      url: process.env[`MCP_${upper}_URL`],
      env: process.env[`MCP_${upper}_ENV`]
        ? Object.fromEntries(process.env[`MCP_${upper}_ENV`]!.split(",").map((p) => p.split("=").map((s) => s.trim())))
        : undefined,
      enabled: true,
    });
  }

  return servers;
}

async function readConfigFromFile(): Promise<McpServerConfig[]> {
  if (isVercel()) return getDefaultConfig();

  try {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const configPath = path.join(process.cwd(), "mcp-config.json");
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, "utf-8"));
    }
  } catch {}

  return getDefaultConfig();
}

async function writeConfigToFile(config: McpServerConfig[]): Promise<boolean> {
  if (isVercel()) return false;

  try {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const configPath = path.join(process.cwd(), "mcp-config.json");
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  const config = await readConfigFromFile();
  return NextResponse.json(config);
}

export async function POST(request: Request) {
  if (isVercel()) {
    return NextResponse.json(
      { error: "Adding servers is not supported on Vercel. Configure via environment variables instead." },
      { status: 400 }
    );
  }

  const body = await request.json();
  const config = await readConfigFromFile();
  const newServer: McpServerConfig = {
    id: crypto.randomUUID(),
    ...body,
    enabled: body.enabled ?? true,
  };
  config.push(newServer);
  await writeConfigToFile(config);
  return NextResponse.json(newServer, { status: 201 });
}

export async function PUT(request: Request) {
  if (isVercel()) {
    return NextResponse.json(
      { error: "Updating servers is not supported on Vercel. Configure via environment variables instead." },
      { status: 400 }
    );
  }

  const body = await request.json();
  const config = await readConfigFromFile();
  const idx = config.findIndex((s) => s.id === body.id);
  if (idx === -1) {
    return NextResponse.json({ error: "Server not found" }, { status: 404 });
  }
  config[idx] = { ...config[idx], ...body };
  await writeConfigToFile(config);
  return NextResponse.json(config[idx]);
}

export async function DELETE(request: Request) {
  if (isVercel()) {
    return NextResponse.json(
      { error: "Deleting servers is not supported on Vercel. Configure via environment variables instead." },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  let config = await readConfigFromFile();
  config = config.filter((s) => s.id !== id);
  await writeConfigToFile(config);
  return NextResponse.json({ success: true });
}
