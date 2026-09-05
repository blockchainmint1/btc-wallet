import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { encryptString } from "@/lib/btc/crypto";
import { isValidMnemonic, normalizeMnemonic } from "@/lib/btc/hd";
import { serializeSecret } from "@/lib/btc/secret";
import { saveEncryptedSeed } from "@/lib/btc/storage";
import { useWalletStore } from "@/lib/btc/store";

export const Route = createFileRoute("/onboarding/import")({
  head: () => ({
    meta: [
      { title: "Import a Bitcoin wallet" },
      { name: "description", content: "Restore a Bitcoin wallet from an existing 12 or 24 word BIP39 recovery phrase." },
      { property: "og:title", content: "Import a Bitcoin wallet" },
      { property: "og:description", content: "Restore from your existing BIP39 recovery phrase." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ImportPage,
});

function ImportPage() {
  const navigate = useNavigate();
  const unlock = useWalletStore((s) => s.unlock);
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    const m = normalizeMnemonic(phrase);
    if (!isValidMnemonic(m)) return toast.error("That recovery phrase isn't valid");
    if (password.length < 8) return toast.error("Use a password of at least 8 characters");
    if (password !== confirmPassword) return toast.error("Passwords don't match");
    setSaving(true);
    try {
      const secret = { kind: "mnemonic", value: m } as const;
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
      <h1 className="font-mono text-2xl font-bold tracking-tight">Import a recovery phrase</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Enter your 12 or 24 word BIP39 phrase. We'll derive native segwit addresses at m/84'/0'/0' and encrypt the
        phrase on this device with your password.
      </p>

      <Card className="mt-6 space-y-4 p-4">
        <div>
          <Label className="font-mono text-xs uppercase tracking-widest">Recovery phrase</Label>
          <Textarea rows={3} value={phrase} onChange={(e) => setPhrase(e.target.value)} className="font-mono text-sm" />
        </div>
        <div>
          <Label className="font-mono text-xs uppercase tracking-widest">Password</Label>
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <Label className="font-mono text-xs uppercase tracking-widest">Confirm password</Label>
          <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <Button onClick={() => void save()} disabled={saving || !phrase.trim()}>
          {saving ? "Encrypting…" : "Import wallet"}
        </Button>
      </Card>
    </main>
  );
}
