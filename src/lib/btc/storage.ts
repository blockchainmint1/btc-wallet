import type { EncryptedBlob } from "./crypto";

const KEY = "wallet.v1";

export function loadEncryptedSeed(): EncryptedBlob | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as EncryptedBlob;
  } catch {
    return null;
  }
}

export function saveEncryptedSeed(blob: EncryptedBlob) {
  localStorage.setItem(KEY, JSON.stringify(blob));
}

export function clearEncryptedSeed() {
  localStorage.removeItem(KEY);
}

export function hasWallet(): boolean {
  return loadEncryptedSeed() !== null;
}
