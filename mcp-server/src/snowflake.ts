import snowflake from "snowflake-sdk";

export interface SnowflakeConfig {
  account: string;
  username: string;
  password?: string;
  privateKey?: string;
  privateKeyPass?: string;
  warehouse?: string;
  database?: string;
  schema?: string;
}

let connection: snowflake.Connection | null = null;

export function getConfig(): SnowflakeConfig {
  return {
    account: process.env.SNOWFLAKE_ACCOUNT!,
    username: process.env.SNOWFLAKE_USER!,
    password: process.env.SNOWFLAKE_PASSWORD,
    warehouse: process.env.SNOWFLAKE_WAREHOUSE,
    database: process.env.SNOWFLAKE_DATABASE,
    schema: process.env.SNOWFLAKE_SCHEMA,
  };
}

export async function getConnection(): Promise<snowflake.Connection> {
  if (connection) return connection;

  const config = getConfig();

  if (!config.account || !config.username) {
    throw new Error("Missing SNOWFLAKE_ACCOUNT or SNOWFLAKE_USER env vars");
  }

  const connOpts: Record<string, unknown> = {
    account: config.account,
    username: config.username,
    warehouse: config.warehouse,
    database: config.database,
    schema: config.schema,
  };

  if (config.privateKey) {
    connOpts.authenticator = "SNOWFLAKE_JWT";
    connOpts.privateKey = config.privateKey;
    if (config.privateKeyPass) connOpts.privateKeyPass = config.privateKeyPass;
  } else if (config.password) {
    connOpts.password = config.password;
  } else {
    throw new Error("No password or private key configured");
  }

  connection = snowflake.createConnection(connOpts as never);

  return new Promise((resolve, reject) => {
    connection!.connect((err, conn) => {
      if (err) {
        connection = null;
        reject(new Error(`Snowflake connection failed: ${err.message}`));
      } else {
        resolve(conn);
      }
    });
  });
}

export async function executeQuery(sql: string): Promise<unknown[]> {
  const conn = await getConnection();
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

export async function cortexComplete(
  prompt: string,
  model: string = "llama3.1-70b",
  options?: { temperature?: number; max_tokens?: number }
): Promise<string> {
  const temperature = options?.temperature ?? 0.7;
  const maxTokens = options?.max_tokens ?? 4096;

  const escapedPrompt = prompt.replace(/'/g, "\\'").replace(/\n/g, "\\n");

  const sql = `
    SELECT SNOWFLAKE.CORTEX.COMPLETE(
      '${model}',
      [{'role': 'user', 'content': '${escapedPrompt}'}],
      {'temperature': ${temperature}, 'max_tokens': ${maxTokens}}
    ) as response
  `;

  const rows = await executeQuery(sql);
  if (!rows || rows.length === 0) {
    throw new Error("No response from Cortex AI");
  }

  const result = (rows[0] as Record<string, string>).RESPONSE;
  try {
    const parsed = JSON.parse(result);
    return (
      parsed.choices?.[0]?.messages ??
      parsed.choices?.[0]?.message?.content ??
      result
    );
  } catch {
    return result;
  }
}
