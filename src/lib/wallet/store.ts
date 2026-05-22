import { create } from "zustand";
import type { ChainId } from "./chains";

type WalletState = {
  mnemonic: string | null;
  selectedChain: ChainId;
  selectedIndex: number;
  unlock: (mnemonic: string) => void;
  lock: () => void;
  setChain: (c: ChainId) => void;
  setIndex: (i: number) => void;
};

export const useWalletStore = create<WalletState>((set) => ({
  mnemonic: null,
  selectedChain: "ethereum",
  selectedIndex: 0,
  unlock: (mnemonic) => set({ mnemonic }),
  lock: () => set({ mnemonic: null, selectedIndex: 0 }),
  setChain: (selectedChain) => set({ selectedChain }),
  setIndex: (selectedIndex) => set({ selectedIndex }),
}));
