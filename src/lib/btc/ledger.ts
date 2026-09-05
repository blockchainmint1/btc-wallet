// Ledger hardware wallet support for Bitcoin (BIP84 native segwit) over WebHID / Web BLE.
import { hex } from "@scure/base";
import type Transport from "@ledgerhq/hw-transport";
import type AppBtcType from "@ledgerhq/hw-app-btc";

import { getTxHex } from "./esplora";
import { accountPath } from "./hd";
import type { TxPlan } from "./tx";

export type LedgerTransportKind = "hid" | "ble";

async function installBufferPolyfill() {
  if (typeof window === "undefined") return;
  const g = globalThis as unknown as { Buffer?: unknown; global?: unknown };
  if (g.Buffer) return;
  const { Buffer } = (await import("vite-plugin-node-polyfills/shims/buffer")) as { Buffer: unknown };
  g.Buffer = Buffer;
  g.global = g;
  (window as unknown as { Buffer?: unknown; global?: unknown }).Buffer = Buffer;
  (window as unknown as { global?: unknown }).global = g;
}

export async function openTransport(kind: LedgerTransportKind = "hid"): Promise<Transport> {
  await installBufferPolyfill();
  if (kind === "ble") {
    const mod = await import("@ledgerhq/hw-transport-web-ble");
    return mod.default.create();
  }
  const mod = await import("@ledgerhq/hw-transport-webhid");
  return mod.default.create();
}

async function withApp<T>(fn: (app: AppBtcType) => Promise<T>, kind: LedgerTransportKind = "hid"): Promise<T> {
  const transport = await openTransport(kind);
  try {
    const { default: AppBtc } = await import("@ledgerhq/hw-app-btc");
    const app = new AppBtc({ transport, currency: "bitcoin" });
    return await fn(app);
  } finally {
    await transport.close().catch(() => undefined);
  }
}

/** Read the account-level xpub at m/84'/0'/account' from the device. */
export async function getLedgerXpub(account = 0, kind: LedgerTransportKind = "hid"): Promise<string> {
  return withApp(async (app) => {
    const path = accountPath(account).replace(/^m\//, "");
    return app.getWalletXpub({ path, xpubVersion: 0x0488b21e });
  }, kind);
}

/** Ask the device to display a receive address for verification. */
export async function verifyLedgerAddress(
  index: number,
  change: 0 | 1 = 0,
  account = 0,
  kind: LedgerTransportKind = "hid",
): Promise<string> {
  return withApp(async (app) => {
    const path = `${accountPath(account).replace(/^m\//, "")}/${change}/${index}`;
    const res = await app.getWalletPublicKey(path, { format: "bech32", verify: true });
    return res.bitcoinAddress;
  }, kind);
}

/** Sign a prepared transaction plan on the device and return the raw signed tx hex. */
export async function ledgerSignTx(
  plan: TxPlan,
  opts: { account?: number; changePath?: string; kind?: LedgerTransportKind } = {},
): Promise<string> {
  const account = opts.account ?? 0;
  const base = accountPath(account).replace(/^m\//, "");

  return withApp(async (app) => {
    const inputs: [ReturnType<AppBtcType["splitTransaction"]>, number, string | null, number | null][] = [];
    for (const u of plan.inputs) {
      const raw = await getTxHex(u.txid);
      inputs.push([app.splitTransaction(raw, true), u.vout, null, null]);
    }

    const associatedKeysets = plan.inputs.map((u) => `${base}/${u.change}/${u.index}`);
    const unsignedHex = hex.encode(plan.tx.toBytes(true, false));
    const outputScriptHex = app
      .serializeTransactionOutputs(app.splitTransaction(unsignedHex, true))
      .toString("hex");

    return app.createPaymentTransaction({
      inputs,
      associatedKeysets,
      changePath: plan.hasChange ? opts.changePath : undefined,
      outputScriptHex,
      segwit: true,
      additionals: ["bech32"],
      sigHashType: 1,
    });
  }, opts.kind ?? "hid");
}

export function isWebHidSupported(): boolean {
  return typeof navigator !== "undefined" && "hid" in navigator;
}
