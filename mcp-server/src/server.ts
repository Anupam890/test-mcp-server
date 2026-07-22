import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { cortexComplete, executeQuery } from "./snowflake.js";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "snowflake-cortex-mcp",
    version: "1.0.0",
  });

  server.tool(
    "cortex_complete",
    "Send a prompt to Snowflake Cortex AI (Llama 3.1 70b) and get a completion response",
    {
      prompt: z.string().describe("The prompt to send to the model"),
      model: z
        .string()
        .optional()
        .describe("Model name (default: llama3.1-70b)"),
      temperature: z
        .number()
        .min(0)
        .max(1)
        .optional()
        .describe("Sampling temperature (0-1, default: 0.7)"),
      max_tokens: z
        .number()
        .optional()
        .describe("Maximum tokens in response (default: 4096)"),
    },
    async ({ prompt, model, temperature, max_tokens }) => {
      try {
        const response = await cortexComplete(prompt, model ?? "llama3.1-70b", {
          temperature,
          max_tokens,
        });
        return { content: [{ type: "text", text: response }] };
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Unknown error occurred";
        return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
      }
    }
  );

  server.tool(
    "cortex_summarize",
    "Summarize text using Snowflake Cortex AI",
    {
      text: z.string().describe("The text to summarize"),
    },
    async ({ text }) => {
      try {
        const escapedText = text.replace(/'/g, "\\'");
        const sql = `SELECT SNOWFLAKE.CORTEX.SUMMARIZE('${escapedText}') as summary`;
        const rows = await executeQuery(sql);
        const summary = (rows[0] as Record<string, string>).SUMMARY;
        return { content: [{ type: "text", text: summary }] };
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Unknown error occurred";
        return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
      }
    }
  );

  server.tool(
    "cortex_sentiment",
    "Analyze sentiment of text using Snowflake Cortex AI. Returns a score from -1 (negative) to 1 (positive)",
    {
      text: z.string().describe("The text to analyze sentiment for"),
    },
    async ({ text }) => {
      try {
        const escapedText = text.replace(/'/g, "\\'");
        const sql = `SELECT SNOWFLAKE.CORTEX.SENTIMENT('${escapedText}') as score`;
        const rows = await executeQuery(sql);
        const score = (rows[0] as Record<string, string>).SCORE;
        return {
          content: [{ type: "text", text: `Sentiment score: ${score}` }],
        };
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Unknown error occurred";
        return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
      }
    }
  );

  server.tool(
    "cortex_translate",
    "Translate text between languages using Snowflake Cortex AI",
    {
      text: z.string().describe("The text to translate"),
      from_language: z.string().describe("Source language (e.g., 'en', 'fr', 'es')"),
      to_language: z.string().describe("Target language (e.g., 'en', 'fr', 'es')"),
    },
    async ({ text, from_language, to_language }) => {
      try {
        const escapedText = text.replace(/'/g, "\\'");
        const sql = `SELECT SNOWFLAKE.CORTEX.TRANSLATE('${escapedText}', '${from_language}', '${to_language}') as translated`;
        const rows = await executeQuery(sql);
        const translated = (rows[0] as Record<string, string>).TRANSLATED;
        return { content: [{ type: "text", text: translated }] };
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Unknown error occurred";
        return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
      }
    }
  );

  server.tool(
    "snowflake_query",
    "Execute a SQL query against Snowflake and return results",
    {
      sql: z.string().describe("The SQL query to execute"),
    },
    async ({ sql }) => {
      try {
        const rows = await executeQuery(sql);
        return {
          content: [{ type: "text", text: JSON.stringify(rows, null, 2) }],
        };
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Unknown error occurred";
        return { content: [{ type: "text", text: `Error: ${msg}` }], isError: true };
      }
    }
  );

  return server;
}
