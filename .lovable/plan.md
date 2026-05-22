# Multi-Chain EVM Web Wallet

A browser-only HD wallet for Ethereum, BSC, and Base. Generate or import a BIP39 seed, reveal the account xpub, derive addresses, view ETH + ERC-20 token balances, and send transactions. Seed is encrypted with a password and stored in the browser only — no backend, no server ever sees keys.

## Security up front

This is a self-custody wallet. A few things you should know before we build:
- Keys live only in your browser. If you clear storage or forget the password, funds are gone.
- A web wallet is inherently less safe than a hardware wallet. Treat this as a learning / small-balance tool, not a vault.
- We will warn the user prominently in the UI and never log keys, mnemonic, or xpriv.

## Scope

1. **Onboarding**
   - Generate new 12-word BIP39 mnemonic, or import existing 12/24-word mnemonic.
   - Force user to confirm a few random seed words before continuing (new wallets only).
   - Ask for a password; encrypt the seed and store ciphertext in `localStorage`.

2. **Unlock**
   - On return visits, prompt for password to decrypt the seed in memory.
   - Auto-lock after inactivity; lock button in header.

3. **Account view**
   - Show derivation path `m/44'/60'/0'` (account) and the corresponding **xpub** (BIP32 extended public key) with copy + QR.
   - Show first N receiving addresses from `m/44'/60'/0'/0/0..n` with a "Show more" button.
   - Network switcher: Ethereum, BSC, Base. Same address across all three (EVM).

4. **Balances & tokens**
   - Native balance per selected network via public RPC.
   - ERC-20 token balances: curated default token list per chain (USDC, USDT, DAI, WETH, plus chain-native wrapped tokens), and an "Add custom token" form (paste contract address → fetch symbol/decimals/balance).

5. **Send**
   - Send native coin (ETH / BNB / ETH-on-Base).
   - Send ERC-20 token.
   - Show estimated gas, total, and a final confirmation modal.
   - Sign locally with ethers.js, broadcast via RPC, link to block explorer.

6. **Receive**
   - QR code + copy button for the currently selected address.

## Technical details

- **Stack**: TanStack Start (existing), React 19, Tailwind v4, shadcn/ui.
- **Crypto libs**:
  - `@scure/bip39` — mnemonic generation/validation.
  - `@scure/bip32` — HD derivation + xpub export.
  - `ethers` v6 — address derivation, RPC, signing, ERC-20 contract calls.
  - `qrcode` — QR rendering.
- **Encryption**: WebCrypto `AES-GCM` with key from `PBKDF2(password, salt, 250k iters, SHA-256)`. Store `{ciphertext, iv, salt}` in `localStorage` under `wallet.v1`.
- **No backend / no Lovable Cloud**: this is fully client-side. Server functions are not used.
- **RPC endpoints** (public, no keys):
  - Ethereum: `https://eth.llamarpc.com`
  - BSC: `https://bsc-dataseed.binance.org`
  - Base: `https://mainnet.base.org`
  - User can override each in a Settings panel.
- **Routes** (TanStack file-based):
  - `/` — landing: Create / Import / Unlock cards.
  - `/onboarding/create` — generate + confirm seed + set password.
  - `/onboarding/import` — paste seed + set password.
  - `/wallet` — main dashboard (xpub, addresses, balances, tokens, send, receive). Tabs for sections.
- **State**: small Zustand store for unlocked seed + selected network + selected address. Cleared on lock / route to `/`.
- **No persistence of derived data**: addresses are recomputed from the in-memory seed each session; only the encrypted seed blob is stored.

## Design direction

Dark, technical, "developer wallet" feel — mono accents, sharp corners, restrained motion. Strong red warnings around seed reveal and send confirmation. Not a flashy consumer wallet skin.

## Out of scope (for this build)

- NFTs, swaps, dApp connect (WalletConnect), hardware wallet support, transaction history beyond the last broadcast, fiat on-ramp.
- These are reasonable follow-ups once the core works.
