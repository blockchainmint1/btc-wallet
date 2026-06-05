type BrowserBufferConstructor = {
  alloc: (...args: unknown[]) => Uint8Array;
  from: (...args: unknown[]) => Uint8Array;
  concat: (...args: unknown[]) => Uint8Array;
  new (...args: unknown[]): Uint8Array;
};

type BufferModule = { Buffer: BrowserBufferConstructor };

export type LedgerBufferPolyfillStatus = {
  source: "feross-buffer";
  hasAlloc: boolean;
  hasFrom: boolean;
  hasConcat: boolean;
  isConstructor: boolean;
};

export async function installLedgerBufferPolyfill(): Promise<LedgerBufferPolyfillStatus> {
  // Use the browser Buffer package directly. The trailing slash is intentional:
  // it resolves to the npm package instead of the runtime's Node builtin stub.
  const { Buffer } = (await import("buffer/")) as BufferModule;
  const g = globalThis as unknown as { Buffer?: unknown; global?: unknown };
  const w = (typeof window !== "undefined" ? window : g) as unknown as {
    Buffer?: unknown;
    global?: unknown;
  };

  g.Buffer = Buffer;
  w.Buffer = Buffer;
  g.global = g;
  w.global = g;

  return {
    source: "feross-buffer",
    hasAlloc: typeof Buffer.alloc === "function",
    hasFrom: typeof Buffer.from === "function",
    hasConcat: typeof Buffer.concat === "function",
    isConstructor: (() => {
      try {
        return new Buffer([1]).length === 1;
      } catch {
        return false;
      }
    })(),
  };
}
