import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { encryptString } from "@/lib/wallet/crypto";
import { isValidMnemonic } from "@/lib/wallet/hd";
import { saveEncryptedSeed } from "@/lib/wallet/storage";
import { useWalletStore } from "@/lib/wallet/store";

export const Route = createFileRoute("/onboarding/import")({
  head: () => ({ meta: [{ title: "Import wallet — Vault" }] }),
  component: ImportPage,
});

function ImportPage() {
  const navigate = useNavigate();
  const unlock = useWalletStore((s) => s.unlock);
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const normalized = phrase.trim().toLowerCase().replace(/\s+/g, " ");
  const wordCount = normalized ? normalized.split(" ").length : 0;
  const valid = isValidMnemonic(normalized);

  async function finish() {
    setErr(null);
    if (!valid) return setErr("Invalid mnemonic");
    if (password.length < 8) return setErr("Password must be at least 8 characters");
    if (password !== password2) return setErr("Passwords don't match");
    setSaving(true);
    try {
      const blob = await encryptString(normalized, password);
      saveEncryptedSeed(blob);
      unlock(normalized);
      navigate({ to: "/wallet" });
    } catch (e) {
      setErr((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
          <Link to="/" className="font-mono text-sm tracking-widest">← VAULT</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-12">
        <Card className="p-8">
          <h1 className="font-mono text-2xl font-bold">Import seed phrase</h1>
          <p className="mt-2 text-sm text-muted-foreground">Paste your 12 or 24-word BIP39 mnemonic. Words are lowercased and trimmed automatically.</p>
          <div className="mt-6">
            <Label htmlFor="seed" className="font-mono text-xs uppercase tracking-widest">Mnemonic</Label>
            <Textarea
              id="seed"
              rows={4}
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              className="mt-2 font-mono"
              placeholder="word1 word2 word3 …"
            />
            <div className="mt-2 flex items-center justify-between font-mono text-xs">
              <span className="text-muted-foreground">{wordCount} words</span>
              <span className={valid ? "text-primary" : "text-muted-foreground"}>
                {valid ? "✓ valid BIP39" : wordCount > 0 ? "× invalid" : ""}
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div>
              <Label htmlFor="pw" className="font-mono text-xs uppercase tracking-widest">Password</Label>
              <Input id="pw" type="password" className="mt-2 font-mono" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="pw2" className="font-mono text-xs uppercase tracking-widest">Confirm password</Label>
              <Input id="pw2" type="password" className="mt-2 font-mono" value={password2} onChange={(e) => setPassword2(e.target.value)} />
            </div>
            {err && <p className="text-sm text-destructive">{err}</p>}
          </div>

          <Button onClick={finish} disabled={saving || !valid} className="mt-8 font-mono">
            {saving ? "Encrypting…" : "Import wallet →"}
          </Button>
        </Card>
      </main>
    </div>
  );
}
