// Serialize/deserialize the unlocked secret as JSON inside the encrypted blob.
import type { Secret } from "./store";

export function serializeSecret(s: Secret): string {
  return JSON.stringify(s);
}

export function deserializeSecret(plaintext: string): Secret {
  const trimmed = plaintext.trim();
  // Legacy: a bare mnemonic string (pre-private-key support).
  if (!trimmed.startsWith("{")) {
    return { kind: "mnemonic", value: trimmed };
  }
  const parsed = JSON.parse(trimmed);
  if (parsed && (parsed.kind === "mnemonic" || parsed.kind === "privkey") && typeof parsed.value === "string") {
    return parsed;
  }
  throw new Error("Unknown wallet payload");
}

export function normalizePrivateKey(input: string): string {
  const hex = input.trim().replace(/^0x/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error("Private key must be 64 hex characters");
  return "0x" + hex;
}
