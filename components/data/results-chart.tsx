"use client";

import { useState, useMemo } from "react";
import { BarChart3, LineChart, AreaChart, AlertCircle } from "lucide-react";

interface QueryResultsChartProps {
  columns: string[];
  data: Record<string, unknown>[];
}

export function QueryResultsChart({ columns, data }: QueryResultsChartProps) {
  const numericColumns = useMemo(() => {
    if (!data || data.length === 0) return [];
    return columns.filter((col) => {
      return data.some((row) => {
        const val = row[col];
        return val !== null && !isNaN(Number(val)) && typeof val !== "boolean";
      });
    });
  }, [columns, data]);

  const categoricalColumns = useMemo(() => {
    return columns.filter((col) => !numericColumns.includes(col));
  }, [columns, numericColumns]);

  const [chartType, setChartType] = useState<"bar" | "line" | "area">("bar");
  const [xAxisCol, setXAxisCol] = useState<string>(categoricalColumns[0] || columns[0] || "");
  const [yAxisCol, setYAxisCol] = useState<string>(numericColumns[0] || columns[0] || "");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
        <AlertCircle className="h-8 w-8 mb-2 opacity-50" />
        <p className="text-sm">No data for charting</p>
      </div>
    );
  }

  const svgWidth = 600;
  const svgHeight = 280;
  const paddingLeft = 60;
  const paddingRight = 30;
  const paddingTop = 20;
  const paddingBottom = 50;
  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  const points = useMemo(() => {
    const subset = data.slice(0, 100);
    const yValues = subset.map(row => Number(row[yAxisCol] || 0));
    const maxVal = Math.max(...yValues, 1);
    const minVal = Math.min(...yValues, 0);
    const range = maxVal - minVal;

    return subset.map((row, idx) => {
      const xLabel = String(row[xAxisCol] ?? "");
      const yVal = Number(row[yAxisCol] || 0);
      const x = paddingLeft + (idx / (subset.length - 1 || 1)) * chartWidth;
      const ratio = range ? (yVal - minVal) / range : 0.5;
      const y = svgHeight - paddingBottom - (ratio * chartHeight);
      return { x, y, xLabel, yVal, row, index: idx };
    });
  }, [data, xAxisCol, yAxisCol, chartWidth, chartHeight, paddingLeft, paddingBottom, svgHeight]);

  const yAxisMax = useMemo(() => {
    const vals = data.slice(0, 100).map(row => Number(row[yAxisCol] || 0));
    return Math.max(...vals, 1);
  }, [data, yAxisCol]);

  const linePath = useMemo(() => {
    if (points.length < 2) return "";
    return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length < 2) return "";
    const baseline = svgHeight - paddingBottom;
    const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    return `${path} L ${points[points.length - 1].x} ${baseline} L ${points[0].x} ${baseline} Z`;
  }, [points, paddingBottom, svgHeight]);

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="flex flex-col h-full p-4 space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Type</span>
            <div className="flex bg-accent p-0.5 rounded-lg border border-border">
              {[
                { type: "bar", icon: BarChart3, label: "Bar" },
                { type: "line", icon: LineChart, label: "Line" },
                { type: "area", icon: AreaChart, label: "Area" }
              ].map((style) => (
                <button
                  key={style.type}
                  onClick={() => setChartType(style.type as "bar" | "line" | "area")}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-medium transition-all ${chartType === style.type ? "bg-card text-foreground shadow-sm border border-border" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <style.icon className="h-3 w-3" /> {style.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">X-Axis</span>
            <select
              value={xAxisCol}
              onChange={(e) => setXAxisCol(e.target.value)}
              className="h-7 text-xs bg-card text-foreground border border-border rounded-lg px-2 py-0.5 outline-none w-36 cursor-pointer"
            >
              {columns.map((c) => (<option key={c} value={c}>{c}</option>))}
            </select>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Y-Axis</span>
            <select
              value={yAxisCol}
              onChange={(e) => setYAxisCol(e.target.value)}
              className="h-7 text-xs bg-card text-foreground border border-border rounded-lg px-2 py-0.5 outline-none w-36 cursor-pointer"
            >
              {numericColumns.map((c) => (<option key={c} value={c}>{c}</option>))}
              {numericColumns.length === 0 && columns.map((c) => (<option key={c} value={c}>{c}</option>))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-accent px-2.5 py-1.5 rounded-lg border border-border">
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse-glow" />
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider font-mono">
              {yAxisCol}
            </span>
          </div>
          {data.length > 100 && (
            <span className="text-[10px] text-muted-foreground font-medium">First 100 rows</span>
          )}
        </div>
      </div>

      {/* Chart */}
      <div className="relative flex-1 min-h-[300px] border border-border rounded-xl bg-card p-3 flex items-center justify-center">
        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full text-border max-h-[320px]">
          <defs>
            <linearGradient id="areaGlow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.54 0.18 270)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="oklch(0.54 0.18 270)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="barGlow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.54 0.18 270)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="oklch(0.48 0.16 280)" stopOpacity="0.7" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((r, i) => {
            const y = paddingTop + r * chartHeight;
            const valMark = (yAxisMax * (1 - r)).toLocaleString([], { maximumFractionDigits: 1 });
            return (
              <g key={i} className="opacity-30">
                <line x1={paddingLeft} y1={y} x2={svgWidth - paddingRight} y2={y} stroke="currentColor" strokeWidth="0.5" strokeDasharray="4,4" />
                <text x={paddingLeft - 8} y={y + 3} textAnchor="end" className="fill-muted-foreground font-mono text-[9px]">{valMark}</text>
              </g>
            );
          })}

          <line x1={paddingLeft} y1={svgHeight - paddingBottom} x2={svgWidth - paddingRight} y2={svgHeight - paddingBottom} stroke="currentColor" strokeWidth="1" />
          <line x1={paddingLeft} y1={paddingTop} x2={paddingLeft} y2={svgHeight - paddingBottom} stroke="currentColor" strokeWidth="1" />

          {chartType === "area" && points.length > 1 && (
            <>
              <path d={areaPath} fill="url(#areaGlow)" />
              <path d={linePath} fill="none" stroke="oklch(0.54 0.18 270)" strokeWidth="2" />
            </>
          )}

          {chartType === "line" && points.length > 1 && (
            <path d={linePath} fill="none" stroke="oklch(0.54 0.18 270)" strokeWidth="2" />
          )}

          {(chartType === "line" || chartType === "area") && points.map((p, idx) => (
            <g key={idx}>
              <circle
                cx={p.x} cy={p.y} r={hoveredIdx === idx ? 5 : 3}
                fill={hoveredIdx === idx ? "oklch(0.54 0.18 270)" : "white"}
                stroke="oklch(0.54 0.18 270)" strokeWidth={hoveredIdx === idx ? 3 : 2}
                className="cursor-pointer transition-all duration-150"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          ))}

          {chartType === "bar" && points.map((p, idx) => {
            const baseline = svgHeight - paddingBottom;
            const barWidth = Math.max(2, Math.min(25, (chartWidth / points.length) * 0.7));
            const barHeight = baseline - p.y;
            return (
              <g key={idx}>
                <rect
                  x={p.x - barWidth / 2} y={p.y} width={barWidth} height={Math.max(2, barHeight)}
                  fill="url(#barGlow)" rx="2"
                  className={`cursor-pointer transition-all duration-150 ${hoveredIdx === idx ? "opacity-100" : "opacity-80"}`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              </g>
            );
          })}

          {points.map((p, idx) => {
            const modulo = Math.ceil(points.length / 8);
            if (idx % modulo !== 0) return null;
            return (
              <text key={idx} x={p.x} y={svgHeight - paddingBottom + 16} textAnchor="middle" className="fill-muted-foreground text-[8px]">
                {p.xLabel.length > 8 ? p.xLabel.slice(0, 7) + ".." : p.xLabel}
              </text>
            );
          })}
        </svg>

        {hoveredPoint && (
          <div
            className="absolute z-10 p-2.5 rounded-lg border border-border bg-card shadow-lg pointer-events-none text-left animate-fade-in"
            style={{
              left: `${Math.min(90, Math.max(10, (hoveredPoint.x / svgWidth) * 100))}%`,
              top: `${Math.min(85, Math.max(10, (hoveredPoint.y / svgHeight) * 100 - 15))}%`,
              transform: "translate(-50%, -100%)",
              minWidth: "120px"
            }}
          >
            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">
              {xAxisCol}: <span className="text-foreground lowercase font-medium">{hoveredPoint.xLabel}</span>
            </div>
            <div className="text-sm font-bold text-primary mt-0.5">
              {hoveredPoint.yVal.toLocaleString()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
