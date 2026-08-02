import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CHAINS, type ChainId } from "@/lib/wallet/chains";

export type TxSuccess = {
  hash: string;
  chainId: ChainId;
  title?: string;
  detail?: string;
};

type Listener = (tx: TxSuccess) => void;
const listeners = new Set<Listener>();

/** Show the transaction confirmation dialog (replaces auto-opening the explorer). */
export function showTxSuccess(tx: TxSuccess) {
  listeners.forEach((l) => l(tx));
}

export function TxSuccessDialog() {
  const [tx, setTx] = useState<TxSuccess | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const l: Listener = (next) => { setCopied(false); setTx(next); };
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  const chain = tx ? CHAINS[tx.chainId] : null;
  const url = tx && chain ? `${chain.explorer}/tx/${tx.hash}` : "";

  return (
    <Dialog open={tx !== null} onOpenChange={(o) => { if (!o) setTx(null); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Check className="h-4 w-4" />
            </span>
            {tx?.title ?? "Transaction broadcast"}
          </DialogTitle>
          <DialogDescription>
            {tx?.detail ?? `Submitted to ${chain?.name ?? "the network"}. It may take a moment to confirm.`}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded border border-border bg-muted/20 p-3">
          <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
            Transaction hash
          </div>
          <div className="mt-1 break-all font-mono text-xs text-foreground">{tx?.hash}</div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="outline"
            className="font-mono"
            onClick={async () => {
              if (!tx) return;
              await navigator.clipboard.writeText(tx.hash);
              setCopied(true);
            }}
          >
            <Copy className="mr-2 h-4 w-4" />
            {copied ? "Copied" : "Copy hash"}
          </Button>
          <Button asChild className="font-mono">
            <a href={url} target="_blank" rel="noreferrer noopener">
              <ExternalLink className="mr-2 h-4 w-4" />
              View on explorer
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
