<div align="center">

# ₿ BTC Wallet

### Self-custody Bitcoin. Lightning powered by your own node.

A private, browser-based wallet for native SegWit Bitcoin, hardware-backed signing,
and Lightning payments through your own LND node.

<p>
  <a href="https://btc.honest.money">
    <img alt="Live app" src="https://img.shields.io/badge/Live_app-btc.honest.money-16a34a?style=for-the-badge" />
  </a>
  <img alt="Version 2.0.0" src="https://img.shields.io/badge/Version-2.0.0-18181b?style=for-the-badge" />
</p>

<p>
  <img alt="Bitcoin native SegWit" src="https://img.shields.io/badge/Bitcoin-Native_SegWit-f7931a?style=flat-square&logo=bitcoin&logoColor=white" />
  <img alt="Lightning LND" src="https://img.shields.io/badge/Lightning-LND-7c3aed?style=flat-square&logo=lightning&logoColor=white" />
  <img alt="Self custody" src="https://img.shields.io/badge/Keys-Self--custody-16a34a?style=flat-square" />
  <img alt="Ledger supported" src="https://img.shields.io/badge/Ledger-Supported-0f172a?style=flat-square" />
</p>

[**Open the wallet**](https://btc.honest.money) ·
[How it works](https://btc.honest.money/api) ·
[Changelog](https://btc.honest.money/change-log)

</div>

---

## A wallet that keeps the keys with you

BTC Wallet creates and encrypts your recovery phrase directly in your browser. Your
on-chain transactions are constructed and signed on your device; the server provides
chain data and broadcast access, not custody of your Bitcoin.

Lightning is connected to your own LND infrastructure, giving the wallet invoice,
payment, channel-balance, and activity features without exposing your macaroon to
the browser.

## Features

|                            |                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **₿ Native SegWit**        | BIP39 recovery phrases and BIP84 addresses derived at `m/84'/0'/account'`.                                 |
| **↗ Send & receive**       | Address QR codes, UTXO selection, configurable fee rates, and send-everything support.                     |
| **⚡ Lightning**           | Create and track invoices, decode and pay invoices, and review recent node activity.                       |
| **Ledger**                 | Read the account xpub, verify addresses on the device, and sign transactions over WebHID or Web Bluetooth. |
| **▣ Address management**   | Inspect derived receiving and change addresses, balances, and transaction history.                         |
| **$ BTC pricing**          | Live BTC/USD value and 24-hour change when CoinMarketCap is configured.                                    |
| **⛓ Resilient chain data** | Esplora-compatible access with an optional authenticated NowNodes Blockbook fallback.                      |
| **● Privacy controls**     | Balances start hidden and can be revealed only when you choose.                                            |

## Quick start

### Requirements

- [Bun](https://bun.sh/) for installing dependencies and running the project
- A Bitcoin Esplora API, or use the default mempool.space endpoint
- An LND node with REST access for Lightning features

### Run locally

```bash
git clone <your-repository-url>
cd <your-project-folder>
bun install
bun run dev
```

Open the local URL printed by Vite. To create a production build:

```bash
bun run build
bun run preview
```

## Configuration

Keep credentials in **Lovable → Project Settings → Secrets**, or in your local
environment during development. Never commit real keys or macaroons to Git.

| Variable               | Required      | Purpose                                                                                       |
| ---------------------- | ------------- | --------------------------------------------------------------------------------------------- |
| `BTC_ESPLORA_URL`      | No            | Esplora-compatible API root. Defaults to `https://mempool.space/api`.                         |
| `NOWNODES_API_KEY`     | No            | Enables the authenticated NowNodes Blockbook fallback after rate limits or upstream failures. |
| `NOWNODES_BTCBOOK_URL` | No            | NowNodes Blockbook root. Defaults to `https://btcbook.nownodes.io`.                           |
| `CMC_API_KEY`          | No            | Enables BTC/USD pricing and 24-hour price changes.                                            |
| `LND_REST_URL`         | For Lightning | Public HTTPS address of your LND REST API, without a trailing slash.                          |
| `LND_MACAROON`         | For Lightning | Hex or base64 macaroon used only by server-side Lightning functions.                          |

Example local environment, with placeholders only:

```bash
BTC_ESPLORA_URL="https://mempool.space/api"
NOWNODES_API_KEY="your-nownodes-key"
CMC_API_KEY="your-coinmarketcap-key"
LND_REST_URL="https://your-node.example.com"
LND_MACAROON="your-hex-or-base64-macaroon"
```

### Use a least-privilege Lightning macaroon

The wallet needs node information, invoice access, payment history, and Lightning
payments. It does **not** need permission to spend the node's on-chain funds.

Run this on the LND server to create a restricted macaroon:

```bash
lncli bake-macaroon \
  --save_to=/tmp/wallet-api.macaroon \
  --permission info:read \
  --permission invoices:read \
  --permission invoices:write \
  --permission offchain:read \
  --permission offchain:write
```

Print it as hex:

```bash
xxd -p -c 10000 /tmp/wallet-api.macaroon
```

If `xxd` is unavailable, base64 works too:

```bash
base64 -w0 /tmp/wallet-api.macaroon; echo
```

Save the complete output as `LND_MACAROON`. Do not use an admin macaroon unless you
fully understand and accept its broader permissions.

## Architecture

```text
┌──────────────────────┐
│ Browser wallet       │
│                      │
│ • Encrypted keys     │
│ • Address derivation │
│ • Local transaction  │
│   construction       │
└──────────┬───────────┘
           │
           ├──────────────► Ledger ──► On-device verification & signing
           │
           ├──────────────► Same-origin BTC proxy
           │                    ├────► Esplora / mempool.space
           │                    └────► NowNodes Blockbook fallback
           │
           └──────────────► Server-side Lightning functions ──► Your LND node
```

### Built with

- **React 19 + TypeScript** for the interface
- **TanStack Start + Router** for rendering, routing, and server functions
- **Vite + Tailwind CSS** for the development and styling pipeline
- **Cloudflare Workers** for deployment
- **BIP39 / BIP32 / btc-signer** for Bitcoin key and transaction operations
- **LND REST** for Lightning Network access

## Security model

- **Recovery phrases stay in the browser.** They are encrypted with AES-GCM using a
  PBKDF2-derived key from the wallet password.
- **Backups are your responsibility.** Anyone with the recovery phrase can spend the
  wallet's funds; nobody can recover a lost phrase for you.
- **On-chain signing is local.** Private-key signing happens in the browser, while
  Ledger signing happens on the hardware device.
- **Lightning uses the configured node.** Lightning balances and payment capability
  belong to that node, so its security and channel liquidity matter.
- **Server credentials stay server-side.** LND macaroons and provider API keys are not
  exposed as public browser environment variables.
- **Use a fresh browser profile for large amounts.** A self-custody browser wallet is
  only as safe as the device, browser extensions, and backups around it.

## Useful commands

| Command           | What it does                         |
| ----------------- | ------------------------------------ |
| `bun run dev`     | Start the development server         |
| `bun run build`   | Create a production build            |
| `bun run preview` | Preview the production build locally |
| `bun run lint`    | Run ESLint                           |
| `bun run format`  | Format the project with Prettier     |

## Project links

- **Wallet:** [btc.honest.money](https://btc.honest.money)
- **Architecture:** [How it works](https://btc.honest.money/api)
- **Release history:** [Changelog](https://btc.honest.money/change-log)
- **Policies:** [Terms](https://btc.honest.money/terms) · [Privacy](https://btc.honest.money/privacy)
- **Principles:** [Manifesto](https://btc.honest.money/manifesto)

## Continue building with Lovable

This project was built with [Lovable](https://lovable.dev) and can be edited in its
[Lovable project workspace](https://lovable.dev/projects/a9d94384-c12c-4ae7-8028-516b0792a933).
Changes made in Lovable stay in sync with this repository, and changes pushed to
`main` sync back into Lovable.

---

<div align="center">

**Part of the [honest.money ecosystem](https://honest.money).**

Learn about building on the TEXITcoin blockchain and Omni layer 2 at
**[texitcoin.org/build](https://texitcoin.org/build)**.

<sub>Honest money. Honest tools. Your keys, your Bitcoin.</sub>

</div>
