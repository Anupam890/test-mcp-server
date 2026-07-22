"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";

interface QueryResultsTableProps {
  columns: string[];
  data: Record<string, unknown>[];
  duration?: number;
  rowCount?: number;
}

export function QueryResultsTable({ columns, data, duration, rowCount }: QueryResultsTableProps) {
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const pageSize = 50;

  const sorted = [...data].sort((a, b) => {
    if (!sortCol) return 0;
    const aVal = a[sortCol];
    const bVal = b[sortCol];
    if (aVal == null) return 1;
    if (bVal == null) return -1;
    const cmp = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
    return sortDir === "asc" ? cmp : -cmp;
  });

  const paged = sorted.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.ceil(data.length / pageSize);

  function handleSort(col: string) {
    if (sortCol === col) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  }

  function exportCsv() {
    const header = columns.join(",");
    const rows = data.map((row) => columns.map((c) => JSON.stringify(row[c] ?? "")).join(","));
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "query_results.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-card/30">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="font-medium">{rowCount ?? data.length} rows</span>
          {duration !== undefined && <span>{duration}ms</span>}
          <span>{columns.length} cols</span>
        </div>
        <Button variant="ghost" size="sm" onClick={exportCsv} className="h-7 text-xs text-muted-foreground">
          <Download className="h-3 w-3 mr-1" /> CSV
        </Button>
      </div>

      <div className="flex-1 overflow-auto custom-scrollbar">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-card z-10">
            <tr>
              <th className="px-3 py-2 text-left text-muted-foreground font-medium border-b border-border w-10">#</th>
              {columns.map((col) => (
                <th
                  key={col}
                  className="px-3 py-2 text-left font-medium border-b border-border cursor-pointer hover:bg-accent text-foreground whitespace-nowrap transition-colors"
                  onClick={() => handleSort(col)}
                >
                  <span className="flex items-center gap-1">
                    {col}
                    {sortCol === col && <ArrowUpDown className="h-3 w-3 text-primary" />}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.map((row, i) => (
              <tr key={i} className="hover:bg-accent/50 border-b border-border/50 transition-colors">
                <td className="px-3 py-1.5 text-muted-foreground font-mono">{page * pageSize + i + 1}</td>
                {columns.map((col) => (
                  <td key={col} className="px-3 py-1.5 text-foreground max-w-[300px] truncate font-mono">
                    {row[col] == null ? <span className="text-muted-foreground italic">null</span> : String(row[col])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 py-2 border-t border-border bg-card/30">
          <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)} className="h-7">
            <ChevronLeft className="h-3 w-3" />
          </Button>
          <span className="text-xs text-muted-foreground">{page + 1} / {totalPages}</span>
          <Button variant="ghost" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)} className="h-7">
            <ChevronRight className="h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  );
}
