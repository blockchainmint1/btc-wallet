## Enable clear signing on Ledger

The "blind signing" warning appears because our call to `ledgerService.resolveTransaction(unsignedHex, {}, {})` passes an **empty resolution config** as the third argument. With nothing to resolve, the device falls back to blind signing.

Ledger's resolver can fetch ERC‑20 token metadata, NFT signatures, and external plugin descriptors so the device can display human‑readable details (token symbol, amount, recipient) instead of raw calldata. This is what "clear signing" means.

### Change

In `src/lib/wallet/ledger.ts`, inside `signAndBroadcast`, replace:

```ts
resolution = await ledgerService.resolveTransaction(unsignedHex, {}, {});
```

with:

```ts
resolution = await ledgerService.resolveTransaction(
  unsignedHex,
  {}, // loadConfig — defaults are fine (uses Ledger's CAL service)
  { erc20: true, externalPlugins: true, nft: true },
);
```

That single change is what enables clear signing for the flows we have:

- **Native ETH sends** — already clear‑signed by the Ethereum app natively (no resolution needed). The warning will disappear because we're now passing a real config.
- **ERC‑20 sweeps / sends** — `erc20: true` makes the resolver attach the token's signed descriptor so the device shows e.g. `Send 12.5 USDC to 0x…` instead of `Data Present`.
- **Future NFT / DeFi support** — `nft: true` and `externalPlugins: true` are free to enable; they no‑op for non‑matching txs.

### Notes & caveats

- Clear signing only works for tokens Ledger has signed descriptors for on chains they support (mainnet, Polygon, BSC, Arbitrum, Optimism, Base, etc., for major tokens like USDC/USDT/DAI/WETH). Obscure tokens or unsupported chains will still prompt for blind signing — that's a Ledger‑side limit, not something we can fix in code.
- On chains/tokens Ledger doesn't have descriptors for, the user can still proceed by enabling Blind Signing as a fallback. We'll leave the existing Blind Signing note in `src/routes/ledger.tsx` but soften it to say it's only needed as a fallback for unsupported tokens/chains.
- No new dependencies, no API changes elsewhere.

### Files touched

- `src/lib/wallet/ledger.ts` — pass real `ResolutionConfig`.
- `src/routes/ledger.tsx` — reword the Blind Signing requirement note to reflect that it's now only a fallback.