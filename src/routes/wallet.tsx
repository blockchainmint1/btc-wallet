import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Eye, EyeOff, LockKeyhole, RefreshCw, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import QRCode from "qrcode";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LightningPanel } from "@/components/wallet/lightning-panel";

import { getAddressBalanceSats, getFeeEstimates, txUrl, addressUrl } from "@/lib/btc/esplora";
import { deriveFromXpub, deriveAddress, isValidBtcAddress, xpubFromMnemonic } from "@/lib/btc/hd";
import { ledgerSignTx, verifyLedgerAddress } from "@/lib/btc/ledger";
import { useWalletStore } from "@/lib/btc/store";
import { broadcast, buildAndSign, collectUtxos, mnemonicSigner, type OwnedUtxo } from "@/lib/btc/tx";
import { formatSats, parseAmount, satsToBtc } from "@/lib/btc/units";
import { btcPrice } from "@/lib/btc/price.functions";

export const Route = createFileRoute("/wallet")({
  head: () => ({
    meta: [
      { title: "Wallet — Bitcoin & Lightning" },
      { name: "description", content: "Send and receive Bitcoin on-chain from your own keys, and pay or create Lightning invoices through our node." },
      { property: "og:title", content: "Wallet — Bitcoin & Lightning" },
      { property: "og:description", content: "Self-custody Bitcoin wallet with Lightning through our own node." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WalletPage,
});

const RECEIVE_SCAN = 5;
const CHANGE_SCAN = 3;

function WalletPage() {
  const navigate = useNavigate();
  const secret = useWalletStore((s) => s.secret);
  const lock = useWalletStore((s) => s.lock);
  const hideBalances = useWalletStore((s) => s.hideBalances);
  const setHideBalances = useWalletStore((s) => s.setHideBalances);

  useEffect(() => {
    if (!secret) navigate({ to: "/" });
  }, [secret, navigate]);

  const derive = useCallback(
    (index: number, change: 0 | 1) => {
      if (!secret) throw new Error("Locked");
      return secret.kind === "mnemonic"
        ? deriveAddress(secret.value, index, change)
        : deriveFromXpub(secret.value, index, change);
    },
    [secret],
  );

  const xpub = useMemo(() => {
    if (!secret) return "";
    return secret.kind === "mnemonic" ? xpubFromMnemonic(secret.value) : secret.value;
  }, [secret]);

  const [addresses, setAddresses] = useState<{ address: string; path: string; index: number; sats: bigint }[]>([]);
  const [utxos, setUtxos] = useState<OwnedUtxo[]>([]);
  const [loading, setLoading] = useState(false);
  const [receiveIndex, setReceiveIndex] = useState(0);
  const [qr, setQr] = useState<string | null>(null);
  const [price, setPrice] = useState<{ usd: number; change24h: number | null } | null>(null);

  const getPrice = useServerFn(btcPrice);

  useEffect(() => {
    let alive = true;
    const load = () => {
      getPrice()
        .then((p) => {
          if (alive && p.usd > 0) setPrice(p);
        })
        .catch(() => undefined);
    };
    load();
    const id = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [getPrice]);

  const total = utxos.reduce((s, u) => s + BigInt(u.value), 0n);

  const usdValue =
    price && price.usd > 0
      ? (Number(total) / 1e8) * price.usd
      : null;

  const refresh = useCallback(async () => {
    if (!secret) return;
    setLoading(true);
    try {
      const list = Array.from({ length: RECEIVE_SCAN }, (_, i) => ({ ...derive(i, 0), index: i }));
      const balances = await Promise.all(list.map((a) => getAddressBalanceSats(a.address)));
      setAddresses(list.map((a, i) => ({ ...a, sats: balances[i].confirmed + balances[i].pending })));
      setUtxos(await collectUtxos(derive, RECEIVE_SCAN, CHANGE_SCAN));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [derive, secret]);

  useEffect(() => {
    if (secret) void refresh();
  }, [secret, refresh]);

  const receiveAddress = useMemo(() => {
    try {
      return secret ? derive(receiveIndex, 0).address : "";
    } catch {
      return "";
    }
  }, [derive, receiveIndex, secret]);

  useEffect(() => {
    if (!receiveAddress) return;
    QRCode.toDataURL(`bitcoin:${receiveAddress}`, { margin: 1, width: 320 }).then(setQr).catch(() => setQr(null));
  }, [receiveAddress]);

  if (!secret) return null;

  const mask = (v: string) => (hideBalances ? "•••••" : v);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            {secret.kind === "ledger" ? "Ledger · m/84'/0'/0'" : "Native segwit · m/84'/0'/0'"}
          </p>
          <h1 className="mt-1 font-mono text-3xl font-bold tracking-tight">
            {mask(`${satsToBtc(total)} BTC`)}
          </h1>
          <p className="font-mono text-xs text-muted-foreground">{mask(formatSats(total))}</p>
          {usdValue !== null ? (
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              {mask(usdValue.toLocaleString("en-US", { style: "currency", currency: "USD" }))}
              {price?.change24h != null ? (
                <span className={price.change24h >= 0 ? "ml-2 text-primary" : "ml-2 text-destructive"}>
                  {price.change24h >= 0 ? "+" : ""}
                  {price.change24h.toFixed(2)}% 24h
                </span>
              ) : null}
              <span className="ml-2">
                · 1 BTC = {price!.usd.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })}
              </span>
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => setHideBalances(!hideBalances)}>
            {hideBalances ? <Eye className="mr-1 h-3 w-3" /> : <EyeOff className="mr-1 h-3 w-3" />}
            {hideBalances ? "Show" : "Hide"} balances
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw className={`mr-1 h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => { lock(); navigate({ to: "/" }); }}>
            <LockKeyhole className="mr-1 h-3 w-3" /> Lock
          </Button>
        </div>
      </div>

      <Tabs defaultValue="receive" className="mt-8">
        <TabsList className="flex-wrap">
          <TabsTrigger value="receive">Receive</TabsTrigger>
          <TabsTrigger value="send">Send</TabsTrigger>
          <TabsTrigger value="lightning">Lightning</TabsTrigger>
          <TabsTrigger value="addresses">Addresses</TabsTrigger>
        </TabsList>

        <TabsContent value="receive" className="mt-4">
          <Card className="space-y-4 p-4 text-center">
            {qr ? <img src={qr} alt="Bitcoin address QR code" className="mx-auto h-56 w-56 rounded bg-white p-2" /> : null}
            <p className="break-all rounded bg-muted p-3 font-mono text-xs">{receiveAddress}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(receiveAddress);
                  toast.success("Address copied");
                }}
              >
                <Copy className="mr-1 h-3 w-3" /> Copy
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setReceiveIndex((i) => i + 1)}>
                Next address
              </Button>
              {secret.kind === "ledger" ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    try {
                      await verifyLedgerAddress(receiveIndex, 0);
                      toast.success("Confirmed on device");
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : String(e));
                    }
                  }}
                >
                  <ShieldCheck className="mr-1 h-3 w-3" /> Verify on Ledger
                </Button>
              ) : null}
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">
              Address #{receiveIndex} · a fresh address each time keeps your history private.
            </p>
          </Card>
        </TabsContent>

        <TabsContent value="send" className="mt-4">
          <SendPanel
            secret={secret}
            utxos={utxos}
            derive={derive}
            onSent={() => void refresh()}
          />
        </TabsContent>

        <TabsContent value="lightning" className="mt-4">
          <LightningPanel />
        </TabsContent>

        <TabsContent value="addresses" className="mt-4">
          <Card className="p-4">
            <p className="mb-3 break-all font-mono text-[11px] text-muted-foreground">
              Account xpub: {hideBalances ? "•••••" : xpub}
            </p>
            <ul className="divide-y divide-border">
              {addresses.map((a) => (
                <li key={a.address} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <a
                    href={addressUrl(a.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all font-mono text-xs hover:underline"
                  >
                    {a.address}
                  </a>
                  <span className="font-mono text-xs text-muted-foreground">
                    #{a.index} · {mask(formatSats(a.sats))}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>
      </Tabs>
    </main>
  );
}

function SendPanel({
  secret,
  utxos,
  derive,
  onSent,
}: {
  secret: { kind: "mnemonic" | "ledger"; value: string };
  utxos: OwnedUtxo[];
  derive: (index: number, change: 0 | 1) => { address: string; path: string };
  onSent: () => void;
}) {
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<"btc" | "sats">("sats");
  const [feeRate, setFeeRate] = useState(5);
  const [sendMax, setSendMax] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ txid: string; fee: bigint; amount: bigint } | null>(null);

  useEffect(() => {
    getFeeEstimates()
      .then((f) => setFeeRate(Math.max(1, Math.ceil(f["3"] ?? f["6"] ?? 5))))
      .catch(() => undefined);
  }, []);

  const available = utxos.reduce((s, u) => s + BigInt(u.value), 0n);

  async function send() {
    setBusy(true);
    setResult(null);
    try {
      if (!isValidBtcAddress(to)) throw new Error("That doesn't look like a Bitcoin address");
      const amountSats = sendMax ? 0n : parseAmount(amount, unit);
      if (!sendMax && amountSats <= 0n) throw new Error("Enter an amount");

      // Next unused change address.
      const change = derive(0, 1);

      const built = await buildAndSign(
        { utxos, to, amountSats, feeRate, changeAddress: change.address, sendMax },
        secret.kind === "mnemonic"
          ? mnemonicSigner(secret.value)
          : (plan) => ledgerSignTx(plan, { changePath: change.path.replace(/^m\//, "") }),
      );

      const txid = await broadcast(built.hex);
      setResult({ txid, fee: built.feeSats, amount: built.sendingSats });
      toast.success("Transaction broadcast");
      setTo("");
      setAmount("");
      setSendMax(false);
      onSent();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4 p-4">
      <div>
        <Label className="font-mono text-xs uppercase tracking-widest">To address</Label>
        <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder="bc1q…" className="font-mono text-xs" />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Label className="font-mono text-xs uppercase tracking-widest">Amount</Label>
          <Input
            value={sendMax ? "" : amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={sendMax}
            placeholder={sendMax ? "Everything" : unit === "sats" ? "50000" : "0.0005"}
            inputMode="decimal"
          />
        </div>
        <div>
          <Label className="font-mono text-xs uppercase tracking-widest">Unit</Label>
          <div className="flex gap-1">
            {(["sats", "btc"] as const).map((u) => (
              <Button
                key={u}
                type="button"
                variant={unit === u ? "default" : "outline"}
                size="sm"
                className="flex-1"
                onClick={() => setUnit(u)}
              >
                {u.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="font-mono text-xs uppercase tracking-widest">Fee rate (sat/vB)</Label>
          <Input
            value={String(feeRate)}
            onChange={(e) => setFeeRate(Math.max(1, Number(e.target.value) || 1))}
            inputMode="numeric"
          />
        </div>
        <div className="flex items-end">
          <Button type="button" variant={sendMax ? "default" : "outline"} onClick={() => setSendMax(!sendMax)}>
            Send everything
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="font-mono text-xs text-muted-foreground">Spendable: {formatSats(available)}</p>
        <Button onClick={() => void send()} disabled={busy || !to.trim()}>
          <Send className="mr-1 h-4 w-4" /> {busy ? "Signing…" : "Send bitcoin"}
        </Button>
      </div>

      {result ? (
        <div className="space-y-2 rounded border border-primary p-3">
          <p className="font-mono text-xs">
            Sent {formatSats(result.amount)} · fee {formatSats(result.fee)}
          </p>
          <a
            href={txUrl(result.txid)}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-mono text-xs text-primary underline-offset-4 hover:underline"
          >
            {result.txid}
          </a>
        </div>
      ) : null}

      {secret.kind === "ledger" ? (
        <p className="font-mono text-[11px] text-muted-foreground">
          Confirm the amount and address on your Ledger screen — open the Bitcoin app first.
        </p>
      ) : null}
    </Card>
  );
}
