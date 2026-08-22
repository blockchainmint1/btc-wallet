import type { FallbackProvider, JsonRpcProvider } from "ethers";
import type { ChainId } from "./chains";

/**
 * Chains that don't reliably support EIP-1559. We send legacy (type 0) txs
 * with an explicit gasPrice. BSC's "private transaction service" rejects
 * type-2 txs with maxFeePerGas=0 ("require GasPrice=50000000, Provide=0").
 */
export const LEGACY_CHAINS: ReadonlySet<ChainId> = new Set<ChainId>(["bsc"]);

/** Minimum gasPrice floor (wei) per chain for legacy txs. */
const LEGACY_FLOOR_WEI: Partial<Record<ChainId, bigint>> = {
  // 1 gwei — well above BSC's 0.05 gwei private-tx-service minimum.
  bsc: 1_000_000_000n,
};

/**
 * Minimum priority fee (wei) per chain for EIP-1559 txs.
 * Alchemy/eth_maxPriorityFeePerGas frequently returns 0, which produces
 * txs no builder will ever include. Always tip something.
 */
const MIN_PRIORITY_WEI: Partial<Record<ChainId, bigint>> = {
  ethereum: 1_000_000_000n, // 1 gwei
  polygon: 30_000_000_000n, // 30 gwei
  base: 10_000_000n, // 0.01 gwei
};

/** Fallback tip for any EIP-1559 chain without an explicit floor. */
const DEFAULT_MIN_PRIORITY_WEI = 100_000_000n; // 0.1 gwei


export type FeeFields =
  | { type: 2; maxFeePerGas?: bigint; maxPriorityFeePerGas?: bigint }
  | { type: 0; gasPrice: bigint };

/** Build the fee fields appropriate for a given chain. */
export async function getFeeFields(
  chainId: ChainId,
  provider: JsonRpcProvider | FallbackProvider,
): Promise<FeeFields> {
  const fee = await provider.getFeeData();
  if (LEGACY_CHAINS.has(chainId)) {
    const floor = LEGACY_FLOOR_WEI[chainId] ?? 0n;
    const gp = fee.gasPrice ?? fee.maxFeePerGas ?? 0n;
    const gasPrice = gp > floor ? gp : floor;
    return { type: 0, gasPrice };
  }
  // A zero (or missing) tip means the tx sits in the mempool forever.
  const minTip = MIN_PRIORITY_WEI[chainId] ?? DEFAULT_MIN_PRIORITY_WEI;
  const tip = fee.maxPriorityFeePerGas ?? 0n;
  const maxPriorityFeePerGas = tip > minTip ? tip : minTip;

  // Derive the cap from the live base fee so it survives a few busy blocks,
  // instead of trusting getFeeData's cap (which can come back near zero).
  let baseFeePerGas = 0n;
  try {
    const block = await provider.getBlock("latest");
    baseFeePerGas = block?.baseFeePerGas ?? 0n;
  } catch {
    baseFeePerGas = 0n;
  }
  const derivedMax = baseFeePerGas * 2n + maxPriorityFeePerGas;
  const reportedMax = fee.maxFeePerGas ?? 0n;
  let maxFeePerGas = derivedMax > reportedMax ? derivedMax : reportedMax;
  // Cap must always exceed the tip, otherwise the node rejects the tx.
  if (maxFeePerGas < maxPriorityFeePerGas * 2n) maxFeePerGas = maxPriorityFeePerGas * 2n;
  return {
    type: 2,
    maxFeePerGas: maxFeePerGas || undefined,
    maxPriorityFeePerGas: maxPriorityFeePerGas || undefined,
  };
}


/** Effective per-gas wei used for sweep/cost estimates. */
export async function getEffectiveGasPrice(
  chainId: ChainId,
  provider: JsonRpcProvider | FallbackProvider,
): Promise<bigint> {
  const f = await getFeeFields(chainId, provider);
  if (f.type === 0) return f.gasPrice;
  return f.maxFeePerGas ?? 0n;
}
