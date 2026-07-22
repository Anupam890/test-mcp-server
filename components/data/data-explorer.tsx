"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SchemaExplorer } from "./schema-explorer";
import { QueryResultsTable } from "./query-results-table";
import { QueryResultsChart } from "./results-chart";
import { useChatStore } from "@/lib/chat-store";
import {
  Play, Loader2, History, BookmarkPlus, Clock, Plus, X,
  Sparkles, BarChart3, Table as TableIcon, Code, BookOpen,
  Trash2, Database
} from "lucide-react";

interface QueryResult {
  columns: string[];
  data: Record<string, unknown>[];
  duration: number;
  rowCount: number;
  error?: string;
}

interface QueryHistoryItem {
  sql: string;
  timestamp: number;
  duration?: number;
  rowCount?: number;
  error?: string;
}

const SQL_SNIPPETS = [
  { name: "List Databases", desc: "Show all databases", sql: "SHOW DATABASES;" },
  { name: "List Schemas", desc: "Show schemas", sql: "SHOW SCHEMAS;" },
  { name: "List Tables", desc: "Show tables", sql: "SHOW TABLES;" },
  { name: "Current Time", desc: "Database time", sql: "SELECT CURRENT_TIMESTAMP() AS now;" },
  { name: "Sample 10 Rows", desc: "Preview table data", sql: 'SELECT * FROM "DATABASE"."SCHEMA"."TABLE" LIMIT 10;' },
  { name: "Group & Count", desc: "Aggregate rows", sql: 'SELECT COLUMN_NAME, COUNT(*) FROM TABLE_NAME GROUP BY COLUMN_NAME ORDER BY COUNT(*) DESC;' },
];

export function DataExplorer() {
  const {
    sqlWorksheets,
    activeWorksheetId,
    setActiveWorksheetId,
    addWorksheet,
    deleteWorksheet,
    updateWorksheetSql,
    renameWorksheet,
    runSqlTrigger
  } = useChatStore();

  const activeWorksheet = sqlWorksheets.find(w => w.id === activeWorksheetId) || sqlWorksheets[0];
  const sql = activeWorksheet?.sql || "";
  const setSql = (newSql: string) => {
    if (activeWorksheet) updateWorksheetSql(activeWorksheet.id, newSql);
  };

  const [result, setResult] = useState<QueryResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<QueryHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showSnippets, setShowSnippets] = useState(true);
  const [viewMode, setViewMode] = useState<"table" | "chart">("table");
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState("");
  const [explorerExpanded, setExplorerExpanded] = useState(true);

  const lastTriggeredRef = useRef<number | null>(null);

  const runQuery = useCallback(async (queryStr?: string) => {
    const query = queryStr || sql.trim();
    if (!query) return;
    setIsRunning(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql: query }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      setHistory((h) => [{ sql: query, timestamp: Date.now(), duration: data.duration, rowCount: data.rowCount }, ...h].slice(0, 100));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Query failed";
      setError(msg);
      setHistory((h) => [{ sql: query, timestamp: Date.now(), error: msg }, ...h].slice(0, 100));
    } finally {
      setIsRunning(false);
    }
  }, [sql]);

  useEffect(() => {
    if (runSqlTrigger && runSqlTrigger.timestamp !== lastTriggeredRef.current) {
      lastTriggeredRef.current = runSqlTrigger.timestamp;
      runQuery(runSqlTrigger.sql);
    }
  }, [runSqlTrigger, runQuery]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      runQuery();
    }
  }

  function formatSql() {
    if (!sql.trim()) return;
    const keywords = [
      "select", "from", "where", "group by", "order by", "having", "limit",
      "join", "left join", "right join", "inner join", "outer join", "on",
      "union", "all", "insert", "into", "values", "update", "set", "delete",
      "create", "table", "view", "database", "schema", "show", "describe",
      "as", "and", "or", "in", "not", "is", "null", "like", "true", "false",
      "current_timestamp", "current_date", "count", "sum", "avg", "min", "max"
    ];
    let formatted = sql;
    keywords.forEach(keyword => {
      const regex = new RegExp(`\\b${keyword}\\b`, "gi");
      formatted = formatted.replace(regex, keyword.toUpperCase());
    });
    setSql(formatted);
  }

  function appendSnippet(snippetSql: string) {
    setSql(sql ? `${sql}\n\n${snippetSql}` : snippetSql);
  }

  function startRename(id: string, name: string) {
    setEditingTabId(id);
    setEditNameValue(name);
  }

  function submitRename(id: string) {
    if (editNameValue.trim()) {
      renameWorksheet(id, editNameValue.trim());
    }
    setEditingTabId(null);
  }

  return (
    <div className="flex flex-col md:flex-row h-full bg-background">
      {/* Schema Explorer */}
      <div className={`
        ${explorerExpanded ? "w-full md:w-60 h-56 md:h-full border-b md:border-b-0 md:border-r" : "w-0 h-0 border-none"}
        border-border bg-card flex-shrink-0 flex flex-col transition-all duration-200 overflow-hidden
      `}>
        <SchemaExplorer
          onPreview={(previewSql) => { setSql(previewSql); runQuery(previewSql); }}
          onClose={() => setExplorerExpanded(false)}
        />
      </div>

      {/* Workspace */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Worksheet Tabs */}
        <div className="flex items-center gap-1 px-3 pt-2 border-b border-border bg-card/50">
          {!explorerExpanded && (
            <button
              onClick={() => setExplorerExpanded(true)}
              className="p-1.5 rounded-md hover:bg-accent text-muted-foreground mr-1"
              title="Database Explorer"
            >
              <Database className="h-3.5 w-3.5" />
            </button>
          )}
          <div className="flex items-center gap-0.5 overflow-x-auto custom-scrollbar pb-1">
            {sqlWorksheets.map((tab) => {
              const isActive = activeWorksheetId === tab.id;
              const isEditing = editingTabId === tab.id;
              return (
                <div
                  key={tab.id}
                  onClick={() => !isEditing && setActiveWorksheetId(tab.id)}
                  onDoubleClick={() => startRename(tab.id, tab.name)}
                  className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-t-lg border-t border-x cursor-pointer transition-all text-[11px] whitespace-nowrap ${
                    isActive
                      ? "bg-background border-border text-foreground font-medium"
                      : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-accent/50"
                  }`}
                >
                  <Code className="h-3 w-3 opacity-50 shrink-0" />
                  {isEditing ? (
                    <input
                      type="text"
                      value={editNameValue}
                      onChange={(e) => setEditNameValue(e.target.value)}
                      onBlur={() => submitRename(tab.id)}
                      onKeyDown={(e) => e.key === "Enter" && submitRename(tab.id)}
                      className="bg-transparent border border-primary/30 rounded px-1 outline-none text-[11px] w-20"
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : (
                    <span className="truncate max-w-[100px]">{tab.name}</span>
                  )}
                  {sqlWorksheets.length > 1 && (
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteWorksheet(tab.id); }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-all"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <button
            onClick={() => addWorksheet()}
            className="p-1.5 rounded-md hover:bg-accent text-muted-foreground transition-colors shrink-0 mb-1"
            title="New Worksheet"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Toolbar & SQL Editor */}
        <div className="border-b border-border p-3 bg-card/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Button onClick={() => runQuery()} disabled={isRunning} size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground h-8 rounded-lg text-xs shadow-sm shadow-primary/10">
                {isRunning ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <Play className="h-3 w-3 mr-1.5 fill-current" />}
                Run
              </Button>
              <Button variant="outline" size="sm" onClick={formatSql} className="h-8 text-xs border-border">
                <Sparkles className="h-3 w-3 mr-1.5" /> Format
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setShowHistory(!showHistory)} className={`h-8 text-xs ${showHistory ? "bg-accent text-foreground" : "text-muted-foreground"}`}>
                <History className="h-3 w-3 mr-1.5" /> History
              </Button>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setShowSnippets(!showSnippets)} className={`h-8 text-xs ${showSnippets ? "bg-accent text-foreground" : "text-muted-foreground"}`}>
              <BookOpen className="h-3.5 w-3.5 mr-1.5" /> Snippets
            </Button>
          </div>
          <div className="relative">
            <Textarea
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Write your SQL query... (Ctrl+Enter to run)"
              className="font-mono text-sm min-h-[100px] max-h-[200px] resize-y border-border bg-[#11111b] text-white/90 placeholder:text-white/30 rounded-xl p-4 focus-visible:ring-1 focus-visible:ring-primary/50"
              spellCheck={false}
            />
            <kbd className="absolute bottom-3 right-3 px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono text-white/40">
              Ctrl+Enter
            </kbd>
          </div>
        </div>

        {/* Results area */}
        <div className="flex-1 flex flex-col overflow-hidden bg-background">
          {(result || error || isRunning) && (
            <div className="flex items-center justify-between border-b border-border px-4 py-2 bg-card/30">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Results</span>
              {result && (
                <div className="flex items-center gap-0.5 bg-accent p-0.5 rounded-lg border border-border">
                  <button
                    onClick={() => setViewMode("table")}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all ${viewMode === "table" ? "bg-card text-foreground shadow-sm border border-border" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <TableIcon className="h-3 w-3" /> Table
                  </button>
                  <button
                    onClick={() => setViewMode("chart")}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all ${viewMode === "chart" ? "bg-card text-foreground shadow-sm border border-border" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <BarChart3 className="h-3 w-3" /> Chart
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex-1 overflow-hidden">
            {error && (
              <div className="m-4 p-4 rounded-xl bg-destructive/5 border border-destructive/20 text-destructive text-xs font-mono leading-relaxed">
                {error}
              </div>
            )}
            {result && (
              viewMode === "table" ? (
                <QueryResultsTable columns={result.columns} data={result.data as Record<string, unknown>[]} duration={result.duration} rowCount={result.rowCount} />
              ) : (
                <QueryResultsChart columns={result.columns} data={result.data as Record<string, unknown>[]} />
              )
            )}
            {!result && !error && !isRunning && (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground py-12">
                <div className="w-12 h-12 rounded-xl bg-accent flex items-center justify-center mb-3">
                  <Play className="h-5 w-5 text-muted-foreground/60" />
                </div>
                <p className="text-sm font-medium">Run a query to see results</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Ctrl+Enter or click Run above</p>
              </div>
            )}
            {isRunning && (
              <div className="flex flex-col items-center justify-center h-full py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
                <p className="text-sm font-medium text-foreground">Executing query...</p>
              </div>
            )}
          </div>
        </div>

        {/* History panel */}
        {showHistory && (
          <div className="border-t border-border max-h-44 overflow-y-auto custom-scrollbar p-3 bg-card/30">
            <p className="text-xs font-semibold text-muted-foreground mb-2">Query History</p>
            <div className="space-y-1">
              {history.map((item, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg hover:bg-accent cursor-pointer text-xs transition-colors"
                  onClick={() => { setSql(item.sql); setShowHistory(false); }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                    <span className="truncate font-mono text-foreground">{item.sql}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground shrink-0">
                    {item.duration && <span>{item.duration}ms</span>}
                    {item.error ? (
                      <span className="text-destructive font-medium">Failed</span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">{item.rowCount} rows</span>
                    )}
                  </div>
                </div>
              ))}
              {history.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">No queries yet</p>}
            </div>
          </div>
        )}
      </div>

      {/* Snippets panel */}
      {showSnippets && (
        <div className="w-full md:w-56 h-56 md:h-full border-t md:border-t-0 md:border-l border-border bg-card flex-shrink-0 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
              Snippets
            </span>
            <button onClick={() => setShowSnippets(false)} className="p-0.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1.5">
            {SQL_SNIPPETS.map((snippet) => (
              <div
                key={snippet.name}
                onClick={() => appendSnippet(snippet.sql)}
                className="group p-2.5 rounded-lg border border-border hover:border-primary/30 bg-card hover:bg-accent/50 cursor-pointer transition-all duration-150"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[11px] text-foreground">{snippet.name}</span>
                  <Plus className="h-3 w-3 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <p className="text-[10px] text-muted-foreground mt-0.5">{snippet.desc}</p>
                <pre className="text-[9px] font-mono bg-background text-muted-foreground rounded-md p-1.5 mt-1.5 overflow-x-auto truncate border border-border">
                  {snippet.sql}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
