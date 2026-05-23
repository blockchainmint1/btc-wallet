## Bulk gas funding via Disperse

Add a "Fund gas" section to the Scan & Sweep panel. Address #0 pays for everything in a single on‑chain transaction using the well‑known **Disperse** contract (`0xD152f549545093347A162Dce210e7293f1452150`), which is deployed at the same address on Ethereum, Polygon, BSC, Arbitrum, Optimism, Base, Avalanche, Fantom, Gnosis, and a few more. One tx, many recipients, one Ledger approval.

### New file: `src/lib/wallet/disperse.ts`

- Per‑chain address map. The canonical address is the same on every major chain we already support — include them explicitly so we can detect "unsupported chain" and fail loud rather than burning ETH to a non‑contract address.
- ABI: `disperseEther(address[] recipients, uint256[] values) payable`.
- Helpers:
  - `getDisperseAddress(chainId): string | null`
  - `buildDisperseEtherTx({ chainId, from, recipients, values }): Promise<Transaction>` — builds an EIP‑1559 tx (nonce, fee data, `estimateGas` against the contract, `value = sum(values)`).
  - Convenience `disperseEtherWithKey({ chainId, privateKey, recipients, values })` for mnemonic flow.

### Updates to `src/lib/wallet/rpc.ts`

- Export a small `getNativeSweepCost(chainId)` that returns the per‑address `21000 × maxFeePerGas` cost as a `bigint` (so the UI can compute top‑ups without re‑deriving the formula). Reuses the same fee‑data fetch we already do.

### Updates to `src/lib/wallet/ledger.ts`

- Add `ledgerSendRaw({ eth, index, chainId, to, value, data })` that mirrors the existing `ledgerSendToken` plumbing — builds the tx via the shared `buildTx`, signs through `signAndBroadcast` (which already passes the clear‑sign `ResolutionConfig`). This is what the disperse flow calls from a Ledger source.

  Note: Ledger doesn't have a clear‑sign plugin for Disperse, so this tx will still show "Data Present" and require Blind Signing enabled — same as any unknown contract call. We surface a one‑line warning in the UI when source is Ledger.

### Updates to `src/routes/wallet.tsx` (ScanPanel)

Add a new "Fund gas (from #0)" card above or beside the existing per‑asset sweep table. Two buttons:

1. **Smart top‑up** *(enabled after a Scan has run)*
   - For each scanned address that has any token balance but native `< sweepGasCost`, compute `topUp = ceil((sweepGasCost − native) × 1.2)` (20% buffer for fee drift).
   - Skip any address that already has enough native.
   - Show a preview table: index, address, current native, top‑up amount, total.
   - Confirm → one `disperseEther` tx from #0.

2. **Fund all 100 equally**
   - Numeric input for per‑address amount (default suggestion: `sweepGasCost × 1.5` formatted in ETH).
   - Recipients = derived indices 0–99 (or whatever range was scanned). Optionally a "skip #0" toggle since #0 is the source — default on.
   - Confirm → one `disperseEther` tx from #0.

UI specifics:
- Source label always reads "From #0" with the address shown.
- If `getDisperseAddress(chainId)` returns null, both buttons are disabled with a tooltip: "Disperse contract not deployed on this chain". (We can add a per‑address fallback later if you want — out of scope here.)
- Reuse the existing toast/error patterns from the sweep flow.
- After broadcast, show the tx hash with a link to the chain's explorer (already used elsewhere).

### Files touched

- **new** `src/lib/wallet/disperse.ts`
- `src/lib/wallet/rpc.ts` — export `getNativeSweepCost`
- `src/lib/wallet/ledger.ts` — add `ledgerSendRaw`
- `src/routes/wallet.tsx` — new "Fund gas" card in `ScanPanel`

### Caveats called out in the UI

- Ledger source: this tx is not in Ledger's clear‑sign registry, so Blind Signing must be enabled for this one approval (the per‑asset sweeps that follow will still clear‑sign normally).
- Smart top‑up assumes you'll sweep on the same chain you just scanned — gas price can drift between funding and sweeping; the 20% buffer covers normal drift, not gas spikes.