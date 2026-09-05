// Lightning: talk to our own LND node over its REST API (server side only).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type LndConfig = { url: string; macaroons: string[] };

/**
 * LND's REST API wants the macaroon hex-encoded. People paste it in many
 * shapes (hex, hex with 0x, base64, base64url, wrapped in quotes/newlines),
 * so build a list of candidate encodings and try each until one works.
 */
function macaroonCandidates(raw: string): string[] {
  const v = raw.trim().replace(/^["']|["']$/g, "").replace(/\s+/g, "");
  const out: string[] = [];
  const hex = v.replace(/^0x/i, "");
  if (/^[0-9a-fA-F]+$/.test(hex) && hex.length % 2 === 0) out.push(hex.toLowerCase());
  const b64 = v.replace(/-/g, "+").replace(/_/g, "/");
  try {
    const bytes = Buffer.from(b64, "base64");
    if (bytes.length) {
      const asHex = bytes.toString("hex");
      if (!out.includes(asHex)) out.push(asHex);
      // Some setups store the macaroon file base64-encoded *twice*.
      const inner = bytes.toString("utf8").trim();
      if (/^[0-9a-fA-F]+$/.test(inner) && inner.length % 2 === 0 && !out.includes(inner.toLowerCase())) {
        out.push(inner.toLowerCase());
      }
    }
  } catch {
    /* not base64 */
  }
  if (!out.length) throw new Error("LND_MACAROON is not valid hex or base64.");
  return out;
}

function config(): LndConfig {
  const url = (process.env["LND_REST_URL"] || "").replace(/\/+$/, "");
  const rawMacaroon = process.env["LND_MACAROON"] || "";
  if (!url || !rawMacaroon) {
    throw new Error("Lightning node is not configured yet (LND_REST_URL / LND_MACAROON).");
  }
  const macaroons = macaroonCandidates(rawMacaroon);
  const t = rawMacaroon.trim().replace(/^["']|["']$/g, "").replace(/\s+/g, "");
  console.error(
    `[lnd] url=${url} rawLen=${t.length} hexish=${/^[0-9a-fA-F]+$/.test(t)} b64ish=${/^[A-Za-z0-9+/=_-]+$/.test(t)} firstByte=${macaroons[0]?.slice(0, 2)} candidates=${macaroons.map((m) => m.length / 2 + "B").join(",")}`,
  );
  return { url, macaroons };
}


async function lnd<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const { url, macaroons } = config();
  let lastStatus = 0;
  let lastText = "";
  for (const macaroon of macaroons) {
    const res = await fetch(`${url}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        "Grpc-Metadata-macaroon": macaroon,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const text = await res.text();
    if (res.ok) {
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new Error(`Unexpected response from Lightning node: ${text.slice(0, 200)}`);
      }
    }
    lastStatus = res.status;
    lastText = text;
    // Only retry the next encoding when the macaroon itself was the problem.
    if (!/macaroon/i.test(text)) break;
  }
  console.error(`LND ${path} failed [${lastStatus}]: ${lastText}`);
  throw new Error(`Lightning node error [${lastStatus}]: ${lastText.slice(0, 400)}`);
}

export const lightningConfigured = createServerFn({ method: "GET" }).handler(async () => {
  return { configured: Boolean(process.env["LND_REST_URL"] && process.env["LND_MACAROON"]) };
});

export const lightningStatus = createServerFn({ method: "GET" }).handler(async () => {
  const info = await lnd<{
    alias: string;
    identity_pubkey: string;
    num_active_channels: number;
    num_peers: number;
    block_height: number;
    synced_to_chain: boolean;
    version: string;
  }>("/v1/getinfo");

  const bal = await lnd<{
    balance: string;
    local_balance?: { sat: string };
    remote_balance?: { sat: string };
  }>("/v1/balance/channels");

  return {
    alias: info.alias,
    pubkey: info.identity_pubkey,
    channels: info.num_active_channels,
    peers: info.num_peers,
    blockHeight: info.block_height,
    synced: info.synced_to_chain,
    version: info.version,
    localSats: Number(bal.local_balance?.sat ?? bal.balance ?? 0),
    remoteSats: Number(bal.remote_balance?.sat ?? 0),
  };
});

export const createLightningInvoice = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        amountSats: z.number().int().min(0).max(100_000_000),
        memo: z.string().max(200).optional(),
        expirySeconds: z.number().int().min(60).max(86_400).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const res = await lnd<{ payment_request: string; r_hash: string; add_index: string }>("/v1/invoices", {
      method: "POST",
      body: {
        value: String(data.amountSats),
        memo: data.memo ?? "",
        expiry: String(data.expirySeconds ?? 3600),
      },
    });
    return { paymentRequest: res.payment_request, rHash: res.r_hash };
  });

export const decodeLightningInvoice = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ payreq: z.string().min(20).max(4000) }).parse(d))
  .handler(async ({ data }) => {
    const pr = data.payreq.trim().replace(/^lightning:/i, "");
    const res = await lnd<{
      destination: string;
      payment_hash: string;
      num_satoshis: string;
      timestamp: string;
      expiry: string;
      description: string;
    }>(`/v1/payreq/${encodeURIComponent(pr)}`);
    return {
      destination: res.destination,
      paymentHash: res.payment_hash,
      amountSats: Number(res.num_satoshis || 0),
      description: res.description,
      expiresAt: (Number(res.timestamp) + Number(res.expiry)) * 1000,
    };
  });

export const invoiceStatus = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ rHash: z.string().min(4).max(200) }).parse(d))
  .handler(async ({ data }) => {
    // r_hash comes back base64 from LND; the lookup endpoint wants URL-safe base64.
    const h = data.rHash.replace(/\+/g, "-").replace(/\//g, "_");
    const res = await lnd<{ settled: boolean; state: string; amt_paid_sat: string }>(
      `/v2/invoices/lookup?payment_hash=${encodeURIComponent(h)}`,
    );
    return { settled: Boolean(res.settled), state: res.state, paidSats: Number(res.amt_paid_sat || 0) };
  });

export const payLightningInvoice = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        payreq: z.string().min(20).max(4000),
        amountSats: z.number().int().min(0).max(100_000_000).optional(),
        maxFeeSats: z.number().int().min(0).max(1_000_000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const body: Record<string, unknown> = {
      payment_request: data.payreq.trim().replace(/^lightning:/i, ""),
      fee_limit: { fixed: String(data.maxFeeSats ?? 100) },
    };
    if (data.amountSats) body.amt = String(data.amountSats);

    const res = await lnd<{
      payment_error: string;
      payment_preimage: string;
      payment_hash: string;
      payment_route?: { total_amt: string; total_fees: string };
    }>("/v1/channels/transactions", { method: "POST", body });

    if (res.payment_error) throw new Error(res.payment_error);
    return {
      preimage: res.payment_preimage,
      paymentHash: res.payment_hash,
      amountSats: Number(res.payment_route?.total_amt ?? 0),
      feeSats: Number(res.payment_route?.total_fees ?? 0),
    };
  });

export const recentLightningActivity = createServerFn({ method: "GET" }).handler(async () => {
  const invoices = await lnd<{
    invoices: { memo: string; value: string; settled: boolean; settle_date: string; payment_request: string }[];
  }>("/v1/invoices?reversed=true&num_max_invoices=15");

  const payments = await lnd<{
    payments: { payment_hash: string; value_sat: string; fee_sat: string; status: string; creation_date: string }[];
  }>("/v1/payments?reversed=true&max_payments=15&include_incomplete=false");

  return {
    invoices: (invoices.invoices ?? []).map((i) => ({
      memo: i.memo,
      amountSats: Number(i.value || 0),
      settled: i.settled,
      settledAt: Number(i.settle_date || 0) * 1000,
    })),
    payments: (payments.payments ?? []).map((p) => ({
      hash: p.payment_hash,
      amountSats: Number(p.value_sat || 0),
      feeSats: Number(p.fee_sat || 0),
      status: p.status,
      createdAt: Number(p.creation_date || 0) * 1000,
    })),
  };
});
