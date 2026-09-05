import { createServerFn } from "@tanstack/react-start";

type Cached = { usd: number; change24h: number | null; at: number };
let cache: Cached | null = null;
const TTL_MS = 60_000;

/** Current BTC price in USD, from CoinMarketCap when a key is configured. */
export const btcPrice = createServerFn({ method: "GET" }).handler(async () => {
  if (cache && Date.now() - cache.at < TTL_MS) return { usd: cache.usd, change24h: cache.change24h };

  const key = process.env["CMC_API_KEY"];
  if (!key) return { usd: 0, change24h: null };

  const res = await fetch(
    "https://pro-api.coinmarketcap.com/v1/cryptocurrency/quotes/latest?symbol=BTC&convert=USD",
    { headers: { "X-CMC_PRO_API_KEY": key, accept: "application/json" } },
  );
  if (!res.ok) throw new Error(`Price unavailable (${res.status})`);
  const body = (await res.json()) as {
    data?: { BTC?: { quote?: { USD?: { price?: number; percent_change_24h?: number } } } };
  };
  const q = body.data?.BTC?.quote?.USD;
  const usd = Number(q?.price ?? 0);
  const change24h = q?.percent_change_24h ?? null;
  if (usd > 0) cache = { usd, change24h, at: Date.now() };
  return { usd, change24h };
});
