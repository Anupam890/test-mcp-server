"use client";

import { useState, useEffect } from "react";
import { ChevronRight, ChevronLeft, Database, Table, Columns3, RefreshCw, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SchemaNode {
  name: string;
  type: "database" | "schema" | "table";
  children?: SchemaNode[];
  columns?: { name: string; type: string }[];
  expanded?: boolean;
}

export function SchemaExplorer({ onPreview, onClose }: { onPreview?: (sql: string) => void; onClose?: () => void }) {
  const [nodes, setNodes] = useState<SchemaNode[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { loadDatabases(); }, []);

  async function loadDatabases() {
    setLoading(true);
    try {
      const res = await fetch("/api/schema?action=databases");
      const { data } = await res.json();
      const dbs: SchemaNode[] = (data || []).map((row: Record<string, string>) => ({
        name: row.name,
        type: "database" as const,
        expanded: false,
      }));
      setNodes(dbs);
    } catch {} finally { setLoading(false); }
  }

  async function toggleNode(path: number[]) {
    const updated = [...nodes];
    let node = updated[path[0]];
    for (let i = 1; i < path.length; i++) {
      node = node.children![path[i]];
    }

    if (node.expanded) {
      node.expanded = false;
      setNodes(updated);
      return;
    }

    node.expanded = true;

    if (node.type === "database" && !node.children) {
      const res = await fetch(`/api/schema?action=schemas&database=${node.name}`);
      const { data } = await res.json();
      node.children = (data || []).map((row: Record<string, string>) => ({
        name: row.name,
        type: "schema" as const,
        expanded: false,
      }));
    } else if (node.type === "schema" && !node.children) {
      const dbNode = updated[path[0]];
      const res = await fetch(`/api/schema?action=tables&database=${dbNode.name}&schema=${node.name}`);
      const { data } = await res.json();
      node.children = (data || []).map((row: Record<string, string>) => ({
        name: row.name,
        type: "table" as const,
        expanded: false,
      }));
    } else if (node.type === "table" && !node.columns) {
      const dbNode = updated[path[0]];
      const schemaNode = dbNode.children![path[1]];
      const res = await fetch(`/api/schema?action=columns&database=${dbNode.name}&schema=${schemaNode.name}&table=${node.name}`);
      const { data } = await res.json();
      node.columns = (data || []).map((row: Record<string, string>) => ({
        name: row.name,
        type: row.type,
      }));
    }

    setNodes([...updated]);
  }

  function renderNode(node: SchemaNode, path: number[], depth: number) {
    const icons = { database: Database, schema: Columns3, table: Table };
    const Icon = icons[node.type];

    return (
      <div key={path.join("-")}>
        <div
          className="flex items-center gap-1.5 py-1.5 px-2 hover:bg-accent rounded-md cursor-pointer text-xs group transition-colors"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          onClick={() => toggleNode(path)}
        >
          <ChevronRight className={`h-3 w-3 text-muted-foreground transition-transform ${node.expanded ? "rotate-90" : ""} ${node.type === "table" && !node.children?.length ? "invisible" : ""}`} />
          <Icon className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="truncate text-foreground">{node.name}</span>
          {node.type === "table" && onPreview && (
            <button
              className="ml-auto opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-accent transition-all"
              onClick={(e) => {
                e.stopPropagation();
                const db = nodes[path[0]].name;
                const schema = nodes[path[0]].children![path[1]].name;
                onPreview(`SELECT * FROM "${db}"."${schema}"."${node.name}" LIMIT 100`);
              }}
            >
              <Eye className="h-3 w-3 text-primary" />
            </button>
          )}
        </div>
        {node.expanded && node.children?.map((child, i) => renderNode(child, [...path, i], depth + 1))}
        {node.expanded && node.columns && (
          <div style={{ paddingLeft: `${(depth + 1) * 12 + 20}px` }}>
            {node.columns.map((col) => (
              <div key={col.name} className="text-[11px] py-0.5 flex items-center gap-1.5 text-muted-foreground">
                <span className="text-foreground">{col.name}</span>
                <span className="text-muted-foreground/60 font-mono">{col.type}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-card/50">
        <span className="text-xs font-semibold text-foreground">Database</span>
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="sm" onClick={loadDatabases} className="h-6 w-6 p-0 text-muted-foreground">
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose} className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground" title="Collapse">
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar py-1">
        {nodes.map((node, i) => renderNode(node, [i], 0))}
        {nodes.length === 0 && !loading && (
          <p className="text-xs text-muted-foreground text-center py-4">No databases found</p>
        )}
      </div>
    </div>
  );
}
