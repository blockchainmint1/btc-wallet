import { Link } from "@tanstack/react-router";
import { CURRENT_VERSION } from "@/lib/version";

export function SiteHeader() {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Link to="/" className="flex items-center gap-2 font-mono text-sm tracking-widest">
          <span className="inline-block h-2 w-2 bg-primary" />
          EVM WALLET
        </Link>
        <span className="font-mono text-xs text-muted-foreground">
          {CURRENT_VERSION} · ETH · BSC · BASE · ZCU
        </span>
      </div>
    </header>
  );
}
