import { executeQuery } from "@/lib/snowflake";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "databases";
  const database = searchParams.get("database");
  const schema = searchParams.get("schema");
  const table = searchParams.get("table");

  try {
    let sql: string;
    switch (action) {
      case "databases":
        sql = "SHOW DATABASES";
        break;
      case "schemas":
        sql = database ? `SHOW SCHEMAS IN DATABASE "${database}"` : "SHOW SCHEMAS";
        break;
      case "tables":
        sql = database && schema
          ? `SHOW TABLES IN "${database}"."${schema}"`
          : "SHOW TABLES";
        break;
      case "columns":
        sql = database && schema && table
          ? `DESCRIBE TABLE "${database}"."${schema}"."${table}"`
          : "";
        break;
      case "preview":
        sql = database && schema && table
          ? `SELECT * FROM "${database}"."${schema}"."${table}" LIMIT 10`
          : "";
        break;
      default:
        return Response.json({ error: "Invalid action" }, { status: 400 });
    }

    if (!sql) return Response.json({ error: "Missing parameters" }, { status: 400 });

    const rows = await executeQuery(sql);
    return Response.json({ data: rows, action });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: msg }, { status: 500 });
  }
}
