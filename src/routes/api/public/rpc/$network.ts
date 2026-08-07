import { createFileRoute } from "@tanstack/react-router";

// Alchemy network slugs we allow through the proxy.
const ALCHEMY_NETWORKS: Record<string, string> = {
  "eth-mainnet": "https://eth-mainnet.g.alchemy.com/v2/",
  "base-mainnet": "https://base-mainnet.g.alchemy.com/v2/",
  "bnb-mainnet": "https://bnb-mainnet.g.alchemy.com/v2/",
  "polygon-mainnet": "https://polygon-mainnet.g.alchemy.com/v2/",
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

export const Route = createFileRoute("/api/public/rpc/$network")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request, params }) => {
        const base = ALCHEMY_NETWORKS[params.network];
        if (!base) return json({ error: "Unsupported network" }, 404);

        const key = process.env["ALCHEMY_KEY"];
        if (!key) return json({ error: "ALCHEMY_KEY not configured" }, 502);

        try {
          const body = await request.text();
          const upstream = await fetch(`${base}${key}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
          });
          const text = await upstream.text();
          return new Response(text, {
            status: upstream.status,
            headers: { "Content-Type": "application/json", ...CORS },
          });
        } catch (e) {
          return json({ error: (e as Error).message }, 502);
        }
      },
    },
  },
});
