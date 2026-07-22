import "dotenv/config";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const serverType = process.env.MCP_SERVER || "snowflake";

async function main() {
  let server;

  switch (serverType) {
    case "github": {
      const { createGitHubServer } = await import("./github-server.js");
      server = createGitHubServer();
      break;
    }
    case "databricks": {
      const { createDatabricksServer } = await import("./databricks-server.js");
      server = createDatabricksServer();
      break;
    }
    case "snowflake":
    default: {
      const { createServer } = await import("./server.js");
      server = createServer();
      break;
    }
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`[MCP] ${serverType} server running on stdio`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
