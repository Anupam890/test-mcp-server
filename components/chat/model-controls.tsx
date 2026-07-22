"use client";

import { useChatStore } from "@/lib/chat-store";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

const MODELS = [
  { id: "llama3.3-70b", name: "Llama 3.3 70B", desc: "Recommended" },
  { id: "llama3.1-70b", name: "Llama 3.1 70B", desc: "Stable" },
  { id: "llama3.1-8b", name: "Llama 3.1 8B", desc: "Fastest" },
  { id: "mistral-large2", name: "Mistral Large 2", desc: "Reasoning" },
  { id: "mixtral-8x7b", name: "Mixtral 8x7B", desc: "Cost-effective" },
  { id: "llama3.2-3b", name: "Llama 3.2 3B", desc: "Ultra-light" },
  { id: "snowflake-arctic", name: "Snowflake Arctic", desc: "Enterprise" },
];

export function ModelControls() {
  const store = useChatStore();
  const thread = store.getActiveThread();
  if (!thread) return null;

  return (
    <div className="space-y-4 p-4">
      <div className="space-y-1.5">
        <Label className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">Model</Label>
        <Select
          value={thread.model}
          onValueChange={(v: string | null) => { if (v) store.updateThreadSettings(thread.id, { model: v }); }}
        >
          <SelectTrigger className="h-9 text-xs border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODELS.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                <span className="font-medium">{m.name}</span>
                <span className="text-muted-foreground ml-1.5 text-[10px]">({m.desc})</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">Temperature</Label>
          <span className="text-[11px] font-mono text-primary">{thread.temperature.toFixed(1)}</span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={thread.temperature}
          onChange={(e) => store.updateThreadSettings(thread.id, { temperature: parseFloat(e.target.value) })}
          className="w-full h-1.5 bg-accent rounded-full appearance-none cursor-pointer accent-primary"
        />
        <div className="flex justify-between text-[9px] text-muted-foreground">
          <span>Precise</span>
          <span>Creative</span>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">Max Tokens</Label>
        <Input
          type="number"
          value={thread.maxTokens}
          onChange={(e) => store.updateThreadSettings(thread.id, { maxTokens: parseInt(e.target.value) || 4096 })}
          className="h-9 text-xs font-mono border-border"
          min={256}
          max={16384}
          step={256}
        />
      </div>
    </div>
  );
}
