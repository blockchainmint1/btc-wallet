import { create } from "zustand";

export type Secret =
  | { kind: "mnemonic"; value: string }
  | { kind: "ledger"; value: string }; // value = account xpub

type WalletState = {
  secret: Secret | null;
  selectedIndex: number;
  hideBalances: boolean;
  unlock: (secret: Secret) => void;
  lock: () => void;
  setIndex: (i: number) => void;
  setHideBalances: (v: boolean) => void;
};

export const useWalletStore = create<WalletState>((set) => ({
  secret: null,
  selectedIndex: 0,
  hideBalances: true,
  unlock: (secret) => set({ secret }),
  lock: () => set({ secret: null, selectedIndex: 0 }),
  setIndex: (selectedIndex) => set({ selectedIndex }),
  setHideBalances: (hideBalances) => set({ hideBalances }),
}));
