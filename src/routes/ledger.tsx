import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import {
  connectLedger,
  getLedgerAccountXpub,
  isHidSupported,
  isBleSupported,
  type LedgerTransportKind,
} from "@/lib/wallet/ledger";
import { useWalletStore } from "@/lib/wallet/store";

export const Route = createFileRoute("/ledger")({
  head: () => ({
    meta: [
      { title: "Connect Ledger — EVM Wallet" },
      { name: "description", content: "Connect a Ledger hardware wallet via USB (WebHID) or Bluetooth. Reveal your ETH account xpub and sign transactions on-device." },
    ],
  }),
  component: LedgerPage,
});

function LedgerPage() {
  const navigate = useNavigate();
  const unlock = useWalletStore((s) => s.unlock);
  const [hid, setHid] = useState<boolean | null>(null);
  const [ble, setBle] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<string>("Idle");

  useEffect(() => {
    isHidSupported().then(setHid);
    isBleSupported().then(setBle);
  }, []);

  async function connect(kind: LedgerTransportKind) {
    setBusy(true);
    try {
      setStep(kind === "ble" ? "Pairing Bluetooth device…" : "Requesting USB device…");
      const { eth } = await connectLedger(kind);
      setStep("Reading account public key (confirm on device)…");
      const xpub = await getLedgerAccountXpub(eth);
      unlock({ kind: "ledger", value: xpub });
      toast.success("Ledger connected");
      navigate({ to: "/wallet" });
    } catch (e) {
      toast.error((e as Error).message || "Failed to connect");
      setStep("Idle");
    } finally {
      setBusy(false);
    }
  }

  const nothingSupported = hid === false && ble === false;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Toaster />
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
          <Link to="/" className="flex items-center gap-2 font-mono text-sm tracking-widest">
            <span className="inline-block h-2 w-2 bg-primary" />
            EVM WALLET
          </Link>
          <span className="font-mono text-xs text-muted-foreground">Hardware · Ledger</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <h1 className="font-mono text-3xl font-bold tracking-tight md:text-5xl">Connect Ledger</h1>
        <p className="mt-4 text-muted-foreground">
          Read your account xpub directly from the device. Your seed never leaves the Ledger.
          The xpub is reconstructed in this browser from the chain code returned by the device.
        </p>

        <Card className="mt-10 p-6">
          <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Requirements</div>
          <ul className="mt-3 space-y-2 text-sm">
            <li>· <span className="font-mono">USB (WebHID)</span> — Chrome / Edge / Brave / Opera on desktop. Connect by USB, unlock, open the Ethereum app.</li>
            <li>· <span className="font-mono">Bluetooth (Web BLE)</span> — Chrome on Android, or Chrome / Edge on desktop. Works with Nano X, Stax, and Flex. Pair the device, unlock, open the Ethereum app.</li>
            <li>· <span className="font-mono">Blind signing</span> only needed as a fallback for tokens/chains without Ledger clear-sign support</li>
          </ul>
          {nothingSupported && (
            <p className="mt-4 rounded border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              Neither WebHID nor Web Bluetooth is available in this browser. Try Chrome, Edge, Brave, or Opera.
            </p>
          )}
        </Card>

        <Card className="mt-6 p-6">
          <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Status</div>
          <p className="mt-3 font-mono text-sm">{busy ? step : "Ready"}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            You'll see two confirmation prompts on the device — one for <span className="font-mono">m/44'/60'</span> and one for <span className="font-mono">m/44'/60'/0'</span> (chain code export). Approve both.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={() => connect("hid")} disabled={busy || hid === false} className="font-mono">
              {busy ? "Working…" : "Connect via USB →"}
            </Button>
            <Button
              onClick={() => connect("ble")}
              disabled={busy || ble === false}
              variant="outline"
              className="font-mono"
            >
              {busy ? "Working…" : "Connect via Bluetooth →"}
            </Button>
          </div>
          {ble === false && hid !== false && (
            <p className="mt-3 text-xs text-muted-foreground">
              Bluetooth not available in this browser. On Android, use Chrome.
            </p>
          )}
        </Card>

        <div className="mt-10">
          <Link to="/" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
            ← Back
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
