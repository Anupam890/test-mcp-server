import { executeQuery } from "@/lib/snowflake";

export async function POST(request: Request) {
  try {
    const { sql, warehouse, role } = await request.json();

    if (!sql || typeof sql !== "string") {
      return Response.json({ error: "SQL query is required" }, { status: 400 });
    }

    // Optionally switch warehouse/role before executing
    const preQueries: string[] = [];
    if (warehouse) preQueries.push(`USE WAREHOUSE "${warehouse}"`);
    if (role) preQueries.push(`USE ROLE "${role}"`);

    for (const q of preQueries) {
      await executeQuery(q);
    }

    const startTime = Date.now();
    const rows = await executeQuery(sql);
    const duration = Date.now() - startTime;

    // Extract column names from first row
    const columns = rows.length > 0 ? Object.keys(rows[0] as Record<string, unknown>) : [];

    return Response.json({
      data: rows,
      columns,
      rowCount: rows.length,
      duration,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: msg }, { status: 500 });
  }
}
