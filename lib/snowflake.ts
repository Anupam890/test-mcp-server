import snowflake from "snowflake-sdk";

let connectionPromise: Promise<snowflake.Connection> | null = null;

export async function getSnowflakeConnection(): Promise<snowflake.Connection> {
  if (connectionPromise) return connectionPromise;

  const account = process.env.SNOWFLAKE_ACCOUNT!;
  const username = process.env.SNOWFLAKE_USER!;
  const password = process.env.SNOWFLAKE_PASSWORD;
  const warehouse = process.env.SNOWFLAKE_WAREHOUSE;
  const database = process.env.SNOWFLAKE_DATABASE;
  const schema = process.env.SNOWFLAKE_SCHEMA;

  if (!account || !username || !password) {
    throw new Error("Missing Snowflake credentials in environment variables");
  }

  connectionPromise = new Promise((resolve, reject) => {
    const conn = snowflake.createConnection({
      account,
      username,
      password,
      warehouse,
      database,
      schema,
    });

    conn.connect((err) => {
      if (err) {
        connectionPromise = null;
        reject(new Error(`Connection failed: ${err.message}`));
      } else {
        resolve(conn);
      }
    });
  });

  return connectionPromise;
}

export async function executeQuery(sql: string): Promise<unknown[]> {
  const conn = await getSnowflakeConnection();
  return new Promise((resolve, reject) => {
    conn.execute({
      sqlText: sql,
      complete: (err, _stmt, rows) => {
        if (err) reject(new Error(`Query failed: ${err.message}`));
        else resolve(rows || []);
      },
    });
  });
}
