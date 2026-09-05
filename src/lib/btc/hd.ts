// HD wallet helpers for Bitcoin: BIP39 mnemonic, BIP84 native segwit (bc1q...).
import { HDKey } from "@scure/bip32";
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import * as btc from "@scure/btc-signer";

export const NETWORK = btc.NETWORK;
export const BTC_ACCOUNT_PATH = "m/84'/0'/0'";

export function accountPath(account = 0): string {
  return `m/84'/0'/${account}'`;
}

export function newMnemonic(strength: 128 | 256 = 128): string {
  return generateMnemonic(wordlist, strength);
}

export function normalizeMnemonic(m: string): string {
  return m.trim().toLowerCase().replace(/\s+/g, " ");
}

export function isValidMnemonic(m: string): boolean {
  return validateMnemonic(normalizeMnemonic(m), wordlist);
}

export function rootFromMnemonic(m: string): HDKey {
  return HDKey.fromMasterSeed(mnemonicToSeedSync(normalizeMnemonic(m)));
}

export function accountNode(m: string, account = 0): HDKey {
  return rootFromMnemonic(m).derive(accountPath(account));
}

/** BIP32 extended public key at m/84'/0'/account' */
export function xpubFromMnemonic(m: string, account = 0): string {
  return accountNode(m, account).publicExtendedKey;
}

export function addressFromPubkey(pubkey: Uint8Array): string {
  const p = btc.p2wpkh(pubkey, NETWORK);
  if (!p.address) throw new Error("Could not derive address");
  return p.address;
}

export type DerivedAddress = {
  address: string;
  path: string;
  index: number;
  change: 0 | 1;
};

export function deriveFromXpub(xpub: string, index: number, change: 0 | 1 = 0, account = 0): DerivedAddress {
  const node = HDKey.fromExtendedKey(xpub).deriveChild(change).deriveChild(index);
  if (!node.publicKey) throw new Error("No public key");
  return {
    address: addressFromPubkey(node.publicKey),
    path: `${accountPath(account)}/${change}/${index}`,
    index,
    change,
  };
}

export function deriveAddress(m: string, index: number, change: 0 | 1 = 0, account = 0): DerivedAddress {
  const node = accountNode(m, account).deriveChild(change).deriveChild(index);
  if (!node.publicKey) throw new Error("No public key");
  return {
    address: addressFromPubkey(node.publicKey),
    path: `${accountPath(account)}/${change}/${index}`,
    index,
    change,
  };
}

export function derivePrivateKey(m: string, index: number, change: 0 | 1 = 0, account = 0): Uint8Array {
  const node = accountNode(m, account).deriveChild(change).deriveChild(index);
  if (!node.privateKey) throw new Error("No private key");
  return node.privateKey;
}

export function deriveAddresses(
  source: { mnemonic?: string; xpub?: string },
  count: number,
  offset = 0,
  change: 0 | 1 = 0,
  account = 0,
): DerivedAddress[] {
  const out: DerivedAddress[] = [];
  for (let i = 0; i < count; i++) {
    const idx = offset + i;
    out.push(
      source.mnemonic
        ? deriveAddress(source.mnemonic, idx, change, account)
        : deriveFromXpub(source.xpub!, idx, change, account),
    );
  }
  return out;
}

export function isValidBtcAddress(addr: string): boolean {
  try {
    btc.Address(NETWORK).decode(addr.trim());
    return true;
  } catch {
    return false;
  }
}

export function addressToScript(addr: string): Uint8Array {
  return btc.OutScript.encode(btc.Address(NETWORK).decode(addr.trim()));
}
