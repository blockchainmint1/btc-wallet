import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { encryptString } from "@/lib/btc/crypto";
import { newMnemonic } from "@/lib/btc/hd";
import { serializeSecret } from "@/lib/btc/secret";
import { saveEncryptedSeed } from "@/lib/btc/storage";
import { useWalletStore } from "@/lib/btc/store";

export const Route = createFileRoute("/onboarding/create")({
  head: () => ({
    meta: [
      { title: "Create a Bitcoin wallet" },
      { name: "description", content: "Generate a new 12-word Bitcoin recovery phrase and encrypt it with a password on this device." },
      { property: "og:title", content: "Create a Bitcoin wallet" },
      { property: "og:description", content: "Generate a new 12-word Bitcoin recovery phrase, encrypted on your device." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CreatePage,
});

function CreatePage() {
  const navigate = useNavigate();
  const unlock = useWalletStore((s) => s.unlock);
  const [mnemonic, setMnemonic] = useState("");
  useEffect(() => setMnemonic(newMnemonic(128)), []);
  const [confirmed, setConfirmed] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (password.length < 8) return toast.error("Use a password of at least 8 characters");
    if (password !== confirmPassword) return toast.error("Passwords don't match");
    setSaving(true);
    try {
      const secret = { kind: "mnemonic", value: mnemonic } as const;
      saveEncryptedSeed(await encryptString(serializeSecret(secret), password));
      unlock(secret);
      navigate({ to: "/wallet" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
      <h1 className="font-mono text-2xl font-bold tracking-tight">Your recovery phrase</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Write these 12 words down on paper and keep them somewhere safe. Anyone with them can spend your bitcoin,
        and nobody — including us — can recover them for you.
      </p>

      <Card className="mt-6 p-4">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {mnemonic.split(" ").map((w, i) => (
            <li key={i} className="rounded bg-muted px-3 py-2 font-mono text-sm">
              <span className="mr-2 text-muted-foreground">{i + 1}</span>
              {w}
            </li>
          ))}
        </ol>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          onClick={() => {
            void navigator.clipboard.writeText(mnemonic);
            toast.success("Recovery phrase copied");
          }}
        >
          Copy phrase
        </Button>
      </Card>

      <div className="mt-6 flex items-start gap-3 text-sm">
        <Checkbox id="confirm-phrase" checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} />
        <Label htmlFor="confirm-phrase" className="text-sm font-normal leading-snug">
          I've written my recovery phrase down and stored it safely.
        </Label>
      </div>

      <Card className="mt-6 space-y-4 p-4">
        <div>
          <Label className="font-mono text-xs uppercase tracking-widest">Password</Label>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <Label className="font-mono text-xs uppercase tracking-widest">Confirm password</Label>
          <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <Button onClick={() => void save()} disabled={!confirmed || saving || !mnemonic}>
          {saving ? "Encrypting…" : "Create wallet"}
        </Button>
      </Card>
    </main>
  );
}
