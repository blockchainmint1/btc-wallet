import type { ChainId, TokenInfo } from "./chains";
import { CHAINS } from "./chains";

export const MULTICALL3_ADDRESS = "0xcA11bde05977b3631167028862bE2a173976CA11";

export const MULTICALL3_ABI = [
  "function tryAggregate(bool requireSuccess, tuple(address target, bytes callData)[] calls) view returns (tuple(bool success, bytes returnData)[])",
  "function getEthBalance(address addr) view returns (uint256)",
];

// Stablecoin subset per chain (drawn from CHAINS[].tokens).
export const STABLE_SYMBOLS: Record<ChainId, string[]> = {
  ethereum: ["USDC", "USDT", "DAI", "PYUSD"],
  bsc: ["USDC", "USDT", "BUSD"],
  base: ["USDC", "DAI"],
  polygon: ["USDC", "USDC.e", "USDT", "DAI"],
  zerochill: [],
};

export function getStables(chainId: ChainId): TokenInfo[] {
  const wanted = new Set(STABLE_SYMBOLS[chainId]);
  return CHAINS[chainId].tokens.filter((t) => wanted.has(t.symbol));
}

export type ScanRow = {
  address: string;
  native: string; // raw wei as decimal string
  tokens: Record<string, string>; // symbol -> raw units as decimal string
};
