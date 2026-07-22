import { mcpClientManager } from "./mcp-client-manager";
import { executeQuery } from "./snowflake";

interface AgentMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface AgentOptions {
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt?: string;
}

interface AgentEvent {
  type: "text" | "tool_call" | "tool_result" | "error" | "done";
  content: string;
  toolName?: string;
}

const TOOL_CALL_REGEX = /<tool_call>\s*(\{[\s\S]*?\})\s*<\/tool_call>/;
const MAX_ITERATIONS = 5;

function buildToolSystemPrompt(tools: { name: string; description?: string; inputSchema?: Record<string, unknown> }[]): string {
  if (tools.length === 0) return "";

  const toolDescriptions = tools.map((t) => {
    const params = t.inputSchema?.properties
      ? Object.entries(t.inputSchema.properties as Record<string, { type?: string; description?: string }>)
          .map(([name, prop]) => `  - ${name} (${prop.type || "any"}): ${prop.description || ""}`)
          .join("\n")
      : "  No parameters";
    return `### ${t.name}\n${t.description || "No description"}\nParameters:\n${params}`;
  }).join("\n\n");

  return `
You have access to the following tools. To use a tool, respond with a tool_call block in this exact format:

<tool_call>
{"name": "tool_name", "arguments": {"param1": "value1"}}
</tool_call>

After the tool result is returned, you will use it to provide a final answer to the user.
Only call a tool if it is genuinely needed to answer the user's question.
Do NOT mention tools or tool_call syntax to the user directly.

Available tools:

${toolDescriptions}
`;
}

async function callCortex(messages: AgentMessage[], model: string, temperature: number, maxTokens: number): Promise<string> {
  const formattedMessages = messages
    .map((m) => {
      const escaped = m.content.replace(/'/g, "\\'").replace(/\n/g, "\\n");
      return `{'role': '${m.role}', 'content': '${escaped}'}`;
    })
    .join(", ");

  const sql = `
    SELECT AI_COMPLETE(
      '${model}',
      [${formattedMessages}],
      {'temperature': ${temperature}, 'max_tokens': ${maxTokens}}
    ) as response
  `;

  const rows = await executeQuery(sql);
  if (!rows || rows.length === 0) throw new Error("No response from Cortex");

  const raw = (rows[0] as Record<string, unknown>).RESPONSE;

  // AI_COMPLETE returns a string directly when no show_details
  if (typeof raw === "string") {
    // Check if it's a JSON response (with show_details or legacy format)
    try {
      const parsed = JSON.parse(raw);
      if (parsed.choices) {
        const choices = parsed.choices as Array<Record<string, unknown>>;
        if (choices.length > 0) {
          const choice = choices[0];
          if (typeof choice.messages === "string") return choice.messages;
          if (choice.message && typeof (choice.message as Record<string, unknown>).content === "string")
            return (choice.message as Record<string, unknown>).content as string;
        }
      }
      return raw;
    } catch {
      // Not JSON — it's the direct string response from AI_COMPLETE
      return raw;
    }
  }

  // Object response (Snowflake SDK auto-parsed)
  const parsed = raw as Record<string, unknown>;
  if (parsed.choices) {
    const choices = parsed.choices as Array<Record<string, unknown>>;
    if (choices.length > 0) {
      const choice = choices[0];
      if (typeof choice.messages === "string") return choice.messages;
      if (choice.message && typeof (choice.message as Record<string, unknown>).content === "string")
        return (choice.message as Record<string, unknown>).content as string;
    }
  }
  return JSON.stringify(parsed);
}

export async function* runAgentLoop(
  messages: AgentMessage[],
  options: AgentOptions
): AsyncGenerator<AgentEvent> {
  // Get available tools from MCP servers
  let tools: { name: string; description?: string; inputSchema?: Record<string, unknown>; serverName: string }[] = [];
  try {
    tools = await mcpClientManager.getAvailableTools();
  } catch (err) {
    console.error("[Agent] Failed to get MCP tools:", err);
  }

  // Build system prompt with tools
  const toolPrompt = buildToolSystemPrompt(tools);
  const baseSystemPrompt = options.systemPrompt || "You are a helpful AI assistant powered by Snowflake Cortex.";
  const fullSystemPrompt = toolPrompt ? `${baseSystemPrompt}\n\n${toolPrompt}` : baseSystemPrompt;

  const conversationMessages: AgentMessage[] = [
    { role: "system", content: fullSystemPrompt },
    ...messages,
  ];

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    // Call LLM
    let response: string;
    try {
      response = await callCortex(conversationMessages, options.model, options.temperature, options.maxTokens);
    } catch (err) {
      yield { type: "error", content: err instanceof Error ? err.message : "LLM call failed" };
      yield { type: "done", content: "" };
      return;
    }

    // Check for tool call
    const toolCallMatch = response.match(TOOL_CALL_REGEX);

    if (!toolCallMatch) {
      // No tool call — this is the final response
      // Strip any partial tool_call artifacts
      const cleanResponse = response.replace(/<tool_call>[\s\S]*$/, "").trim();
      yield { type: "text", content: cleanResponse };
      yield { type: "done", content: "" };
      return;
    }

    // Parse tool call
    try {
      const toolCall = JSON.parse(toolCallMatch[1]);
      const toolName = toolCall.name as string;
      const toolArgs = (toolCall.arguments || {}) as Record<string, unknown>;

      // Find which server has this tool
      const toolInfo = tools.find((t) => t.name === toolName);
      yield { type: "tool_call", content: `Calling ${toolName}...`, toolName: toolInfo?.serverName || toolName };

      // Execute tool
      const toolResult = await mcpClientManager.callTool(toolName, toolArgs);
      yield { type: "tool_result", content: toolResult, toolName };

      // Add assistant response and tool result to conversation
      const textBeforeToolCall = response.slice(0, toolCallMatch.index).trim();
      conversationMessages.push({
        role: "assistant",
        content: textBeforeToolCall || `I'll use the ${toolName} tool to help answer this.`,
      });
      conversationMessages.push({
        role: "user",
        content: `Tool "${toolName}" returned the following result:\n\n${toolResult}\n\nPlease use this information to provide a complete answer to the user's original question. Do not call another tool unless absolutely necessary.`,
      });
    } catch (err) {
      // Failed to parse or execute tool call — return what we have
      const cleanResponse = response.replace(TOOL_CALL_REGEX, "").trim();
      yield { type: "text", content: cleanResponse || "I encountered an error while trying to use a tool." };
      yield { type: "done", content: "" };
      return;
    }
  }

  // Max iterations reached
  yield { type: "text", content: "I've reached the maximum number of tool calls. Here's what I have so far based on the information gathered." };
  yield { type: "done", content: "" };
}
