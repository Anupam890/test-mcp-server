import "dotenv/config";
import express from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createServer as createSnowflakeServer } from "./server.js";
import { createGitHubServer } from "./github-server.js";
import { createDatabricksServer } from "./databricks-server.js";

const app = express();
app.use(cors());
app.use(express.json());

const transports = new Map<string, { transport: StreamableHTTPServerTransport; server: McpServer }>();

type ServerFactory = () => McpServer;

const SERVER_REGISTRY: Record<string, { factory: ServerFactory; description: string }> = {
  snowflake: { factory: createSnowflakeServer, description: "Snowflake Cortex AI" },
  github: { factory: createGitHubServer, description: "GitHub Repos, Issues, PRs" },
  databricks: { factory: createDatabricksServer, description: "Databricks SQL & Unity Catalog" },
};

function mountServerRoute(basePath: string, factory: ServerFactory) {
  app.post(basePath, async (req, res) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;

    if (sessionId && transports.has(sessionId)) {
      const { transport } = transports.get(sessionId)!;
      await transport.handleRequest(req, res, req.body);
      return;
    }

    const server = factory();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
    });

    transport.onclose = () => {
      const sid = (transport as unknown as { sessionId: string }).sessionId;
      transports.delete(sid);
    };

    await server.connect(transport);

    const sid = (transport as unknown as { sessionId: string }).sessionId;
    if (sid) transports.set(sid, { transport, server });

    await transport.handleRequest(req, res, req.body);
  });

  app.get(basePath, async (req, res) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;
    if (!sessionId || !transports.has(sessionId)) {
      res.status(400).json({ error: "Invalid or missing session ID" });
      return;
    }
    const { transport } = transports.get(sessionId)!;
    await transport.handleRequest(req, res);
  });

  app.delete(basePath, async (req, res) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;
    if (!sessionId || !transports.has(sessionId)) {
      res.status(400).json({ error: "Invalid or missing session ID" });
      return;
    }
    const { transport } = transports.get(sessionId)!;
    await transport.handleRequest(req, res);
    transports.delete(sessionId);
  });
}

// Mount each server on its own route
for (const [name, { factory }] of Object.entries(SERVER_REGISTRY)) {
  mountServerRoute(`/mcp/${name}`, factory);
}

// Also mount snowflake at /mcp for backward compatibility
mountServerRoute("/mcp", createSnowflakeServer);

// Health check
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    servers: Object.keys(SERVER_REGISTRY),
    active_sessions: transports.size,
  });
});

// List available servers
app.get("/servers", (_req, res) => {
  res.json(
    Object.entries(SERVER_REGISTRY).map(([id, { description }]) => ({
      id,
      description,
      endpoint: `/mcp/${id}`,
    }))
  );
});

const PORT = parseInt(process.env.PORT || "3001", 10);
app.listen(PORT, () => {
  console.log(`MCP Hub server running on port ${PORT}`);
  console.log(`Servers: ${Object.keys(SERVER_REGISTRY).join(", ")}`);
});
