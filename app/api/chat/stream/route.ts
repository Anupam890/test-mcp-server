import { runAgentLoop } from "@/lib/agent-loop";

export async function POST(request: Request) {
  const { messages, model = "llama3.3-70b", temperature = 0.7, max_tokens = 4096, systemPrompt } =
    await request.json();

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const agentEvents = runAgentLoop(
          messages.map((m: { role: string; content: string }) => ({
            role: m.role as "user" | "assistant" | "system",
            content: m.content,
          })),
          { model, temperature, maxTokens: max_tokens, systemPrompt }
        );

        for await (const event of agentEvents) {
          switch (event.type) {
            case "tool_call":
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "tool_call", content: event.content, toolName: event.toolName })}\n\n`)
              );
              break;

            case "tool_result":
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "tool_result", content: event.content.slice(0, 500), toolName: event.toolName })}\n\n`)
              );
              break;

            case "text": {
              // Stream the final text word by word
              const words = event.content.split(" ");
              for (let i = 0; i < words.length; i++) {
                const word = (i > 0 ? " " : "") + words[i];
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: word })}\n\n`));
                await new Promise((r) => setTimeout(r, 15 + Math.random() * 20));
              }
              break;
            }

            case "error":
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: "error", content: event.content })}\n\n`)
              );
              break;

            case "done":
              controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              break;
          }
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Unknown error";
        controller.enqueue(encoder.encode(`data: [ERROR] ${msg}\n\ndata: [DONE]\n\n`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
