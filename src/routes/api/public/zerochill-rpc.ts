import { createFileRoute } from "@tanstack/react-router";

const FALLBACK_UPSTREAM = "https://rpc.zerochill.com";

function upstreamRequest(): { url: string; headers: Record<string, string> } {
  const url = process.env["ZCU_RPC_URL"] || FALLBACK_UPSTREAM;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const user = process.env["ZCU_RPC_USER"];
  const pass = process.env["ZCU_RPC_PASS"];
  if (user && pass) {
    headers["Authorization"] = "Basic " + btoa(`${user}:${pass}`);
  }
  return { url, headers };
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export const Route = createFileRoute("/api/public/zerochill-rpc")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        try {
          const body = await request.text();
          const { url, headers } = upstreamRequest();
          const upstream = await fetch(url, {
            method: "POST",
            headers,
            body,
          });
          const text = await upstream.text();
          return new Response(text, {
            status: upstream.status,
            headers: {
              "Content-Type": "application/json",
              ...CORS,
            },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ error: (e as Error).message }),
            { status: 502, headers: { "Content-Type": "application/json", ...CORS } },
          );
        }
      },
    },
  },
});
