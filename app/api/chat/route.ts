import { executeQuery } from "@/lib/snowflake";

export async function POST(request: Request) {
  try {
    const { messages, model = "llama3.3-70b", temperature = 0.7, max_tokens = 4096 } =
      await request.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "messages array is required" }, { status: 400 });
    }

    const formattedMessages = messages
      .map((m: { role: string; content: string }) => {
        const escaped = m.content.replace(/'/g, "\\'").replace(/\n/g, "\\n");
        return `{'role': '${m.role}', 'content': '${escaped}'}`;
      })
      .join(", ");

    const sql = `
      SELECT AI_COMPLETE(
        '${model}',
        [${formattedMessages}],
        {'temperature': ${temperature}, 'max_tokens': ${max_tokens}}
      ) as response
    `;

    const rows = await executeQuery(sql);
    if (!rows || rows.length === 0) {
      return Response.json({ error: "No response from Cortex" }, { status: 500 });
    }

    const raw = (rows[0] as Record<string, unknown>).RESPONSE;

    // raw may be a string (needs JSON.parse) or already an object (Snowflake SDK auto-parses)
    let parsed: Record<string, unknown>;
    if (typeof raw === "string") {
      try {
        parsed = JSON.parse(raw);
      } catch {
        return Response.json({ content: raw, model });
      }
    } else {
      parsed = raw as Record<string, unknown>;
    }

    // Extract text content from the Cortex response structure
    const choices = parsed.choices as Array<Record<string, unknown>> | undefined;
    let content: string;

    if (choices && choices.length > 0) {
      const choice = choices[0];
      if (typeof choice.messages === "string") {
        content = choice.messages;
      } else if (choice.message && typeof (choice.message as Record<string, unknown>).content === "string") {
        content = (choice.message as Record<string, unknown>).content as string;
      } else {
        content = JSON.stringify(choice);
      }
    } else if (typeof raw === "string") {
      content = raw;
    } else {
      content = JSON.stringify(parsed);
    }

    return Response.json({ content, model });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: msg }, { status: 500 });
  }
}
