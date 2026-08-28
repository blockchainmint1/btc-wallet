import { Contract, FallbackProvider, JsonRpcProvider, Wallet, formatUnits, parseUnits } from "ethers";
export { formatUnits };
import { CHAINS, type ChainId, type TokenInfo } from "./chains";
import { getEffectiveGasPrice, getFeeFields, type FeeFields } from "./fees";

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
  "function name() view returns (string)",
  "function transfer(address to, uint256 value) returns (bool)",
];

type AnyProvider = FallbackProvider | JsonRpcProvider;
const providerCache = new Map<ChainId, AnyProvider>();

function absolute(url: string) {
  if (!url.startsWith("/")) return url;
  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:8080";
  return origin + url;
}

function makeJsonRpc(url: string, chainId: number) {
  // batchMaxCount: 1 disables JSON-RPC batching — several endpoints reject
  // batches larger than 3. ethers needs an absolute URL for same-origin proxies.
  return new JsonRpcProvider(absolute(url), chainId, { staticNetwork: true, batchMaxCount: 1 });
}

export function getProvider(chainId: ChainId): AnyProvider {
  let p = providerCache.get(chainId);
  if (!p) {
    const chain = CHAINS[chainId];
    const urls = chain.rpcs?.length ? chain.rpcs : [chain.rpc];
    if (urls.length === 1) {
      // Single endpoint: talk to it directly. FallbackProvider with one runner
      // throws "no runners?!" as soon as that runner stalls or errors once.
      p = makeJsonRpc(urls[0], chain.chainId);
    } else {
      const providers = urls.map((url, i) => ({
        provider: makeJsonRpc(url, chain.chainId),
        priority: i + 1,
        stallTimeout: i === 0 ? 10000 : 4000,
        weight: i === 0 ? 2 : 1,
      }));
      p = new FallbackProvider(providers, chain.chainId, { quorum: 1 });
    }
    providerCache.set(chainId, p);
  }
  return p;
}

export async function getNativeBalance(chainId: ChainId, address: string) {
  const p = getProvider(chainId);
  const bal = await p.getBalance(address);
  return { raw: bal, formatted: formatUnits(bal, 18) };
}

export async function getTokenBalance(chainId: ChainId, token: TokenInfo, address: string) {
  const p = getProvider(chainId);
  const c = new Contract(token.address, ERC20_ABI, p);
  const bal: bigint = await c.balanceOf(address);
  return { raw: bal, formatted: formatUnits(bal, token.decimals) };
}

export async function fetchTokenMeta(chainId: ChainId, contractAddress: string): Promise<TokenInfo> {
  const p = getProvider(chainId);
  const c = new Contract(contractAddress, ERC20_ABI, p);
  const [symbol, name, decimals] = await Promise.all([c.symbol(), c.name(), c.decimals()]);
  return { symbol, name, address: contractAddress, decimals: Number(decimals) };
}

/**
 * If a tx is rejected as REPLACEMENT_UNDERPRICED, a stuck tx with the same
 * nonce is already in the mempool. Nodes only replace it when the new fee is
 * ~10%+ higher, so retry with progressively bumped fees (25% per attempt).
 */
function bumpFees(fee: FeeFields): FeeFields {
  const bump = (v?: bigint) => (v == null ? v : (v * 125n) / 100n);
  if (fee.type === 0) return { type: 0, gasPrice: bump(fee.gasPrice)! };
  return {
    type: 2,
    maxFeePerGas: bump(fee.maxFeePerGas),
    maxPriorityFeePerGas: bump(fee.maxPriorityFeePerGas),
  };
}

function isReplacementUnderpriced(e: unknown): boolean {
  const err = e as { code?: string; info?: { error?: { message?: string } } };
  return (
    err?.code === "REPLACEMENT_UNDERPRICED" ||
    /replacement (transaction )?underpriced/i.test(err?.info?.error?.message ?? "")
  );
}

async function sendWithBump(
  fee: FeeFields,
  send: (f: FeeFields) => Promise<unknown>,
): Promise<unknown> {
  let current = fee;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await send(current);
    } catch (e) {
      if (!isReplacementUnderpriced(e)) throw e;
      lastErr = e;
      current = bumpFees(current);
    }
  }
  throw lastErr;
}

export async function sendNative(opts: {
  chainId: ChainId;
  privateKey: string;
  to: string;
  amount: string; // human-readable, e.g. "0.01"
}) {
  const p = getProvider(opts.chainId);
  const wallet = new Wallet(opts.privateKey, p);
  const fee = await getFeeFields(opts.chainId, p);
  const tx = await sendWithBump(fee, (f) =>
    wallet.sendTransaction({
      to: opts.to,
      value: parseUnits(opts.amount, 18),
      ...f,
    }),
  );
  return tx;
}

export async function sendToken(opts: {
  chainId: ChainId;
  privateKey: string;
  token: TokenInfo;
  to: string;
  amount: string;
}) {
  const p = getProvider(opts.chainId);
  const wallet = new Wallet(opts.privateKey, p);
  const c = new Contract(opts.token.address, ERC20_ABI, wallet);
  const fee = await getFeeFields(opts.chainId, p);
  const tx = await sendWithBump(fee, (f) =>
    c.transfer(opts.to, parseUnits(opts.amount, opts.token.decimals), { ...f }),
  );
  return tx;
}

/** Estimate the max native amount that can be swept (balance minus gas cost). */
export async function estimateNativeSweep(chainId: ChainId, from: string) {
  const p = getProvider(chainId);
  const [bal, maxFee] = await Promise.all([p.getBalance(from), getEffectiveGasPrice(chainId, p)]);
  const gasLimit = 21000n;
  const cost = gasLimit * maxFee;
  const sendable = bal > cost ? bal - cost : 0n;
  return {
    balance: bal,
    cost,
    sendable,
    formattedBalance: formatUnits(bal, 18),
    formattedCost: formatUnits(cost, 18),
    formattedSendable: formatUnits(sendable, 18),
  };
}

/** Estimate the gas cost (in wei) of a single 21k native transfer on this chain. */
export async function getNativeSweepCost(chainId: ChainId): Promise<bigint> {
  const p = getProvider(chainId);
  const maxFee = await getEffectiveGasPrice(chainId, p);
  return 21000n * maxFee;
}

