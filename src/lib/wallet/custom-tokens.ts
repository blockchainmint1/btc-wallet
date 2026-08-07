import { useCallback, useEffect, useState } from "react";
import { getAddress } from "ethers";
import type { ChainId, TokenInfo } from "./chains";
import { CHAINS } from "./chains";

const KEY = "wallet.customTokens.v1";
const EVENT = "wallet:custom-tokens-changed";

type Store = Partial<Record<ChainId, TokenInfo[]>>;

function readStore(): Store {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    return {};
  }
}

function writeStore(store: Store) {
  localStorage.setItem(KEY, JSON.stringify(store));
  window.dispatchEvent(new Event(EVENT));
}

export function getCustomTokens(chainId: ChainId): TokenInfo[] {
  return readStore()[chainId] ?? [];
}

export function addCustomToken(chainId: ChainId, token: TokenInfo) {
  const store = readStore();
  const list = store[chainId] ?? [];
  const addr = getAddress(token.address);
  if (list.some((t) => t.address.toLowerCase() === addr.toLowerCase())) return;
  store[chainId] = [...list, { ...token, address: addr }];
  writeStore(store);
}

export function removeCustomToken(chainId: ChainId, address: string) {
  const store = readStore();
  store[chainId] = (store[chainId] ?? []).filter(
    (t) => t.address.toLowerCase() !== address.toLowerCase(),
  );
  writeStore(store);
}

/** Built-in tokens for the chain plus any user-added custom tokens. */
export function mergeTokens(chainId: ChainId, custom: TokenInfo[]): TokenInfo[] {
  const builtin = CHAINS[chainId].tokens;
  const seen = new Set(builtin.map((t) => t.address.toLowerCase()));
  return [...builtin, ...custom.filter((t) => !seen.has(t.address.toLowerCase()))];
}

export function useCustomTokens(chainId: ChainId) {
  const [custom, setCustom] = useState<TokenInfo[]>([]);

  useEffect(() => {
    const sync = () => setCustom(getCustomTokens(chainId));
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [chainId]);

  const add = useCallback((token: TokenInfo) => addCustomToken(chainId, token), [chainId]);
  const remove = useCallback((address: string) => removeCustomToken(chainId, address), [chainId]);

  return { custom, tokens: mergeTokens(chainId, custom), add, remove };
}
