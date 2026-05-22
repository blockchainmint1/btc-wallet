import { create } from "zustand";
import type { ChainId } from "./chains";

export type Secret =
  | { kind: "mnemonic"; value: string }
  | { kind: "privkey"; value: string }
  | { kind: "ledger"; value: string }; // value = account xpub

type WalletState = {
  secret: Secret | null;
  selectedChain: ChainId;
  selectedIndex: number;
  unlock: (secret: Secret) => void;
  lock: () => void;
  setChain: (c: ChainId) => void;
  setIndex: (i: number) => void;
};

export const useWalletStore = create<WalletState>((set) => ({
  secret: null,
  selectedChain: "ethereum",
  selectedIndex: 0,
  unlock: (secret) => set({ secret }),
  lock: () => set({ secret: null, selectedIndex: 0 }),
  setChain: (selectedChain) => set({ selectedChain }),
  setIndex: (selectedIndex) => set({ selectedIndex }),
}));
