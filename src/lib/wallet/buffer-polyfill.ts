export async function installLedgerBufferPolyfill() {
  const g = globalThis as unknown as { Buffer?: unknown; global?: unknown };
  const w = window as unknown as { Buffer?: unknown; global?: unknown };
  const { Buffer } = await import("buffer");

  if (typeof (g.Buffer as { alloc?: unknown } | undefined)?.alloc !== "function") {
    Object.defineProperty(g, "Buffer", {
      configurable: true,
      enumerable: false,
      writable: true,
      value: Buffer,
    });
  }

  w.Buffer = g.Buffer ?? Buffer;
  w.global = g;
  g.global = g;
}