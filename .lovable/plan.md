## Goal

Add ERC‑20 multisend (USDC, USDT, DAI, any token by address) as a new **Multi‑Send** tab next to the existing Send tab on the wallet page, using the Disperse contract that already powers gas funding.

## Where it lives

Add a new tab **"Multi‑Send"** in the same TabsList as Balances · Receive · Send · Scan & Sweep · xpub. The new tab signs from the **currently selected address** (same as Send), not always #0 — this matches user expectation when "Multi‑Send" sits next to "Send".

Tab is disabled (with a tooltip) on Zero Chill since the Disperse contract isn't deployed there.

## UI inside the Multi‑Send tab

```
MULTI-SEND ON {chain}
─────────────────────────────────────────────
ASSET                                  REFRESH
[ USDC   12,345.67 ] ▼      ← native + chain tokens + "Custom token…"
(if Custom) Contract address: [ 0x… ]  → auto-resolves symbol/decimals

RECIPIENTS
[ textarea, monospace                    ]
[ 0xabc…, 12.5                           ]
[ 0xdef…, 7                              ]
[ 0x123…                ← uses Equal amt ]
Parsed: 3 recipients · total 24.5 USDC · ✓ all valid

EQUAL AMOUNT (optional)        [ 0.0    ]
   Applied to rows with no amount, or to every row when set.

[ Approve USDC ]   [ Review & Send → ]
  (Approve only shown for ERC-20 when allowance < total)

Note: Ledger needs Blind Signing for the Disperse call.
      Native sends use disperseEther (no approval).
```

Parsing rules for the recipients box:
- One per line. `address` or `address,amount` or `address amount` or `address\tamount`.
- Strip blank lines and `#` comments.
- Show inline per-row errors (bad address, bad number) and a summary count + total.
- "Equal amount" fills in any row that omitted an amount.

## Backend wiring

### `src/lib/wallet/disperse.ts` — extend
Add to `DISPERSE_ABI`:
- `disperseToken(address token, address[] recipients, uint256[] values)`
- ERC-20 `approve(address spender, uint256 amount)` + `allowance(address owner, address spender) view returns (uint256)` (or import the existing ERC20 ABI from `rpc.ts`).

Add helpers:
- `encodeApprove(spender, amount)` → calldata for Ledger raw-tx path.
- `encodeDisperseToken(tokenAddr, recipients, values)` → calldata.
- `buildDisperseTokenTx({chainId, from, token, recipients, values})` — mirror of `buildDisperseEtherTx` (nonce, feeData, estimateGas, +20% buffer, EIP-1559).
- `disperseTokenWithKey({chainId, privateKey, token, recipients, values})` — sign + broadcast via mnemonic / privkey.
- `getAllowance(chainId, tokenAddr, owner, spender)` — view call.

### Sign paths (mirrors existing Send tab + FundGas card)
- **Mnemonic / privkey**: derive PK for `effectiveIndex`, call `approve` then `disperseToken` via `Contract.connect(wallet)`. Re-use `sendToken`/`disperseTokenWithKey` style.
- **Ledger**: use `ledgerSendRaw` with calldata from `encodeApprove` / `encodeDisperseToken`. `approve` clear-signs; `disperseToken` requires Blind Signing — show the same warning the FundGas card uses.
- **Native asset selected**: skip approval, call existing `disperseEtherWithKey` / `encodeDisperseEther` path.

### Allowance flow
1. After parse, compute `total = sum(values)` for the chosen token.
2. Read `allowance(currentAddress, disperseAddr)`.
3. If `allowance < total` → show **Approve** button (defaults to `total`, with a small "Approve max (unlimited)" checkbox). Disable **Review & Send** until allowance ≥ total.
4. After approve tx broadcasts, poll `allowance` every ~3s for ~30s (or until ≥ total), then enable Send. Also enable immediately if user re-clicks "Check allowance".

## Files touched

- `src/lib/wallet/disperse.ts` — new ABI entries, helpers (see above).
- `src/routes/wallet.tsx` — new `<TabsTrigger value="multisend">` + `<TabsContent value="multisend">` rendering a new `MultiSendPanel` component (kept in same file alongside the existing panels for consistency).
- `src/lib/version.ts` — bump `CURRENT_VERSION` to `v1.6.0`.
- `src/routes/change-log.tsx` — add an entry: "v1.6.0 — Multi‑Send for ERC‑20 tokens (USDC, USDT, …) and native via Disperse, with allowance + approve flow."

## Out of scope
- Pure server work — none needed; everything runs through existing RPC providers.
- Zero Chill ERC‑20 (no Disperse deployment); the tab gracefully disables there.
- CSV import / address-book features — paste-only for v1.

## Verification

1. On Base, switch to address #0, open Multi‑Send → pick USDC → paste two `address,amount` rows → click **Approve USDC** → tx broadcasts and explorer link opens.
2. After approve confirms, **Review & Send** enables; click → `disperseToken` tx broadcasts and shows on explorer.
3. Switch asset to ETH (native) → Approve button hides → Review & Send calls `disperseEther` and broadcasts.
4. Switch to Zero Chill → Multi‑Send tab is disabled with explanatory tooltip.
5. Paste a malformed row → inline error shows and totals exclude that row; Send is disabled until all rows are valid.
