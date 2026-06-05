type BufferEncoding = "hex" | "ascii" | "utf8" | "utf-8";

class LedgerBytes extends Uint8Array {

  writeUInt8(value: number, offset: number) {
    this[offset] = value & 0xff;
    return offset + 1;
  }

  writeUInt16BE(value: number, offset: number) {
    this[offset] = (value >>> 8) & 0xff;
    this[offset + 1] = value & 0xff;
    return offset + 2;
  }

  writeUInt32BE(value: number, offset: number) {
    this[offset] = (value >>> 24) & 0xff;
    this[offset + 1] = (value >>> 16) & 0xff;
    this[offset + 2] = (value >>> 8) & 0xff;
    this[offset + 3] = value & 0xff;
    return offset + 4;
  }

  readUInt8(offset: number) {
    return this[offset];
  }

  readUInt16BE(offset: number) {
    return (this[offset] << 8) | this[offset + 1];
  }

  write(value: string, offset = 0, encoding: BufferEncoding = "utf8") {
    const bytes = fromString(value, encoding);
    this.set(bytes, offset);
    return bytes.length;
  }

  copy(target: Uint8Array, targetStart = 0, sourceStart = 0, sourceEnd = this.length) {
    target.set(this.subarray(sourceStart, sourceEnd), targetStart);
    return Math.max(0, sourceEnd - sourceStart);
  }

  slice(start?: number, end?: number) {
    return toLedgerBytes(super.slice(start, end));
  }

  subarray(start?: number, end?: number) {
    return toLedgerBytes(super.subarray(start, end));
  }

  toString(encoding: BufferEncoding = "utf8") {
    if (encoding === "hex") return Array.from(this).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    if (encoding === "ascii") return Array.from(this).map((byte) => String.fromCharCode(byte & 0x7f)).join("");
    return new TextDecoder().decode(this);
  }
}

const LedgerBuffer = {
  alloc(size: number, fill = 0) {
    const out = new LedgerBytes(size);
    out.fill(fill);
    return out;
  },

  from(input: ArrayBuffer | ArrayBufferView | ArrayLike<number> | string, encoding: BufferEncoding = "utf8") {
    if (typeof input === "string") return fromString(input, encoding);
    return toLedgerBytes(input);
  },

  concat(parts: ArrayLike<number>[]) {
    const length = parts.reduce((sum, part) => sum + part.length, 0);
    const out = new LedgerBytes(length);
    let offset = 0;
    for (const part of parts) {
      out.set(Array.from(part), offset);
      offset += part.length;
    }
    return out;
  },

  isBuffer(value: unknown) {
    return value instanceof Uint8Array;
  },

  byteLength(value: string | ArrayLike<number>, encoding: BufferEncoding = "utf8") {
    return typeof value === "string" ? fromString(value, encoding).length : value.length;
  },
};

function toLedgerBytes(input: ArrayBuffer | ArrayBufferView | ArrayLike<number>) {
  if (ArrayBuffer.isView(input)) return new LedgerBytes(Array.from(new Uint8Array(input.buffer, input.byteOffset, input.byteLength)));
  if (input instanceof ArrayBuffer) return new LedgerBytes(Array.from(new Uint8Array(input)));
  return new LedgerBytes(Array.from(input));
}

function fromString(value: string, encoding: BufferEncoding) {
  if (encoding === "hex") {
    const clean = value.length % 2 === 0 ? value : `0${value}`;
    const out = new LedgerBytes(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  if (encoding === "ascii") return new LedgerBytes(Array.from(value, (char) => char.charCodeAt(0) & 0x7f));
  return new LedgerBytes(Array.from(new TextEncoder().encode(value)));
}

export async function installLedgerBufferPolyfill() {
  const g = globalThis as unknown as { Buffer?: typeof LedgerBuffer; global?: unknown };
  const w = window as unknown as { Buffer?: typeof LedgerBuffer; global?: unknown };

  if (typeof g.Buffer?.alloc !== "function") {
    Object.defineProperty(g, "Buffer", {
      configurable: true,
      enumerable: false,
      writable: true,
      value: LedgerBuffer,
    });
  }

  w.Buffer = g.Buffer ?? LedgerBuffer;
  w.global = g;
  g.global = g;
}