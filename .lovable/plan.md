# Import from Ethereum Private Key

Add a second import mode to `/onboarding/import` so users can paste a raw 64-hex-char private key (with or without `0x` prefix) instead of a 12/24-word mnemonic.

## Behavior

- Toggle at the top of the import page: **Mnemonic** | **Private key**.
- Private key mode: single password-style input, validated as 64 hex chars (optionally `0x`-prefixed). Validated with `ethers.Wallet`'s constructor so bad keys are caught.
- Same password step encrypts and stores it in localStorage.
- After unlock, the wallet dashboard shows **one address** (the one derived from that key) instead of a derivation tree, and the **xpub tab is replaced** with a notice explaining that xpub is not available for single-key imports (an xpub requires an HD seed, not a single private key).

## Technical details

- Storage: extend the encrypted blob payload to `{ kind: "mnemonic" | "privkey", value: string }` so we know how to rehydrate on unlock. Migrate old blobs (plain mnemonic string) on read by treating them as `{ kind: "mnemonic", value: <string> }`.
- Store shape: add `kind: "mnemonic" | "privkey"` next to the unlocked secret in the Zustand store. Replace `mnemonic` field with `secret: { kind, value }`.
- Address derivation:
  - `kind === "mnemonic"` → existing BIP44 path, multi-address sidebar, xpub panel.
  - `kind === "privkey"` → fixed single address from `new Wallet(pk).address`; sidebar shows just that one entry; xpub tab shows "Not available for single-key imports".
- Send/balances paths are unchanged — they already take a private key and address per chain.

## Security notes shown in UI

- Warn that pasting a private key into a web page is risky; recommend mnemonic + hardware wallet for anything beyond small amounts.
- Never log the key; clear the input field after import.

## Out of scope

- Importing multiple private keys at once.
- Importing JSON keystore files (can be a follow-up).
