"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useChatStore } from "@/lib/chat-store";
import { Save, RotateCcw } from "lucide-react";

const DEFAULT_PROMPT = "You are a helpful AI assistant powered by Snowflake Cortex. You help users analyze data, write optimized SQL queries, explain complex results, and provide actionable insights from their Snowflake warehouse.";

export function SystemPromptEditor() {
  const store = useChatStore();
  const thread = store.getActiveThread();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(thread?.systemPrompt || DEFAULT_PROMPT);

  if (!thread) return null;

  function handleSave() {
    store.updateThreadSettings(thread!.id, { systemPrompt: draft });
    setIsEditing(false);
  }

  function handleReset() {
    setDraft(DEFAULT_PROMPT);
    store.updateThreadSettings(thread!.id, { systemPrompt: DEFAULT_PROMPT });
    setIsEditing(false);
  }

  if (!isEditing) {
    return (
      <div className="px-4 py-3 border-t border-border">
        <div className="flex items-center justify-between mb-1.5">
          <Label className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">System Prompt</Label>
          <Button variant="ghost" size="sm" onClick={() => { setDraft(thread.systemPrompt); setIsEditing(true); }} className="h-6 text-[10px] text-muted-foreground hover:text-foreground">
            Edit
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">{thread.systemPrompt}</p>
      </div>
    );
  }

  return (
    <div className="px-4 py-3 border-t border-border space-y-2.5">
      <Label className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">System Prompt</Label>
      <Textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="text-xs min-h-[80px] border-border"
        placeholder="Define the AI's behavior..."
      />
      <div className="flex gap-1.5">
        <Button size="sm" onClick={handleSave} className="h-7 text-[10px] bg-primary text-primary-foreground">
          <Save className="h-3 w-3 mr-1" /> Save
        </Button>
        <Button size="sm" variant="outline" onClick={handleReset} className="h-7 text-[10px]">
          <RotateCcw className="h-3 w-3 mr-1" /> Reset
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setIsEditing(false)} className="h-7 text-[10px] text-muted-foreground">
          Cancel
        </Button>
      </div>
    </div>
  );
}
