import { Buffer } from "buffer";

export function installLedgerBufferPolyfill() {
  const g = globalThis as unknown as { Buffer?: typeof Buffer; global?: unknown };
  const w = window as unknown as { Buffer?: typeof Buffer; global?: unknown };

  if (typeof g.Buffer?.alloc !== "function") {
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