type BufferEncoding = "hex" | "ascii" | "utf8" | "utf-8";

// @ts-expect-error - intentionally overriding Uint8Array static `from` with Buffer semantics
class LedgerBuffer extends Uint8Array {
  static get [Symbol.species]() {
    return Uint8Array;
  }

  static alloc(size: number, fill = 0) {
    const out = new LedgerBuffer(size);
    out.fill(fill);
    return out;
  }

  static allocUnsafe(size: number) {
    return new LedgerBuffer(size);
  }

  static from(
    input: ArrayBuffer | ArrayBufferView | ArrayLike<number> | string | number,
    encodingOrOffset?: BufferEncoding | number,
    length?: number,
  ): LedgerBuffer {
    if (typeof input === "string") {
      return fromString(input, (encodingOrOffset as BufferEncoding) ?? "utf8");
    }
    if (typeof input === "number") {
      return new LedgerBuffer(input);
    }
    if (input instanceof ArrayBuffer) {
      return wrapView(new Uint8Array(input, (encodingOrOffset as number) ?? 0, length));
    }
    if (ArrayBuffer.isView(input)) {
      return wrapView(new Uint8Array(input.buffer, input.byteOffset, input.byteLength));
    }
    return wrapView(new Uint8Array(Array.from(input as ArrayLike<number>)));
  }

  static concat(parts: ArrayLike<number>[], totalLength?: number) {
    const length = totalLength ?? parts.reduce((sum, p) => sum + p.length, 0);
    const out = new LedgerBuffer(length);
    let offset = 0;
    for (const part of parts) {
      if (offset + part.length > length) {
        out.set(Array.from(part).slice(0, length - offset), offset);
        break;
      }
      out.set(Array.from(part), offset);
      offset += part.length;
    }
    return out;
  }

  static isBuffer(value: unknown) {
    return value instanceof Uint8Array;
  }

  static byteLength(value: string | ArrayLike<number>, encoding: BufferEncoding = "utf8") {
    return typeof value === "string" ? fromString(value, encoding).length : value.length;
  }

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
    return ((this[offset] << 8) | this[offset + 1]) >>> 0;
  }

  readUInt32BE(offset: number) {
    return (
      (this[offset] * 0x1000000) +
      ((this[offset + 1] << 16) | (this[offset + 2] << 8) | this[offset + 3])
    );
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
    return wrapView(new Uint8Array(this).slice(start, end));
  }

  toString(encoding: BufferEncoding = "utf8") {
    if (encoding === "hex") {
      return Array.from(this).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    if (encoding === "ascii") {
      return Array.from(this).map((b) => String.fromCharCode(b & 0x7f)).join("");
    }
    return new TextDecoder().decode(this);
  }
}

function wrapView(view: Uint8Array): LedgerBuffer {
  const out = new LedgerBuffer(view.length);
  out.set(view);
  return out;
}

function fromString(value: string, encoding: BufferEncoding): LedgerBuffer {
  if (encoding === "hex") {
    const clean = value.length % 2 === 0 ? value : `0${value}`;
    const out = new LedgerBuffer(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  if (encoding === "ascii") {
    const out = new LedgerBuffer(value.length);
    for (let i = 0; i < value.length; i++) out[i] = value.charCodeAt(i) & 0x7f;
    return out;
  }
  return wrapView(new TextEncoder().encode(value));
}

export async function installLedgerBufferPolyfill() {
  const g = globalThis as unknown as { Buffer?: unknown; global?: unknown };
  const w = (typeof window !== "undefined" ? window : g) as unknown as {
    Buffer?: unknown;
    global?: unknown;
  };

  g.Buffer = LedgerBuffer;
  w.Buffer = LedgerBuffer;
  g.global = g;
  w.global = g;
}
