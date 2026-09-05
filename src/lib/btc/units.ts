export const SATS_PER_BTC = 100_000_000n;

export function satsToBtc(sats: bigint | number): string {
  const v = typeof sats === "bigint" ? sats : BigInt(Math.round(sats));
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const whole = abs / SATS_PER_BTC;
  const frac = (abs % SATS_PER_BTC).toString().padStart(8, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

export function formatBtc(sats: bigint | number): string {
  return `${satsToBtc(sats).replace(/0+$/, "").replace(/\.$/, ".0")} BTC`;
}

export function formatSats(sats: bigint | number): string {
  const v = typeof sats === "bigint" ? sats : BigInt(Math.round(sats));
  return `${v.toLocaleString("en-US")} sats`;
}

/** Parse a BTC amount string (e.g. "0.0012") into sats. */
export function btcToSats(input: string): bigint {
  const s = input.trim();
  if (!/^\d*(\.\d{0,8})?$/.test(s) || s === "" || s === ".") throw new Error("Invalid BTC amount");
  const [whole, frac = ""] = s.split(".");
  return BigInt(whole || "0") * SATS_PER_BTC + BigInt((frac + "00000000").slice(0, 8));
}

/** Parse either sats or BTC based on the unit flag. */
export function parseAmount(input: string, unit: "btc" | "sats"): bigint {
  if (unit === "sats") {
    const s = input.trim();
    if (!/^\d+$/.test(s)) throw new Error("Invalid sats amount");
    return BigInt(s);
  }
  return btcToSats(input);
}
