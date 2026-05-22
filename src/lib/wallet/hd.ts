// HD wallet helpers: mnemonic, xpub, address derivation for EVM (BIP44 coin 60).
import { HDKey } from "@scure/bip32";
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { computeAddress, getAddress } from "ethers";

export const ETH_ACCOUNT_PATH = "m/44'/60'/0'";

export function newMnemonic(strength: 128 | 256 = 128): string {
  return generateMnemonic(wordlist, strength);
}

export function isValidMnemonic(m: string): boolean {
  return validateMnemonic(m.trim().toLowerCase().replace(/\s+/g, " "), wordlist);
}

export function mnemonicToSeed(m: string): Uint8Array {
  return mnemonicToSeedSync(m.trim().toLowerCase().replace(/\s+/g, " "));
}

export function rootFromMnemonic(m: string): HDKey {
  return HDKey.fromMasterSeed(mnemonicToSeed(m));
}

export function accountNode(m: string): HDKey {
  return rootFromMnemonic(m).derive(ETH_ACCOUNT_PATH);
}

/** BIP32 extended public key at m/44'/60'/0' */
export function xpubFromMnemonic(m: string): string {
  return accountNode(m).publicExtendedKey;
}

function toHex(bytes: Uint8Array): string {
  let s = "0x";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}

/** Derive nth receiving address: m/44'/60'/0'/0/n */
export function deriveAddress(m: string, index: number): { address: string; path: string } {
  const node = accountNode(m).deriveChild(0).deriveChild(index);
  if (!node.publicKey) throw new Error("no pubkey");
  const addr = computeAddress(toHex(node.publicKey));
  return { address: getAddress(addr), path: `${ETH_ACCOUNT_PATH}/0/${index}` };
}

/** Derive private key for nth address (kept in memory only). */
export function derivePrivateKey(m: string, index: number): string {
  const node = accountNode(m).deriveChild(0).deriveChild(index);
  if (!node.privateKey) throw new Error("no privkey");
  return toHex(node.privateKey);
}

export function deriveAddresses(m: string, count: number, offset = 0) {
  const out: { address: string; path: string; index: number }[] = [];
  for (let i = 0; i < count; i++) {
    const d = deriveAddress(m, offset + i);
    out.push({ ...d, index: offset + i });
  }
  return out;
}
