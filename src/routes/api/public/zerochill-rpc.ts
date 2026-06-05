import { createFileRoute } from "@tanstack/react-router";

const UPSTREAM = "http://rpc.zerochill.com";

const corsHeaders: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

export const Route = createFileRoute("/api/public/zerochill-rpc")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: corsHeaders }),
      POST: async ({ request }) => {
        const body = await request.text();
        try {
          const upstream = await fetch(UPSTREAM, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body,
          });
          const text = await upstream.text();
          return new Response(text, {
            status: upstream.status,
            headers: {
              "content-type": upstream.headers.get("content-type") ?? "application/json",
              ...corsHeaders,
            },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ error: { message: (e as Error).message } }),
            { status: 502, headers: { "content-type": "application/json", ...corsHeaders } },
          );
        }
      },
    },
  },
});
