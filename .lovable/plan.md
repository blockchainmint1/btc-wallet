# Header rebrand + standard footer + legal pages

## 1. Header rebrand
Change the logo wordmark from `VAULT` to `EVM WALLET` on every page that renders its own header:
- `src/routes/index.tsx`
- `src/routes/ledger.tsx`
- `src/routes/wallet.tsx`
- `src/routes/onboarding.create.tsx`
- `src/routes/onboarding.import.tsx`

Keep the existing little square `bg-primary` mark and mono/tracked-widest styling — just swap the text. Page `<title>` tags already say "EVM Wallet"-ish things; no meta changes needed.

## 2. Shared footer component
New file `src/components/site-footer.tsx`. Single component reused everywhere, matches the existing mono/minimal aesthetic (border-t, muted-foreground, small mono text). Layout:

```
─────────────────────────────────────────────
Part of the honest.money ecosystem →    Privacy · Terms · API
─────────────────────────────────────────────
```

- "honest.money" is an external link (`https://honest.money`, `target="_blank"` `rel="noopener noreferrer"`).
- Privacy / Terms / API are internal `<Link>`s to the new routes below.
- Wrap each page's existing `<main>` and the footer in a `min-h-screen flex flex-col` so the footer sticks to the bottom on short pages.

Mount the footer in: `index.tsx`, `ledger.tsx`, `wallet.tsx`, `onboarding.create.tsx`, `onboarding.import.tsx`, and the new legal pages.

## 3. Legal / API pages (new routes)

Three new route files, each with proper `head()` (unique title + description), same header/footer chrome, prose styling consistent with the rest of the app (mono headings, body in normal sans).

### `src/routes/privacy.tsx` — `/privacy`
Draft content covers:
- Self-custody model: no accounts, no server-side user data.
- What's stored locally: encrypted seed in `localStorage`, derived addresses, chain selection. Never transmitted.
- What leaves the browser: RPC calls to public chain endpoints (Ethereum, BSC, Base) — those providers see your IP and the addresses you query.
- Ledger / WebHID: device communication is local USB; we don't see your seed.
- No cookies, no analytics, no tracking pixels.
- Clearing browser data without a seed backup = permanent loss.
- Contact: link to honest.money.

### `src/routes/terms.tsx` — `/terms`
Draft content covers:
- Experimental software, provided "as is", no warranty.
- User is solely responsible for seed backup, password, and on-chain transactions.
- No recovery: lost password/seed = lost funds. We cannot help.
- Not financial / legal / tax advice.
- User responsible for compliance with their local laws (sanctions, AML, tax reporting).
- We may update terms; continued use = acceptance.
- Governing entity: honest.money ecosystem.

### `src/routes/api.tsx` — `/api`
Describes that this is a client-only wallet — there is no hosted API. Sections:
- "There is no backend API." — explains the architecture (browser-only, talks directly to public RPCs).
- Public RPC endpoints used (list from `src/lib/wallet/chains.ts`).
- Disperse contract address used for batched funding (from `src/lib/wallet/disperse.ts`).
- How to self-host: clone repo, swap your own RPC URLs.
- Link to honest.money for ecosystem context.

All three drafts will be written in a neutral, plain tone — not legalese, but defensible. They are templates the user can edit; the page footer should note "Last updated: <date>".

## Out of scope
- No real legal review — these are drafts. User should run them past counsel if this becomes a serious product.
- No language/i18n switching.
- No analytics opt-in banners (because we don't run analytics).