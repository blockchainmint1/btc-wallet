import { useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

/**
 * Parses a scanned QR string into an EVM address (and optional amount in ETH-units).
 * Supports:
 *   - 0xabc…              (plain address)
 *   - ethereum:0xabc…     (EIP-681, optional `@chainId`, optional `?value=<wei>`)
 */
function parseScanned(raw: string): { address: string; amount?: string } | null {
  const s = raw.trim();
  const plain = s.match(/^(0x[a-fA-F0-9]{40})$/);
  if (plain) return { address: plain[1] };

  const eip = s.match(/^ethereum:(0x[a-fA-F0-9]{40})(?:@\d+)?(?:\/[^?]*)?(?:\?(.*))?$/i);
  if (eip) {
    const out: { address: string; amount?: string } = { address: eip[1] };
    if (eip[2]) {
      const params = new URLSearchParams(eip[2]);
      const v = params.get("value");
      if (v && /^\d+$/.test(v)) {
        // convert wei → eth string
        const wei = BigInt(v);
        const whole = wei / 10n ** 18n;
        const frac = (wei % 10n ** 18n).toString().padStart(18, "0").replace(/0+$/, "");
        out.amount = frac ? `${whole}.${frac}` : `${whole}`;
      }
    }
    return out;
  }
  return null;
}

export function QrScanButton({
  onResult,
  title = "Scan QR code",
}: {
  onResult: (address: string, amount?: string) => void;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    const video = videoRef.current;
    if (!video) return;
    setError("");
    const scanner = new QrScanner(
      video,
      (result) => {
        const parsed = parseScanned(result.data);
        if (!parsed) {
          // ignore non-address QR contents while scanning
          return;
        }
        onResult(parsed.address, parsed.amount);
        toast.success("Address scanned");
        setOpen(false);
      },
      {
        preferredCamera: "environment",
        highlightScanRegion: true,
        highlightCodeOutline: true,
        maxScansPerSecond: 5,
      },
    );
    scannerRef.current = scanner;
    scanner.start().catch((e: Error) => {
      setError(e.message || "Could not access camera");
    });
    return () => {
      scanner.stop();
      scanner.destroy();
      scannerRef.current = null;
    };
  }, [open, onResult]);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => setOpen(true)}
        title="Scan QR code"
        aria-label="Scan QR code"
      >
        <Camera />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-mono text-xs uppercase tracking-widest">
              {title}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              Point your camera at an address QR code.
            </DialogDescription>
          </DialogHeader>
          <div className="relative aspect-square w-full overflow-hidden rounded border border-border bg-black">
            <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          </div>
          {error && (
            <div className="font-mono text-xs text-destructive">{error}</div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
