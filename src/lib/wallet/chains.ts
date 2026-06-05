export type ChainId = "ethereum" | "bsc" | "base" | "zerochill";

export type ChainInfo = {
  id: ChainId;
  name: string;
  chainId: number;
  symbol: string;
  rpc: string;
  rpcs: string[];
  explorer: string;
  tokens: TokenInfo[];
};

export type TokenInfo = {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
};

export const CHAINS: Record<ChainId, ChainInfo> = {
  ethereum: {
    id: "ethereum",
    name: "Ethereum",
    chainId: 1,
    symbol: "ETH",
    rpc: "https://ethereum-rpc.publicnode.com",
    rpcs: [
      "https://ethereum-rpc.publicnode.com",
      "https://eth.llamarpc.com",
      "https://cloudflare-eth.com",
      "https://rpc.ankr.com/eth",
    ],
    explorer: "https://etherscan.io",
    tokens: [
      { symbol: "USDC", name: "USD Coin", address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      { symbol: "USDT", name: "Tether", address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
      { symbol: "DAI", name: "Dai", address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", decimals: 18 },
      { symbol: "WETH", name: "Wrapped Ether", address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18 },
    ],
  },
  bsc: {
    id: "bsc",
    name: "BNB Smart Chain",
    chainId: 56,
    symbol: "BNB",
    rpc: "https://bsc-rpc.publicnode.com",
    rpcs: [
      "https://bsc-rpc.publicnode.com",
      "https://binance.llamarpc.com",
      "https://bsc-dataseed.binance.org",
      "https://rpc.ankr.com/bsc",
    ],
    explorer: "https://bscscan.com",
    tokens: [
      { symbol: "USDC", name: "USD Coin", address: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", decimals: 18 },
      { symbol: "USDT", name: "Tether", address: "0x55d398326f99059fF775485246999027B3197955", decimals: 18 },
      { symbol: "BUSD", name: "Binance USD", address: "0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56", decimals: 18 },
      { symbol: "WBNB", name: "Wrapped BNB", address: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", decimals: 18 },
    ],
  },
  base: {
    id: "base",
    name: "Base",
    chainId: 8453,
    symbol: "ETH",
    rpc: "https://base-rpc.publicnode.com",
    rpcs: [
      "https://base-rpc.publicnode.com",
      "https://base.llamarpc.com",
      "https://mainnet.base.org",
      "https://rpc.ankr.com/base",
    ],
    explorer: "https://basescan.org",
    tokens: [
      { symbol: "USDC", name: "USD Coin", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
      { symbol: "DAI", name: "Dai", address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", decimals: 18 },
      { symbol: "WETH", name: "Wrapped Ether", address: "0x4200000000000000000000000000000000000006", decimals: 18 },
    ],
  },
  base: {
    id: "base",
    name: "Base",
    chainId: 8453,
    symbol: "ETH",
    rpc: "https://base-rpc.publicnode.com",
    rpcs: [
      "https://base-rpc.publicnode.com",
      "https://base.llamarpc.com",
      "https://mainnet.base.org",
      "https://rpc.ankr.com/base",
    ],
    explorer: "https://basescan.org",
    tokens: [
      { symbol: "USDC", name: "USD Coin", address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
      { symbol: "DAI", name: "Dai", address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", decimals: 18 },
      { symbol: "WETH", name: "Wrapped Ether", address: "0x4200000000000000000000000000000000000006", decimals: 18 },
    ],
  },
  zerochill: {
    id: "zerochill",
    name: "Zero Chill",
    chainId: 90031273,
    symbol: "ZCU",
    rpc: "https://rpc.zerochill.com",
    rpcs: ["https://rpc.zerochill.com"],
    explorer: "https://scan.zerochill.com",
    tokens: [],
  },
};

export const CHAIN_LIST: ChainInfo[] = [CHAINS.ethereum, CHAINS.bsc, CHAINS.base, CHAINS.zerochill];
