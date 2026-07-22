import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

function getHost(): string {
  const host = process.env.DATABRICKS_HOST;
  if (!host) throw new Error("DATABRICKS_HOST not set (e.g. https://adb-xxx.azuredatabricks.net)");
  return host.replace(/\/$/, "");
}

function getToken(): string {
  const token = process.env.DATABRICKS_TOKEN;
  if (!token) throw new Error("DATABRICKS_TOKEN not set");
  return token;
}

async function databricksFetch(path: string, options?: RequestInit): Promise<unknown> {
  const host = getHost();
  const token = getToken();
  const res = await fetch(`${host}/api/2.0${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Databricks API ${res.status}: ${body}`);
  }
  return res.json();
}

export function createDatabricksServer(): McpServer {
  const server = new McpServer({ name: "databricks-mcp", version: "1.0.0" });

  server.tool(
    "databricks_list_catalogs",
    "List all catalogs in the Unity Catalog",
    {
      max_results: z.number().optional().describe("Max results (default 100)"),
    },
    async ({ max_results }) => {
      try {
        const params = max_results ? `?max_results=${max_results}` : "";
        const data = await databricksFetch(`/unity-catalog/catalogs${params}`) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "databricks_list_schemas",
    "List schemas within a catalog",
    {
      catalog_name: z.string().describe("Catalog name"),
      max_results: z.number().optional().describe("Max results (default 100)"),
    },
    async ({ catalog_name, max_results }) => {
      try {
        const params = new URLSearchParams({ catalog_name });
        if (max_results) params.set("max_results", String(max_results));
        const data = await databricksFetch(`/unity-catalog/schemas?${params}`) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "databricks_list_tables",
    "List tables in a schema",
    {
      catalog_name: z.string().describe("Catalog name"),
      schema_name: z.string().describe("Schema name"),
      max_results: z.number().optional().describe("Max results (default 100)"),
    },
    async ({ catalog_name, schema_name, max_results }) => {
      try {
        const params = new URLSearchParams({ catalog_name, schema_name });
        if (max_results) params.set("max_results", String(max_results));
        const data = await databricksFetch(`/unity-catalog/tables?${params}`) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "databricks_get_table",
    "Get detailed information about a specific table including columns",
    {
      table_name: z.string().describe("Full table name (catalog.schema.table)"),
    },
    async ({ table_name }) => {
      try {
        const data = await databricksFetch(`/unity-catalog/tables/${encodeURIComponent(table_name)}`) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "databricks_execute_sql",
    "Execute a SQL statement on Databricks and return results",
    {
      sql: z.string().describe("SQL statement to execute"),
      warehouse_id: z.string().optional().describe("SQL warehouse ID to use"),
      catalog: z.string().optional().describe("Default catalog for the statement"),
      schema: z.string().optional().describe("Default schema for the statement"),
    },
    async ({ sql, warehouse_id, catalog, schema }) => {
      try {
        const stmtPayload: Record<string, unknown> = { statement: sql, format: "JSON_ARRAY" };
        if (warehouse_id) stmtPayload.warehouse_id = warehouse_id;
        if (catalog) stmtPayload.catalog = catalog;
        if (schema) stmtPayload.schema = schema;

        const data = await databricksFetch("/sql/statements", {
          method: "POST",
          body: JSON.stringify(stmtPayload),
        }) as Record<string, unknown>;

        const state = data.state as Record<string, unknown>;
        if (state?.state === "FAILED") {
          const errMsg = (state as Record<string, unknown>).error || "Statement failed";
          return { content: [{ type: "text", text: `Error: ${errMsg}` }], isError: true };
        }

        const result = data.result as Record<string, any>;
        const columns = (result?.column_information?.columns as Array<Record<string, string>>)?.map((c) => c.name) || [];
        const rows = (result?.data_array as unknown[][]) || [];
        const formatted = rows.map((row: unknown[]) => {
          const obj: Record<string, unknown> = {};
          columns.forEach((col, i) => { obj[col] = row[i]; });
          return obj;
        });

        return { content: [{ type: "text", text: JSON.stringify({ row_count: formatted.length, columns, data: formatted }, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "databricks_list_jobs",
    "List all jobs in the workspace",
    {
      max_results: z.number().optional().describe("Max results (default 20)"),
    },
    async ({ max_results }) => {
      try {
        const params = max_results ? `?limit=${max_results}` : "";
        const data = await databricksFetch(`/jobs/list${params}`) as Record<string, unknown>;
        const jobs = (data.jobs as Record<string, unknown>[]) || [];
        const summary = jobs.map((j) => ({
          job_id: j.job_id,
          name: j.name,
          created_time: j.created_time,
          schedule: j.schedule,
        }));
        return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "databricks_get_job",
    "Get detailed information about a specific job",
    {
      job_id: z.number().describe("Job ID"),
    },
    async ({ job_id }) => {
      try {
        const data = await databricksFetch(`/jobs/get?job_id=${job_id}`) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "databricks_list_volumes",
    "List volumes in a schema (Unity Catalog)",
    {
      catalog_name: z.string().describe("Catalog name"),
      schema_name: z.string().describe("Schema name"),
      max_results: z.number().optional().describe("Max results"),
    },
    async ({ catalog_name, schema_name, max_results }) => {
      try {
        const params = new URLSearchParams({ catalog_name, schema_name });
        if (max_results) params.set("max_results", String(max_results));
        const data = await databricksFetch(`/unity-catalog/volumes?${params}`) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  return server;
}
