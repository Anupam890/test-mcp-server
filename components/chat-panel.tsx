"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar } from "@/components/ui/avatar";
import { MarkdownRenderer } from "@/components/chat/markdown-renderer";
import { useChatStore, type Message } from "@/lib/chat-store";
import {
  Send, Bot, User, Loader2, Copy, Check,
  RotateCcw, Trash2, Pin, ThumbsUp, ThumbsDown,
  Square, Mic, MicOff, Download, Pencil, Plus, Settings2
} from "lucide-react";
import toast from "react-hot-toast";
import { ModelControls } from "@/components/chat/model-controls";
import { SystemPromptEditor } from "@/components/chat/system-prompt-editor";

export function ChatPanel() {
  const store = useChatStore();
  const thread = store.getActiveThread();
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<unknown>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const messages = thread?.messages || [];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    if (!store.activeThreadId && store.threads.length === 0) {
      store.createThread();
    } else if (!store.activeThreadId && store.threads.length > 0) {
      store.setActiveThread(store.threads[0].id);
    }
  }, [store]);

  const handleSubmit = useCallback(async (overrideInput?: string) => {
    const text = overrideInput || input.trim();
    if (!text || isLoading || !thread) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      timestamp: Date.now(),
    };

    store.addMessage(thread.id, userMessage);
    if (!overrideInput) setInput("");
    setIsLoading(true);

    const assistantId = crypto.randomUUID();
    const assistantMessage: Message = {
      id: assistantId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      isStreaming: true,
      model: thread.model,
    };
    store.addMessage(thread.id, assistantMessage);

    const controller = new AbortController();
    setAbortController(controller);

    try {
      const allMessages = [...messages, userMessage].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: allMessages,
          model: thread.model,
          temperature: thread.temperature,
          max_tokens: thread.maxTokens,
          systemPrompt: thread.systemPrompt,
        }),
        signal: controller.signal,
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const reader = res.body?.getReader();
      if (!reader) throw new Error("No stream reader");

      const decoder = new TextDecoder();
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (data === "[DONE]") break;
            if (data.startsWith("[ERROR]")) {
              fullContent += `\n\nError: ${data.slice(8)}`;
              break;
            }
            try {
              const parsed = JSON.parse(data);
              if (parsed.type === "tool_call") {
                fullContent += `\n\n> **${parsed.content}**\n`;
                store.updateMessage(thread.id, assistantId, { content: fullContent });
              } else if (parsed.type === "tool_result") {
                fullContent += `> Result from *${parsed.toolName}*\n\n`;
                store.updateMessage(thread.id, assistantId, { content: fullContent });
              } else if (parsed.type === "error") {
                fullContent += `\n\nError: ${parsed.content}`;
                store.updateMessage(thread.id, assistantId, { content: fullContent });
              } else {
                fullContent += parsed.content || "";
                store.updateMessage(thread.id, assistantId, { content: fullContent });
              }
            } catch {}
          }
        }
      }

      store.updateMessage(thread.id, assistantId, {
        content: fullContent,
        isStreaming: false,
        tokens: Math.ceil(fullContent.split(" ").length * 1.3),
      });
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        store.updateMessage(thread.id, assistantId, {
          isStreaming: false,
          content: (store.getActiveThread()?.messages.find(m => m.id === assistantId)?.content || "") + "\n\n*[Generation stopped]*",
        });
      } else {
        store.updateMessage(thread.id, assistantId, {
          content: `Error: ${err instanceof Error ? err.message : "Something went wrong"}`,
          isStreaming: false,
        });
      }
    } finally {
      setIsLoading(false);
      setAbortController(null);
    }
  }, [input, isLoading, thread, messages, store]);

  function handleStop() {
    abortController?.abort();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  function handleEditSubmit(messageId: string) {
    if (!thread || !editContent.trim()) return;
    const msgIndex = messages.findIndex((m) => m.id === messageId);
    if (msgIndex === -1) return;
    const toKeep = messages.slice(0, msgIndex);
    store.clearMessages(thread.id);
    toKeep.forEach((m) => store.addMessage(thread.id, m));
    setEditingMessageId(null);
    handleSubmit(editContent.trim());
    setEditContent("");
  }

  function handleRetry() {
    if (!thread || messages.length < 2) return;
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUserMsg) return;
    const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
    if (lastAssistant) store.deleteMessage(thread.id, lastAssistant.id);
    handleSubmit(lastUserMsg.content);
  }

  function toggleVoice() {
    if (!("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) return;
    if (isListening) {
      (recognitionRef.current as { stop: () => void })?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognitionCtor = (window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) return;
    const recognition = new (SpeechRecognitionCtor as new () => { continuous: boolean; interimResults: boolean; onresult: (event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void; onend: () => void; start: () => void; stop: () => void })();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((r) => r[0].transcript).join("");
      setInput(transcript);
    };
    recognition.onend = () => setIsListening(false);
    recognition.start();
    recognitionRef.current = recognition;
    setIsListening(true);
  }

  function exportChat(format: "md" | "json") {
    if (!thread) return;
    let content: string;
    let filename: string;
    if (format === "md") {
      content = messages.map((m) => `## ${m.role === "user" ? "You" : "Assistant"}\n\n${m.content}\n`).join("\n---\n\n");
      filename = `${thread.title}.md`;
    } else {
      content = JSON.stringify({ thread: thread.title, messages }, null, 2);
      filename = `${thread.title}.json`;
    }
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!thread) return null;

  return (
    <div className="flex h-full">
      {/* Chat main area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Chat header */}
        {messages.length > 0 && (
          <div className="h-10 flex items-center justify-between px-5 border-b border-border bg-card/30 shrink-0">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="font-medium">{thread.model}</span>
              <span className="text-border">|</span>
              <span>{messages.length} message{messages.length !== 1 ? "s" : ""}</span>
            </div>
            <div className="flex items-center gap-0.5">
              <Button variant="ghost" size="sm" onClick={() => exportChat("md")} className="h-7 text-xs text-muted-foreground hover:text-foreground">
                <Download className="h-3 w-3 mr-1" /> Export
              </Button>
              <Button variant="ghost" size="sm" onClick={() => store.clearMessages(thread.id)} className="h-7 text-xs text-muted-foreground hover:text-foreground">
                <Trash2 className="h-3 w-3 mr-1" /> Clear
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setShowSettings(!showSettings)} className={`h-7 text-xs ${showSettings ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`}>
                <Settings2 className="h-3 w-3 mr-1" /> Settings
              </Button>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto custom-scrollbar" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center space-y-4 max-w-md">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                  <Bot className="h-7 w-7 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold">How can I help?</h3>
                  <p className="text-sm text-muted-foreground mt-1">Query data, write SQL, or get insights from your Snowflake warehouse.</p>
                </div>
                <div className="flex flex-wrap gap-2 justify-center">
                  {[
                    "Show me total revenue by region",
                    "Explain this query plan",
                    "Optimize this SQL for performance",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => { setInput(prompt); textareaRef.current?.focus(); }}
                      className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:border-primary/30 hover:bg-primary/5 transition-all"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto px-5 py-6 space-y-6">
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  threadId={thread.id}
                  isLast={msg === messages[messages.length - 1]}
                  onRetry={handleRetry}
                  editingId={editingMessageId}
                  editContent={editContent}
                  onEditStart={(id, content) => { setEditingMessageId(id); setEditContent(content); }}
                  onEditCancel={() => setEditingMessageId(null)}
                  onEditSubmit={handleEditSubmit}
                  onEditChange={setEditContent}
                />
              ))}
            </div>
          )}
        </div>

        {/* Input */}
        <div className="shrink-0 border-t border-border bg-card/30 p-4">
          <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }} className="max-w-3xl mx-auto">
            <div className="relative flex items-end gap-2">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything..."
                className="min-h-[44px] max-h-[160px] resize-none rounded-xl border-border bg-background pr-24 text-sm focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all"
                rows={1}
              />
              <div className="absolute right-2 bottom-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleVoice}
                  className={`p-1.5 rounded-lg transition-colors ${isListening ? "bg-destructive/10 text-destructive" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
                >
                  {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </button>
                {isLoading ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="p-1.5 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className="p-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm shadow-primary/20"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            <p className="text-center text-[10px] text-muted-foreground mt-2">
              AI-generated responses. Verify critical queries before production use.
            </p>
          </form>
        </div>
      </div>

      {/* Settings panel */}
      {showSettings && (
        <div className="w-72 border-l border-border bg-card overflow-y-auto custom-scrollbar shrink-0 animate-fade-in">
          <div className="p-4 border-b border-border">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Thread Settings</h3>
          </div>
          <ModelControls />
          <SystemPromptEditor />
        </div>
      )}
    </div>
  );
}

function MessageBubble({
  message,
  threadId,
  isLast,
  onRetry,
  editingId,
  editContent,
  onEditStart,
  onEditCancel,
  onEditSubmit,
  onEditChange,
}: {
  message: Message;
  threadId: string;
  isLast: boolean;
  onRetry: () => void;
  editingId: string | null;
  editContent: string;
  onEditStart: (id: string, content: string) => void;
  onEditCancel: () => void;
  onEditSubmit: (id: string) => void;
  onEditChange: (v: string) => void;
}) {
  const store = useChatStore();
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const isEditing = editingId === message.id;

  function handleCopy() {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className={`flex gap-3 items-start animate-fade-in ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && (
        <Avatar className="h-7 w-7 shrink-0 bg-primary/10 border border-border flex items-center justify-center mt-0.5">
          <Bot className="h-3.5 w-3.5 text-primary" />
        </Avatar>
      )}
      <div className={`group relative max-w-[85%] ${isUser ? "order-first" : ""}`}>
        {message.pinned && (
          <div className="absolute -top-2 -left-2 bg-amber-100 dark:bg-amber-900/30 rounded-full p-0.5">
            <Pin className="h-2.5 w-2.5 text-amber-600 fill-amber-600" />
          </div>
        )}

        <div className={`rounded-2xl px-4 py-3 transition-all duration-150 ${
          isUser
            ? "bg-primary text-primary-foreground shadow-sm shadow-primary/10"
            : "bg-card border border-border shadow-sm"
        }`}>
          {isEditing ? (
            <div className="space-y-2">
              <Textarea value={editContent} onChange={(e) => onEditChange(e.target.value)} className="min-h-[60px] text-sm border-border" />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => onEditSubmit(message.id)} className="h-7 text-xs">Save & Resend</Button>
                <Button size="sm" variant="outline" onClick={onEditCancel} className="h-7 text-xs">Cancel</Button>
              </div>
            </div>
          ) : isUser ? (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
          ) : (
            <div className="text-sm">
              {message.isStreaming && !message.content ? (
                <div className="flex items-center gap-2 py-1">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-xs text-muted-foreground">Thinking...</span>
                </div>
              ) : (
                <MarkdownRenderer content={message.content} />
              )}
              {message.isStreaming && message.content && (
                <span className="inline-block w-1.5 h-4 bg-primary animate-pulse ml-0.5 rounded-full" />
              )}
            </div>
          )}
        </div>

        {!isEditing && (
          <div className={`flex items-center gap-0.5 mt-1 opacity-0 group-hover:opacity-100 transition-opacity ${isUser ? "justify-end" : "justify-start"}`}>
            <span className="text-[10px] text-muted-foreground mr-1.5">
              {new Date(message.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
            {message.tokens && (
              <span className="text-[10px] text-muted-foreground/60 mr-1">{message.tokens}t</span>
            )}
            <ActionBtn icon={copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />} onClick={handleCopy} title="Copy" />
            {isUser && <ActionBtn icon={<Pencil className="h-3 w-3" />} onClick={() => onEditStart(message.id, message.content)} title="Edit" />}
            <ActionBtn icon={<Pin className={`h-3 w-3 ${message.pinned ? "fill-current text-amber-500" : ""}`} />} onClick={() => store.togglePin(threadId, message.id)} title="Pin" />
            {!isUser && isLast && <ActionBtn icon={<RotateCcw className="h-3 w-3" />} onClick={onRetry} title="Retry" />}
            {!isUser && (
              <>
                <ActionBtn icon={<ThumbsUp className={`h-3 w-3 ${message.reactions?.thumbsUp ? "fill-current text-emerald-500" : ""}`} />} onClick={() => store.setReaction(threadId, message.id, "thumbsUp", !message.reactions?.thumbsUp)} title="Good" />
                <ActionBtn icon={<ThumbsDown className={`h-3 w-3 ${message.reactions?.thumbsDown ? "fill-current text-destructive" : ""}`} />} onClick={() => store.setReaction(threadId, message.id, "thumbsDown", !message.reactions?.thumbsDown)} title="Bad" />
              </>
            )}
          </div>
        )}
      </div>
      {isUser && (
        <Avatar className="h-7 w-7 shrink-0 bg-primary flex items-center justify-center mt-0.5">
          <User className="h-3.5 w-3.5 text-primary-foreground" />
        </Avatar>
      )}
    </div>
  );
}

function ActionBtn({ icon, onClick, title }: { icon: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button onClick={onClick} title={title} className="p-1 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
      {icon}
    </button>
  );
}
