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
  const onResultRef = useRef(onResult);
  const [error, setError] = useState<string>("");
  const [status, setStatus] = useState<string>("");

  // keep latest onResult without tearing down the scanner
  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError("");
    setStatus("Requesting camera…");

    const start = async () => {
      // Wait a tick so the <video> element inside the dialog portal is mounted.
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const video = videoRef.current;
      if (!video || cancelled) return;

      // Pre-flight: secure context + API presence
      if (typeof window !== "undefined" && !window.isSecureContext) {
        setError("Camera requires HTTPS. Open the published site over https://.");
        setStatus("");
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser does not expose camera APIs (mediaDevices.getUserMedia missing).");
        setStatus("");
        return;
      }

      try {
        const hasCam = await QrScanner.hasCamera();
        if (!hasCam) {
          setError("No camera detected on this device.");
          setStatus("");
          return;
        }
      } catch {
        // non-fatal, continue
      }

      const scanner = new QrScanner(
        video,
        (result) => {
          const parsed = parseScanned(result.data);
          if (!parsed) return;
          onResultRef.current(parsed.address, parsed.amount);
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
      try {
        await scanner.start();
        if (cancelled) {
          scanner.stop();
          scanner.destroy();
          return;
        }
        setStatus("");
      } catch (e) {
        const err = e as DOMException & { message?: string };
        let msg = err?.message || String(e) || "Could not access camera";
        if (err?.name === "NotAllowedError") {
          msg = "Camera permission denied. Allow camera access in your browser, then retry.";
        } else if (err?.name === "NotFoundError") {
          msg = "No camera found on this device.";
        } else if (err?.name === "NotReadableError") {
          msg = "Camera is in use by another app. Close it and retry.";
        } else if (window.self !== window.top) {
          msg += " (If you're inside the Lovable editor preview, try the published site — embedded previews can block camera access.)";
        }
        setError(msg);
        setStatus("");
      }
    };

    void start();

    return () => {
      cancelled = true;
      const s = scannerRef.current;
      if (s) {
        try {
          s.stop();
          s.destroy();
        } catch {
          /* noop */
        }
        scannerRef.current = null;
      }
    };
  }, [open]);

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
            <video
              ref={videoRef}
              className="h-full w-full object-cover"
              muted
              playsInline
              autoPlay
            />
            {status && !error && (
              <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-muted-foreground">
                {status}
              </div>
            )}
          </div>
          {error && (
            <div className="font-mono text-xs text-destructive break-words">{error}</div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
