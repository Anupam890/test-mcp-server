"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { useState, Children } from "react";
import { Check, Copy, Play, Terminal, ChevronRight, CheckCircle2 } from "lucide-react";
import { useChatStore } from "@/lib/chat-store";

function CodeBlock({ language, children }: { language?: string; children: string }) {
  const [copied, setCopied] = useState(false);
  const runSqlInWorkspace = useChatStore((state) => state.runSqlInWorkspace);
  const isSql = language?.toLowerCase() === "sql";

  function handleCopy() {
    navigator.clipboard.writeText(children);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="relative rounded-xl overflow-hidden border border-border my-3 group">
      <div className="flex items-center justify-between px-4 py-2 bg-[#1e1e2e] border-b border-white/5">
        <span className="text-[11px] font-mono text-white/40">{language || "code"}</span>
        <div className="flex items-center gap-1.5">
          {isSql && (
            <button
              onClick={() => runSqlInWorkspace(children)}
              className="flex items-center gap-1.5 text-[10px] font-medium text-emerald-400 hover:text-emerald-300 transition-colors px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20"
              title="Run in SQL Workspace"
            >
              <Play className="h-2.5 w-2.5 fill-current" />
              <span>Run</span>
            </button>
          )}
          <button
            onClick={handleCopy}
            className="text-white/40 hover:text-white/80 transition-colors p-1 rounded-md hover:bg-white/10 opacity-0 group-hover:opacity-100"
            title="Copy"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
      <SyntaxHighlighter
        language={language || "text"}
        style={oneDark}
        customStyle={{ margin: 0, borderRadius: 0, fontSize: "13px", background: "#11111b" }}
      >
        {children}
      </SyntaxHighlighter>
    </div>
  );
}

function ToolLogBlock({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const cleanText = text.replace(/[>🔧*]/g, "").trim();
  const isResult = text.toLowerCase().includes("result");

  return (
    <div className="rounded-xl border border-border bg-card my-3 overflow-hidden font-mono text-[11px] shadow-sm max-w-lg transition-all duration-200">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 bg-accent/50 hover:bg-accent transition-colors text-left outline-none cursor-pointer border-b border-border"
      >
        <div className="flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="font-semibold text-foreground">
            {isResult ? "Tool Result" : "Tool Call"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isResult ? "OK" : "SENT"}
          </span>
          <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-90" : ""}`} />
        </div>
      </button>
      {expanded && (
        <div className="p-4 bg-background text-foreground max-h-48 overflow-y-auto custom-scrollbar whitespace-pre-wrap leading-relaxed font-mono border-t border-border">
          {cleanText}
        </div>
      )}
    </div>
  );
}

export function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1.5 prose-headings:mt-3 prose-headings:mb-1.5 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-pre:my-0 prose-pre:p-0 prose-pre:bg-transparent">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || "");
            const isInline = !match && !className;
            if (isInline) {
              return (
                <code className="px-1.5 py-0.5 rounded-md bg-accent border border-border text-foreground text-[12px] font-mono" {...props}>
                  {children}
                </code>
              );
            }
            return (
              <CodeBlock language={match?.[1]}>
                {String(children).replace(/\n$/, "")}
              </CodeBlock>
            );
          },
          pre({ children }) {
            return <>{children}</>;
          },
          a({ href, children }) {
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 hover:no-underline">
                {children}
              </a>
            );
          },
          table({ children }) {
            return (
              <div className="overflow-x-auto my-3 rounded-xl border border-border">
                <table className="min-w-full text-sm">{children}</table>
              </div>
            );
          },
          th({ children }) {
            return <th className="px-3 py-2 bg-accent text-left font-semibold text-foreground border-b border-border">{children}</th>;
          },
          td({ children }) {
            return <td className="px-3 py-2 border-b border-border/50">{children}</td>;
          },
          blockquote({ children }) {
            const text = Children.toArray(children)
              .map((child: any) => {
                if (typeof child === "string") return child;
                if (child?.props?.children) {
                  return Children.toArray(child.props.children).join("");
                }
                return "";
              })
              .join("");

            const isToolCall = text.includes("🔧") || text.toLowerCase().includes("tool result");

            if (isToolCall) {
              return <ToolLogBlock text={text} />;
            }

            return (
              <blockquote className="border-l-3 border-primary/30 pl-4 my-2.5 italic text-muted-foreground">
                {children}
              </blockquote>
            );
          }
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
