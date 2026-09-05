// Esplora (mempool.space) client — all calls go through our same-origin proxy.
const BASE = "/api/public/btc";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Public Esplora endpoints rate-limit bursts, so queue requests with a small gap.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const out = await fn();
    await sleep(120);
    return out;
  });
  queue = run.catch(() => undefined);
  return run as Promise<T>;
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  return enqueue(async () => {
    let res = await fetch(`${BASE}/${path}`, init);
    for (let attempt = 0; attempt < 3 && res.status === 429; attempt++) {
      await sleep(700 * (attempt + 1));
      res = await fetch(`${BASE}/${path}`, init);
    }
    return res;
  });
}

async function get<T>(path: string): Promise<T> {
  const res = await request(path, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

async function getText(path: string): Promise<string> {
  const res = await request(path);
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  return (await res.text()).trim();
}


export type AddressStats = {
  address: string;
  chain_stats: { funded_txo_sum: number; spent_txo_sum: number; tx_count: number };
  mempool_stats: { funded_txo_sum: number; spent_txo_sum: number; tx_count: number };
};

export type Utxo = {
  txid: string;
  vout: number;
  value: number;
  status: { confirmed: boolean; block_height?: number; block_time?: number };
};

export type EsploraTx = {
  txid: string;
  fee: number;
  status: { confirmed: boolean; block_height?: number; block_time?: number };
  vin: { prevout: { scriptpubkey_address?: string; value: number } | null }[];
  vout: { scriptpubkey_address?: string; value: number }[];
};

export type FeeEstimates = Record<string, number>;

export async function getAddressStats(address: string): Promise<AddressStats> {
  return get<AddressStats>(`address/${address}`);
}

export async function getAddressBalanceSats(address: string): Promise<{ confirmed: bigint; pending: bigint }> {
  const s = await getAddressStats(address);
  return {
    confirmed: BigInt(s.chain_stats.funded_txo_sum - s.chain_stats.spent_txo_sum),
    pending: BigInt(s.mempool_stats.funded_txo_sum - s.mempool_stats.spent_txo_sum),
  };
}

export async function getUtxos(address: string): Promise<Utxo[]> {
  return get<Utxo[]>(`address/${address}/utxo`);
}

export async function getAddressTxs(address: string): Promise<EsploraTx[]> {
  return get<EsploraTx[]>(`address/${address}/txs`);
}

export async function getFeeEstimates(): Promise<FeeEstimates> {
  return get<FeeEstimates>("fee-estimates");
}

export async function getTxHex(txid: string): Promise<string> {
  return getText(`tx/${txid}/hex`);
}

export async function getTipHeight(): Promise<number> {
  return Number(await getText("blocks/tip/height"));
}

export async function broadcastTx(rawHex: string): Promise<string> {
  const res = await fetch(`${BASE}/tx`, {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: rawHex,
  });
  const text = (await res.text()).trim();
  if (!res.ok) throw new Error(text || `Broadcast failed (${res.status})`);
  return text;
}

export const EXPLORER = "https://mempool.space";
export const txUrl = (txid: string) => `${EXPLORER}/tx/${txid}`;
export const addressUrl = (a: string) => `${EXPLORER}/address/${a}`;
