// Same-origin proxy to an Esplora-compatible API (mempool.space by default),
// with a NowNodes (Blockbook) fallback when the public API is rate-limited or down.
import { createFileRoute } from "@tanstack/react-router";

function base(): string {
  return (process.env["BTC_ESPLORA_URL"] || "https://mempool.space/api").replace(/\/+$/, "");
}

function nowNodesBase(): string | null {
  const key = process.env["NOWNODES_API_KEY"];
  if (!key) return null;
  return (process.env["NOWNODES_BTCBOOK_URL"] || "https://btcbook.nownodes.io").replace(/\/+$/, "");
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function text(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "text/plain", "cache-control": "no-store" },
  });
}

async function nn<T>(path: string, init?: RequestInit): Promise<T> {
  const root = nowNodesBase();
  if (!root) throw new Error("NowNodes not configured");
  const res = await fetch(`${root}${path}`, {
    ...init,
    headers: { accept: "application/json", "api-key": process.env["NOWNODES_API_KEY"]!, ...(init?.headers ?? {}) },
  });
  const body = await res.text();
  if (!res.ok) throw new Error(body || `NowNodes ${res.status}`);
  try {
    return JSON.parse(body) as T;
  } catch {
    return body as unknown as T;
  }
}

type BbAddress = {
  balance: string;
  totalReceived: string;
  totalSent: string;
  txs: number;
  unconfirmedBalance?: string;
  unconfirmedTxs?: number;
  transactions?: BbTx[];
};

type BbTx = {
  txid: string;
  fees?: string;
  blockHeight?: number;
  blockTime?: number;
  confirmations?: number;
  vin: { addresses?: string[]; value?: string; isAddress?: boolean }[];
  vout: { addresses?: string[]; value?: string }[];
  hex?: string;
};

function mapTx(t: BbTx) {
  const confirmed = (t.confirmations ?? 0) > 0;
  return {
    txid: t.txid,
    fee: Number(t.fees ?? 0),
    status: {
      confirmed,
      ...(confirmed && t.blockHeight ? { block_height: t.blockHeight } : {}),
      ...(confirmed && t.blockTime ? { block_time: t.blockTime } : {}),
    },
    vin: t.vin.map((v) => ({
      prevout: v.addresses?.[0] ? { scriptpubkey_address: v.addresses[0], value: Number(v.value ?? 0) } : null,
    })),
    vout: t.vout.map((v) => ({
      ...(v.addresses?.[0] ? { scriptpubkey_address: v.addresses[0] } : {}),
      value: Number(v.value ?? 0),
    })),
  };
}

/** Serve an Esplora-shaped response for the handful of paths this wallet uses, via Blockbook. */
async function fallback(method: string, splat: string, body: string | null): Promise<Response> {
  if (method === "POST" && splat === "tx") {
    const out = await nn<{ result?: string; error?: { message: string } }>("/api/v2/sendtx/", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: body ?? "",
    });
    if (out?.error) throw new Error(out.error.message);
    return text(out?.result ?? "");
  }

  if (splat === "blocks/tip/height") {
    const info = await nn<{ blockbook?: { bestHeight?: number } }>("/api/v2");
    return text(String(info.blockbook?.bestHeight ?? 0));
  }

  if (splat === "fee-estimates") {
    const targets = [1, 2, 3, 6, 10, 25];
    const out: Record<string, number> = {};
    await Promise.all(
      targets.map(async (t) => {
        const r = await nn<{ result: string }>(`/api/v2/estimatefee/${t}`);
        // Blockbook returns BTC/kB; Esplora returns sat/vB.
        const satPerVb = (Number(r.result) * 1e8) / 1000;
        if (Number.isFinite(satPerVb) && satPerVb > 0) out[String(t)] = satPerVb;
      }),
    );
    return json(out);
  }

  const hexMatch = /^tx\/([0-9a-fA-F]{64})\/hex$/.exec(splat);
  if (hexMatch) {
    const t = await nn<BbTx>(`/api/v2/tx/${hexMatch[1]}`);
    return text(t.hex ?? "");
  }

  const utxoMatch = /^address\/([^/]+)\/utxo$/.exec(splat);
  if (utxoMatch) {
    const list = await nn<{ txid: string; vout: number; value: string; height?: number; confirmations: number }[]>(
      `/api/v2/utxo/${utxoMatch[1]}?confirmed=false`,
    );
    return json(
      list.map((u) => ({
        txid: u.txid,
        vout: u.vout,
        value: Number(u.value),
        status: { confirmed: u.confirmations > 0, ...(u.height ? { block_height: u.height } : {}) },
      })),
    );
  }

  const txsMatch = /^address\/([^/]+)\/txs$/.exec(splat);
  if (txsMatch) {
    const a = await nn<BbAddress>(`/api/v2/address/${txsMatch[1]}?details=txs&pageSize=25`);
    return json((a.transactions ?? []).map(mapTx));
  }

  const addrMatch = /^address\/([^/]+)$/.exec(splat);
  if (addrMatch) {
    const a = await nn<BbAddress>(`/api/v2/address/${addrMatch[1]}?details=basic`);
    const unconf = Number(a.unconfirmedBalance ?? "0");
    return json({
      address: addrMatch[1],
      chain_stats: {
        funded_txo_sum: Number(a.totalReceived ?? "0"),
        spent_txo_sum: Number(a.totalSent ?? "0"),
        tx_count: a.txs ?? 0,
      },
      mempool_stats: {
        funded_txo_sum: unconf > 0 ? unconf : 0,
        spent_txo_sum: unconf < 0 ? -unconf : 0,
        tx_count: a.unconfirmedTxs ?? 0,
      },
    });
  }

  throw new Error(`No fallback for ${splat}`);
}

async function proxy(request: Request, splat: string): Promise<Response> {
  const url = new URL(request.url);
  const body = request.method === "POST" ? await request.text() : null;

  const primary = async () => {
    const init: RequestInit = { method: request.method, headers: { accept: "*/*" } };
    if (body !== null) {
      init.body = body;
      init.headers = { ...init.headers, "content-type": "text/plain" };
    }
    return fetch(`${base()}/${splat}${url.search}`, init);
  };

  let res: Response | null = null;
  try {
    res = await primary();
  } catch {
    res = null;
  }

  const shouldFallback = !res || res.status === 429 || res.status >= 500;
  if (shouldFallback && nowNodesBase()) {
    try {
      return await fallback(request.method, splat, body);
    } catch {
      // fall through to whatever the primary said
    }
  }

  if (!res) return text("Upstream unavailable", 502);
  const out = await res.text();
  return new Response(out, {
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
