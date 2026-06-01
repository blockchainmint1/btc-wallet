# /balances — bulk EVM address scanner

Scan ~16,418 bundled addresses across Ethereum, BSC, and Base for native balance + the 4 stablecoins already defined per chain in `src/lib/wallet/chains.ts` (USDC/USDT/DAI/WETH on ETH and Base; USDC/USDT/BUSD on BSC — DAI swapped in where present). Show a live, sortable table that highlights non-zero balances, with CSV export.

## Approach

Brute-forcing 16k × 3 chains × 5 calls = ~246k RPC reads is fine if we batch with **Multicall3** (deployed at `0xcA11bde05977b3631167028862bE2a173976CA11` on all three chains). Each multicall request bundles ~500 sub-calls, so the whole job is ~500 multicall RPC requests total — minutes, not hours.

Cloudflare Worker requests have a wall-clock budget, so the server can't process all 16k in one call. The client orchestrates: it asks the server function for chunk `(chainId, offset, size)`, server returns balances for that chunk, client merges into the table and immediately requests the next chunk. Naturally streams progress and survives any single chunk failure (retry that chunk).

## Files

**New**
- `src/data/eth-addresses.json` — bundled list, generated from the upload (one-time at plan-implementation time). JSON array of checksum strings, ~600 KB.
- `src/lib/wallet/scan.ts` — pure helpers: `STABLES_BY_CHAIN`, `MULTICALL3_ADDRESS`, `encodeBalanceCalls()`, `decodeBalanceResults()`. Uses ethers `Interface` + `Contract` against the existing `getProvider()` in `src/lib/wallet/rpc.ts`.
- `src/lib/wallet/scan.functions.ts` — `scanBatch` server function. Input: `{ chainId, addresses: string[] }` (Zod, max 250 addresses). Calls Multicall3 `tryAggregate(false, calls)` once for native (`getEthBalance(address)`) + once per stablecoin (`balanceOf(address)`) batched into a single multicall. Returns `Array<{ address, native: string, tokens: Record<symbol, string> }>` with values as raw bigint strings (serialisable).
- `src/routes/balances.tsx` — UI route. Loads the bundled address list, kicks off three parallel orchestrators (one per chain), batches of 200 addresses, max 2 in-flight per chain. Renders a virtualised table (simple windowing — react-window not required at 16k rows; render only rows with any non-zero balance + a "show all" toggle). Sticky header, sort by total USD-ish (treat each stablecoin as $1, ignore native USD pricing — out of scope). "Download CSV" button.

**Edited**
- `src/components/site-footer.tsx` — add `/balances` link.
- (No DB, no secrets, no new deps. ethers + Multicall3 ABI fragment inline.)

## Server function shape

```ts
// scan.functions.ts
export const scanBatch = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    chainId: z.enum(["ethereum","bsc","base"]),
    addresses: z.array(z.string().regex(/^0x[a-fA-F0-9]{40}$/)).min(1).max(250),
  }).parse)
  .handler(async ({ data }) => {
    const provider = getProvider(data.chainId);
    const multicall = new Contract(MULTICALL3, MULTICALL3_ABI, provider);
    const stables = STABLES_BY_CHAIN[data.chainId]; // 3–4 tokens
    // Build calls: for each addr -> 1 native + N stable balanceOf
    const calls = buildCalls(data.addresses, stables);
    const [, returnData] = await multicall.tryAggregate.staticCall(false, calls);
    return decode(data.addresses, stables, returnData); // returns rows
  });
```

Native balances use Multicall3's built-in `getEthBalance(address)` so they live in the same batch as the ERC20 `balanceOf` calls.

## Client orchestration

```text
for each chain in [ethereum, bsc, base]:
  queue = chunk(addresses, 200)
  workers = 2  // 2 in-flight scanBatch calls per chain
  on each result: setState(merge rows), on error: requeue with backoff
```

Progress bar per chain: `done / total`. Estimated time at 200 addr/batch × ~1s/batch × ceil(16418/200) ÷ 2 workers ≈ **~70 s per chain**, three chains in parallel ≈ **~1–2 minutes total** depending on public RPC latency.

## UI

- Header: "Bulk balance scanner — 16,418 addresses × 3 chains".
- Three progress bars (ETH, BSC, Base) with live counts.
- Table columns: Address (truncated, copy + explorer link picks chain with the largest balance), ETH-chain total, BSC total, Base total, Grand total stables, Native ETH, Native BNB, Native ETH (Base).
- Default filter: hide rows where every balance is 0 (most will be). Toggle to show all.
- Sort by Grand total stables desc by default.
- "Export CSV" — downloads the full result set.
- Uses existing design tokens; no new colors.

## Out of scope (call out)
- No USD pricing for native ETH/BNB — only stablecoins are summed as dollars.
- No full token discovery (Alchemy/Covalent path); only the 3–4 stables per chain defined in `CHAINS`.
- No persistence — results live in memory; refresh restarts the scan.
- No rate-limit handling beyond simple per-batch retry (3 attempts, exponential backoff). Public RPCs may occasionally 429; the retry covers it.

## Risks
- Public RPCs may throttle a 200-call multicall. The existing `FallbackProvider` already rotates across 4 endpoints per chain, which mitigates this. If a chain consistently fails, batch size auto-halves on retry.
- ~600 KB JSON in the bundle adds to initial JS for the /balances route only (code-split by TanStack Router file routing — won't affect other pages).
