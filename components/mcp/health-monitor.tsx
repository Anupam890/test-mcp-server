"use client";

import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw, Activity, Circle } from "lucide-react";

interface HealthStatus {
  id: string;
  status: "healthy" | "unhealthy" | "unreachable" | "unknown" | "error";
  latency?: number;
}

interface ServerInfo {
  id: string;
  name: string;
  transport: string;
  command?: string;
  url?: string;
  enabled: boolean;
}

export function HealthMonitor({ servers }: { servers: ServerInfo[] }) {
  const [statuses, setStatuses] = useState<Record<string, HealthStatus>>({});
  const [checking, setChecking] = useState(false);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);

  async function checkHealth() {
    setChecking(true);
    try {
      const enabledServers = servers.filter((s) => s.enabled);
      const res = await fetch("/api/mcp/health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ servers: enabledServers }),
      });
      const results: HealthStatus[] = await res.json();
      const map: Record<string, HealthStatus> = {};
      results.forEach((r) => { map[r.id] = r; });
      setStatuses(map);
      setLastCheck(new Date());
    } catch {} finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    if (servers.length > 0) checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, [servers.length]);

  const statusColors = {
    healthy: "bg-green-400",
    unhealthy: "bg-red-400",
    unreachable: "bg-yellow-400",
    unknown: "bg-gray-400",
    error: "bg-red-600",
  };

  const statusLabels = {
    healthy: "Healthy",
    unhealthy: "Unhealthy",
    unreachable: "Unreachable",
    unknown: "Unknown",
    error: "Error",
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-blue-500" />
          <span className="text-sm font-medium text-blue-800 dark:text-blue-200">Health Status</span>
        </div>
        <div className="flex items-center gap-2">
          {lastCheck && <span className="text-[10px] text-blue-400">Last: {lastCheck.toLocaleTimeString()}</span>}
          <Button variant="ghost" size="sm" onClick={checkHealth} disabled={checking} className="h-6 text-xs text-blue-500">
            <RefreshCw className={`h-3 w-3 ${checking ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>
      <div className="space-y-1.5">
        {servers.filter((s) => s.enabled).map((server) => {
          const status = statuses[server.id];
          return (
            <div key={server.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800">
              <div className="flex items-center gap-2">
                <Circle className={`h-2.5 w-2.5 fill-current ${status ? statusColors[status.status] : "bg-gray-300"} rounded-full`} />
                <span className="text-xs text-blue-800 dark:text-blue-200">{server.name}</span>
              </div>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {status ? statusLabels[status.status] : "Checking..."}
              </Badge>
            </div>
          );
        })}
      </div>
    </div>
  );
}
