# Fix Zero Chill "no runners" error

## Root cause

The `https://rpc.zerochill.com` endpoint works fine server-to-server (verified via curl — returns the correct ~3,754 ZCU balance for the test address), but it does **not return any CORS headers**. Browsers therefore block the response, ethers' `JsonRpcProvider` fails, and since Zero Chill only has one RPC in `rpcs[]`, the `FallbackProvider` has zero healthy runners — producing the "no runners" error.

The earlier "SSL fixed" cleanup removed the proxy too eagerly. SSL is fine; CORS is the blocker.

## Changes

1. **Re-create `src/routes/api/public/zerochill-rpc.ts`** — a thin POST/OPTIONS handler that forwards the JSON-RPC body to `https://rpc.zerochill.com` and returns the response with permissive CORS headers. Same-origin from the app, so it just works in the browser.

2. **`src/lib/wallet/chains.ts`** — point Zero Chill's `rpc` and `rpcs` at `/api/public/zerochill-rpc` instead of the upstream URL. Keep `explorer` as the real `scan.zerochill.com`.

3. **`src/lib/version.ts`** — bump `CURRENT_VERSION` from `v1.4.9` to `v1.5.0`.

## Verification

- After the proxy is in place, opening the wallet on the Zero Chill network for `0xe3Aa1b921b0865E4092EB2CE2672Fcac3990Bdfe` should show the ~3,754 ZCU balance instead of "no runners".
- The Etherscan-style explorer link continues to point at `https://scan.zerochill.com`.
