import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bolt, Copy, RefreshCw, Zap } from "lucide-react";
import { toast } from "sonner";
import QRCode from "qrcode";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatSats } from "@/lib/btc/units";
import {
  createLightningInvoice,
  decodeLightningInvoice,
  invoiceStatus,
  lightningStatus,
  payLightningInvoice,
  recentLightningActivity,
} from "@/lib/lightning/lnd.functions";

type NodeStatus = Awaited<ReturnType<typeof lightningStatus>>;
type Activity = Awaited<ReturnType<typeof recentLightningActivity>>;

export function LightningPanel() {
  const getStatus = useServerFn(lightningStatus);
  const getActivity = useServerFn(recentLightningActivity);
  const makeInvoice = useServerFn(createLightningInvoice);
  const decode = useServerFn(decodeLightningInvoice);
  const lookup = useServerFn(invoiceStatus);
  const pay = useServerFn(payLightningInvoice);

  const [status, setStatus] = useState<NodeStatus | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);

  // Receive
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [invoice, setInvoice] = useState<{ paymentRequest: string; rHash: string } | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const [creating, setCreating] = useState(false);

  // Send
  const [payreq, setPayreq] = useState("");
  const [decoded, setDecoded] = useState<Awaited<ReturnType<typeof decode>> | null>(null);
  const [maxFee, setMaxFee] = useState("100");
  const [paying, setPaying] = useState(false);

  async function refresh() {
    setStatusErr(null);
    try {
      setStatus(await getStatus());
      setActivity(await getActivity());
    } catch (e) {
      setStatusErr(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!invoice) return;
    QRCode.toDataURL(invoice.paymentRequest.toUpperCase(), { margin: 1, width: 320 })
      .then(setQr)
      .catch(() => setQr(null));
    setSettled(false);
    const timer = setInterval(async () => {
      try {
        const s = await lookup({ data: { rHash: invoice.rHash } });
        if (s.settled) {
          setSettled(true);
          toast.success(`Paid — ${formatSats(s.paidSats)} received`);
          clearInterval(timer);
          void refresh();
        }
      } catch {
        /* keep polling */
      }
    }, 3000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice]);

  async function onCreate() {
    setCreating(true);
    try {
      const sats = amount.trim() === "" ? 0 : Number(amount);
      if (!Number.isInteger(sats) || sats < 0) throw new Error("Amount must be a whole number of sats");
      setInvoice(await makeInvoice({ data: { amountSats: sats, memo: memo.trim() || undefined } }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setCreating(false);
    }
  }

  async function onDecode() {
    setDecoded(null);
    try {
      setDecoded(await decode({ data: { payreq } }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }

  async function onPay() {
    setPaying(true);
    try {
      const res = await pay({ data: { payreq, maxFeeSats: Number(maxFee) || 100 } });
      toast.success(`Sent ${formatSats(res.amountSats)} · fee ${formatSats(res.feeSats)}`);
      setPayreq("");
      setDecoded(null);
      void refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(
        /insufficient_balance|insufficient balance/i.test(msg)
          ? "Our node doesn't have enough sats in an open channel to send this payment yet."
          : msg,
      );
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">
            <Bolt className="h-4 w-4 text-primary" /> Our Lightning node
          </div>
          <Button variant="ghost" size="sm" onClick={() => void refresh()}>
            <RefreshCw className="mr-1 h-3 w-3" /> Refresh
          </Button>
        </div>

        {statusErr ? (
          <p className="mt-3 break-words font-mono text-xs text-destructive">{statusErr}</p>
        ) : status ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <Stat label="Alias" value={status.alias} />
            <Stat label="Channels" value={`${status.channels} · ${status.peers} peers`} />
            <Stat label="Can send" value={formatSats(status.localSats)} />
            <Stat label="Can receive" value={formatSats(status.remoteSats)} />
          </div>
        ) : (
          <p className="mt-3 font-mono text-xs text-muted-foreground">Connecting…</p>
        )}
      </Card>

      <Tabs defaultValue="receive">
        <TabsList>
          <TabsTrigger value="receive">Receive</TabsTrigger>
          <TabsTrigger value="send">Send</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="receive" className="mt-4">
          <Card className="space-y-4 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="font-mono text-xs uppercase tracking-widest">Amount (sats)</Label>
                <Input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0 = any amount" inputMode="numeric" />
              </div>
              <div>
                <Label className="font-mono text-xs uppercase tracking-widest">Memo</Label>
                <Input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="What's this for?" />
              </div>
            </div>
            <Button onClick={() => void onCreate()} disabled={creating}>
              <Zap className="mr-1 h-4 w-4" /> {creating ? "Creating…" : "Create invoice"}
            </Button>

            {invoice ? (
              <div className="space-y-3 border-t border-border pt-4">
                {qr ? <img src={qr} alt="Lightning invoice QR code" className="mx-auto h-56 w-56 rounded bg-white p-2" /> : null}
                <p className="break-all rounded bg-muted p-3 font-mono text-[11px]">{invoice.paymentRequest}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard.writeText(invoice.paymentRequest);
                      toast.success("Invoice copied");
                    }}
                  >
                    <Copy className="mr-1 h-3 w-3" /> Copy invoice
                  </Button>
                  <span className={`font-mono text-xs ${settled ? "text-primary" : "text-muted-foreground"}`}>
                    {settled ? "Paid ✓" : "Waiting for payment…"}
                  </span>
                </div>
              </div>
            ) : null}
          </Card>
        </TabsContent>

        <TabsContent value="send" className="mt-4">
          <Card className="space-y-4 p-4">
            {status && status.localSats === 0 ? (
              <p className="rounded border border-destructive/40 bg-destructive/10 p-3 font-mono text-xs leading-relaxed text-destructive">
                Our node has 0 sats of send capacity{status.channels === 0 ? " and no open channels" : ""}. Lightning
                payments can't go out until the node has a funded channel — on-chain balance alone isn't spendable over
                Lightning.
              </p>
            ) : null}
            <div>
              <Label className="font-mono text-xs uppercase tracking-widest">Lightning invoice</Label>
              <Textarea
                value={payreq}
                onChange={(e) => {
                  setPayreq(e.target.value);
                  setDecoded(null);
                }}
                rows={4}
                placeholder="lnbc..."
                className="font-mono text-xs"
              />
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-40">
                <Label className="font-mono text-xs uppercase tracking-widest">Max fee (sats)</Label>
                <Input value={maxFee} onChange={(e) => setMaxFee(e.target.value)} inputMode="numeric" />
              </div>
              <Button variant="outline" onClick={() => void onDecode()} disabled={!payreq.trim()}>
                Check invoice
              </Button>
              <Button onClick={() => void onPay()} disabled={!payreq.trim() || paying || status?.localSats === 0}>
                <Zap className="mr-1 h-4 w-4" /> {paying ? "Paying…" : "Pay"}
              </Button>
            </div>
            {decoded ? (
              <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
                <Stat label="Amount" value={decoded.amountSats ? formatSats(decoded.amountSats) : "Any"} />
                <Stat label="Description" value={decoded.description || "—"} />
                <Stat label="Expires" value={new Date(decoded.expiresAt).toLocaleString()} />
              </div>
            ) : null}
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="mt-4">
          <Card className="p-4">
            {!activity ? (
              <p className="font-mono text-xs text-muted-foreground">No activity loaded.</p>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Received</h3>
                  <ul className="mt-2 space-y-2">
                    {activity.invoices.filter((i) => i.settled).length === 0 ? (
                      <li className="font-mono text-xs text-muted-foreground">Nothing yet.</li>
                    ) : (
                      activity.invoices
                        .filter((i) => i.settled)
                        .map((i, n) => (
                          <li key={n} className="flex justify-between gap-3 font-mono text-xs">
                            <span className="truncate">{i.memo || "—"}</span>
                            <span className="shrink-0 text-primary">+{formatSats(i.amountSats)}</span>
                          </li>
                        ))
                    )}
                  </ul>
                </div>
                <div>
                  <h3 className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Sent</h3>
                  <ul className="mt-2 space-y-2">
                    {activity.payments.length === 0 ? (
                      <li className="font-mono text-xs text-muted-foreground">Nothing yet.</li>
                    ) : (
                      activity.payments.map((p) => (
                        <li key={p.hash} className="flex justify-between gap-3 font-mono text-xs">
                          <span className="truncate">{new Date(p.createdAt).toLocaleString()}</span>
                          <span className="shrink-0">-{formatSats(p.amountSats)}</span>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
        Lightning payments route through our own node. Sats received over Lightning sit in the node's channels — move
        them to your own keys any time by paying an on-chain withdrawal to one of your receive addresses.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="truncate font-mono text-sm">{value}</p>
    </div>
  );
}
