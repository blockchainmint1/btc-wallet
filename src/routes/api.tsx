import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api")({
  head: () => ({
    meta: [
      { title: "How it works — Bitcoin & Lightning Wallet" },
      {
        name: "description",
        content:
          "Architecture of the wallet: keys stay in your browser, chain data comes from an Esplora proxy, and Lightning runs on our own LND node.",
      },
      { property: "og:title", content: "How it works — Bitcoin & Lightning Wallet" },
      { property: "og:description", content: "Keys in your browser, chain data via Esplora, Lightning via our LND node." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApiPage,
});

function ApiPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
      <h1 className="font-mono text-3xl font-bold tracking-tight md:text-5xl">How it works</h1>
      <p className="mt-3 font-mono text-xs uppercase tracking-widest text-muted-foreground">
        Architecture &amp; endpoints
      </p>

      <section className="mt-10 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <div className="rounded border border-border bg-muted/30 p-4 font-mono text-foreground">
          Your keys never leave your browser.
        </div>

        <div>
          <h2 className="mb-2 font-mono text-base font-semibold uppercase tracking-widest text-foreground">
            On-chain (self-custody)
          </h2>
          <p>
            Addresses are BIP84 native segwit, derived at{" "}
            <span className="font-mono text-foreground">m/84'/0'/0'</span>. Your recovery phrase is encrypted with
            AES-GCM using a PBKDF2 key from your password and stored only in this browser. Transactions are built
            and signed locally, then broadcast.
          </p>
        </div>

        <div>
          <h2 className="mb-2 font-mono text-base font-semibold uppercase tracking-widest text-foreground">
            Chain data
          </h2>
          <p>
            Balances, UTXOs and fee estimates come from an Esplora-compatible API through a same-origin proxy at{" "}
            <span className="font-mono text-foreground">/api/public/btc/*</span>. It defaults to mempool.space and can
            be pointed at your own Esplora or Electrs instance with the{" "}
            <span className="font-mono text-foreground">BTC_ESPLORA_URL</span> setting.
          </p>
        </div>

        <div>
          <h2 className="mb-2 font-mono text-base font-semibold uppercase tracking-widest text-foreground">
            Lightning
          </h2>
          <p>
            Lightning runs on our own LND node, reached server-side over its REST API with a macaroon that never
            touches the browser. The wallet can create invoices, watch them settle, decode and pay invoices, and read
            node and channel balances.
          </p>
        </div>

        <div>
          <h2 className="mb-2 font-mono text-base font-semibold uppercase tracking-widest text-foreground">
            Hardware wallets
          </h2>
          <p>
            Ledger devices connect over WebHID with the Bitcoin app open. The account xpub is read from the device,
            addresses can be verified on screen, and every transaction is signed on the device itself.
          </p>
        </div>

        <p>
          Part of the{" "}
          <a
            href="https://honest.money"
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-4 hover:text-foreground hover:underline"
          >
            honest.money
          </a>{" "}
          ecosystem.
        </p>
      </section>
    </main>
  );
}
