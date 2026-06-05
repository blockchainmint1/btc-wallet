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
  // Import the Vite browser shim directly instead of the Node built-in
  // specifier. Production externalizes `buffer` to an empty browser stub in
  // this stack, but this shim bundles the feross/browser Buffer implementation.
  const { Buffer } = (await import("vite-plugin-node-polyfills/shims/buffer")) as BufferModule;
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
