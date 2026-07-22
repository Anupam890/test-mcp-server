import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const { servers } = await request.json();

  const results = await Promise.all(
    servers.map(async (server: { id: string; name: string; transport: string; command?: string; url?: string }) => {
      try {
        if (server.transport === "http" && server.url) {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 5000);
          try {
            const res = await fetch(server.url, { method: "GET", signal: controller.signal });
            clearTimeout(timeout);
            return { id: server.id, status: res.ok ? "healthy" : "unhealthy", latency: 0 };
          } catch {
            clearTimeout(timeout);
            return { id: server.id, status: "unreachable" };
          }
        }

        if (server.transport === "stdio") {
          return { id: server.id, status: "configured", message: "stdio server - cannot health check from serverless" };
        }

        return { id: server.id, status: "unknown" };
      } catch {
        return { id: server.id, status: "error" };
      }
    })
  );

  return NextResponse.json(results);
}
