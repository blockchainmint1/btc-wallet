// Same-origin proxy to an Esplora-compatible API (mempool.space by default).
import { createFileRoute } from "@tanstack/react-router";

function base(): string {
  return (process.env["BTC_ESPLORA_URL"] || "https://mempool.space/api").replace(/\/+$/, "");
}

async function proxy(request: Request, splat: string): Promise<Response> {
  const url = new URL(request.url);
  const target = `${base()}/${splat}${url.search}`;
  const init: RequestInit = { method: request.method, headers: { accept: "*/*" } };
  if (request.method === "POST") {
    init.body = await request.text();
    init.headers = { ...init.headers, "content-type": "text/plain" };
  }
  const res = await fetch(target, init);
  const body = await res.text();
  return new Response(body, {
    status: res.status,
    headers: {
      "content-type": res.headers.get("content-type") || "text/plain",
      "cache-control": "no-store",
    },
  });
}

export const Route = createFileRoute("/api/public/btc/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => proxy(request, (params as { _splat?: string })._splat ?? ""),
      POST: async ({ request, params }) => proxy(request, (params as { _splat?: string })._splat ?? ""),
    },
  },
});
