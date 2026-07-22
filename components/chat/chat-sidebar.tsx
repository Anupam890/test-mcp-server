"use client";

import { useChatStore } from "@/lib/chat-store";
import { Button } from "@/components/ui/button";
import { Plus, MessageSquare, Trash2 } from "lucide-react";

export function ChatSidebar() {
  const { threads, activeThreadId, createThread, setActiveThread, deleteThread } = useChatStore();

  return (
    <div className="flex flex-col h-full">
      <div className="px-2 mb-2">
        <Button
          onClick={() => createThread()}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-xs h-8 rounded-lg shadow-sm shadow-primary/10"
          size="sm"
        >
          <Plus className="h-3 w-3 mr-1.5" /> New Chat
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar px-1.5 space-y-0.5">
        {threads.map((thread) => (
          <div
            key={thread.id}
            className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer transition-all text-[12px] ${
              activeThreadId === thread.id
                ? "bg-primary/10 text-primary font-medium"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
            onClick={() => setActiveThread(thread.id)}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-50" />
            <span className="flex-1 truncate">{thread.title}</span>
            <button
              onClick={(e) => { e.stopPropagation(); deleteThread(thread.id); }}
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      <div className="px-3 py-2 border-t border-border">
        <p className="text-[10px] text-muted-foreground text-center">
          {threads.length} chat{threads.length !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  );
}
