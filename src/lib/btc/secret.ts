import type { Secret } from "./store";

export function serializeSecret(s: Secret): string {
  return JSON.stringify(s);
}

export function deserializeSecret(plaintext: string): Secret {
  const trimmed = plaintext.trim();
  if (!trimmed.startsWith("{")) return { kind: "mnemonic", value: trimmed };
  const parsed = JSON.parse(trimmed) as Secret;
  if (parsed && (parsed.kind === "mnemonic" || parsed.kind === "ledger") && typeof parsed.value === "string") {
    return parsed;
  }
  throw new Error("Unknown wallet payload");
}
