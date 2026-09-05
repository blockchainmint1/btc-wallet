import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bitcoin, Usb, Zap } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { decryptString } from "@/lib/btc/crypto";
import { getLedgerXpub } from "@/lib/btc/ledger";
import { deserializeSecret } from "@/lib/btc/secret";
import { loadEncryptedSeed } from "@/lib/btc/storage";
import { useWalletStore } from "@/lib/btc/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sats — Bitcoin & Lightning Wallet" },
      {
        name: "description",
        content:
          "Self-custody Bitcoin wallet in your browser. Native segwit keys you control, plus instant Lightning payments through our own node.",
      },
      { property: "og:title", content: "Sats — Bitcoin & Lightning Wallet" },
      { property: "og:description", content: "Your keys on-chain, instant Lightning payments through our own node." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const unlock = useWalletStore((s) => s.unlock);
  const [hasWallet, setHasWallet] = useState(false);
  const [password, setPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setHasWallet(loadEncryptedSeed() !== null);
  }, []);

  async function doUnlock(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setUnlocking(true);
    try {
      const blob = loadEncryptedSeed();
      if (!blob) throw new Error("No wallet found");
      unlock(deserializeSecret(await decryptString(blob, password)));
      navigate({ to: "/wallet" });
    } catch {
      setErr("Wrong password");
    } finally {
      setUnlocking(false);
    }
  }

  async function connectLedger() {
    try {
      const xpub = await getLedgerXpub(0);
      unlock({ kind: "ledger", value: xpub });
      navigate({ to: "/wallet" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
      <h1 className="font-mono text-4xl font-bold tracking-tight md:text-6xl">
        Bitcoin you hold. Lightning that moves.
      </h1>
      <p className="mt-6 max-w-2xl text-muted-foreground">
        A self-custody Bitcoin wallet that lives in your browser — BIP39 seed, native segwit addresses
        (m/84'/0'/0'), encrypted with your password, keys never leaving this device. Lightning payments route
        through our own node, so sending and receiving is instant.
      </p>

      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {hasWallet ? (
          <Card className="border-primary p-6 md:col-span-3">
            <form onSubmit={doUnlock} className="flex flex-col gap-4 md:flex-row md:items-end">
              <div className="flex-1">
                <Label htmlFor="pw" className="font-mono text-xs uppercase tracking-widest">
                  Unlock existing wallet
                </Label>
                <Input
                  id="pw"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="mt-2"
                />
              </div>
              <Button type="submit" disabled={unlocking || !password}>
                {unlocking ? "Unlocking…" : "Unlock"}
              </Button>
            </form>
            {err ? <p className="mt-3 font-mono text-xs text-destructive">{err}</p> : null}
          </Card>
        ) : null}

        <Card className="flex h-full flex-col p-8 transition-colors hover:border-muted-foreground/40">
          <Bitcoin className="h-6 w-6 text-primary" />
          <h2 className="mt-8 font-mono text-sm font-bold uppercase tracking-[0.15em]">
            Create a wallet
          </h2>
          <p className="mt-4 flex-1 text-sm leading-relaxed text-muted-foreground">
            Generate a new 12-word recovery phrase and start receiving bitcoin in seconds.
          </p>
          <Button asChild className="mt-10 w-full font-mono font-bold">
            <Link to="/onboarding/create">Create</Link>
          </Button>
        </Card>

        <Card className="flex h-full flex-col p-8 transition-colors hover:border-muted-foreground/40">
          <Zap className="h-6 w-6 text-primary" />
          <h2 className="mt-8 font-mono text-sm font-bold uppercase tracking-[0.15em]">
            Import a wallet
          </h2>
          <p className="mt-4 flex-1 text-sm leading-relaxed text-muted-foreground">
            Restore from an existing 12 or 24 word recovery phrase.
          </p>
          <Button asChild variant="outline" className="mt-10 w-full font-mono font-bold">
            <Link to="/onboarding/import">Import</Link>
          </Button>
        </Card>

        <Card className="flex h-full flex-col p-8 transition-colors hover:border-muted-foreground/40">
          <Usb className="h-6 w-6 text-primary" />
          <h2 className="mt-8 font-mono text-sm font-bold uppercase tracking-[0.15em]">
            Use a Ledger
          </h2>
          <p className="mt-4 flex-1 text-sm leading-relaxed text-muted-foreground">
            Open the Bitcoin app on your device and connect over USB — keys stay on the hardware.
          </p>
          <Button
            variant="outline"
            className="mt-10 w-full font-mono font-bold"
            onClick={() => void connectLedger()}
          >
            Connect Ledger
          </Button>
        </Card>
      </div>
    </main>
  );
}
