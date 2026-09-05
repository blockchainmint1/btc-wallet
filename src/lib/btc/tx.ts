// Build, sign and broadcast BIP84 native-segwit transactions.
import * as btc from "@scure/btc-signer";
import { hex } from "@scure/base";

import { NETWORK, addressToScript, deriveAddress, derivePrivateKey, isValidBtcAddress } from "./hd";
import { broadcastTx, getUtxos, type Utxo } from "./esplora";

export type OwnedUtxo = Utxo & { address: string; index: number; change: 0 | 1; path: string };

/** Approximate vsize for a P2WPKH spend. */
export function estimateVsize(inputs: number, outputs: number): number {
  return Math.ceil(10.5 + inputs * 68 + outputs * 31);
}

export type BuildParams = {
  utxos: OwnedUtxo[];
  to: string;
  amountSats: bigint;
  feeRate: number; // sat/vB
  changeAddress: string;
  changePath?: string;
  sendMax?: boolean;
};

export type TxPlan = {
  tx: btc.Transaction;
  inputs: OwnedUtxo[];
  feeSats: bigint;
  sendingSats: bigint;
  changeSats: bigint;
  hasChange: boolean;
};

export type BuiltTx = {
  hex: string;
  txid: string;
  feeSats: bigint;
  sendingSats: bigint;
  changeSats: bigint;
  inputs: OwnedUtxo[];
};

const DUST = 546n;

function sortForSpend(utxos: OwnedUtxo[]): OwnedUtxo[] {
  return [...utxos].sort((a, b) => {
    const ca = a.status.confirmed ? 0 : 1;
    const cb = b.status.confirmed ? 0 : 1;
    if (ca !== cb) return ca - cb;
    return b.value - a.value;
  });
}

export function buildPlan(params: BuildParams): TxPlan {
  const { utxos, to, feeRate, changeAddress, sendMax } = params;
  if (!isValidBtcAddress(to)) throw new Error("Invalid Bitcoin address");
  if (feeRate <= 0) throw new Error("Fee rate must be greater than zero");

  const available = sortForSpend(utxos);
  const total = available.reduce((s, u) => s + BigInt(u.value), 0n);
  if (total === 0n) throw new Error("No spendable coins");

  let selected: OwnedUtxo[] = [];
  let amount = params.amountSats;
  let fee = 0n;
  let change = 0n;

  if (sendMax) {
    selected = available;
    fee = BigInt(Math.ceil(estimateVsize(selected.length, 1) * feeRate));
    amount = total - fee;
    if (amount <= DUST) throw new Error("Balance too small to cover the network fee");
  } else {
    let sum = 0n;
    for (const u of available) {
      selected.push(u);
      sum += BigInt(u.value);
      fee = BigInt(Math.ceil(estimateVsize(selected.length, 2) * feeRate));
      if (sum >= amount + fee) break;
    }
    if (sum < amount + fee) throw new Error("Not enough funds to cover amount plus network fee");
    change = sum - amount - fee;
    if (change < DUST) {
      fee = BigInt(Math.ceil(estimateVsize(selected.length, 1) * feeRate));
      const leftover = sum - amount - fee;
      if (leftover < 0n) throw new Error("Not enough funds to cover amount plus network fee");
      fee += leftover;
      change = 0n;
    }
  }

  const tx = new btc.Transaction();
  for (const u of selected) {
    tx.addInput({
      txid: hex.decode(u.txid),
      index: u.vout,
      witnessUtxo: { script: addressToScript(u.address), amount: BigInt(u.value) },
      sequence: 0xfffffffd,
    });
  }
  tx.addOutputAddress(to.trim(), amount, NETWORK);
  if (change > 0n) tx.addOutputAddress(changeAddress, change, NETWORK);

  return { tx, inputs: selected, feeSats: fee, sendingSats: amount, changeSats: change, hasChange: change > 0n };
}

export type SignFn = (plan: TxPlan) => Promise<string>;

export async function buildAndSign(params: BuildParams, sign: SignFn): Promise<BuiltTx> {
  const plan = buildPlan(params);
  const rawHex = await sign(plan);
  return {
    hex: rawHex,
    txid: plan.tx.id,
    feeSats: plan.feeSats,
    sendingSats: plan.sendingSats,
    changeSats: plan.changeSats,
    inputs: plan.inputs,
  };
}

export function mnemonicSigner(mnemonic: string, account = 0): SignFn {
  return async ({ tx, inputs }) => {
    for (let i = 0; i < inputs.length; i++) {
      const u = inputs[i];
      tx.signIdx(derivePrivateKey(mnemonic, u.index, u.change, account), i);
    }
    tx.finalize();
    return hex.encode(tx.extract());
  };
}

/** Collect UTXOs across a range of derived receive + change addresses. */
export async function collectUtxos(
  derive: (index: number, change: 0 | 1) => { address: string; path: string },
  receiveCount: number,
  changeCount: number,
): Promise<OwnedUtxo[]> {
  const targets: { address: string; index: number; change: 0 | 1; path: string }[] = [];
  for (let i = 0; i < receiveCount; i++) {
    const d = derive(i, 0);
    targets.push({ address: d.address, path: d.path, index: i, change: 0 });
  }
  for (let i = 0; i < changeCount; i++) {
    const d = derive(i, 1);
    targets.push({ address: d.address, path: d.path, index: i, change: 1 });
  }

  const results = await Promise.all(
    targets.map(async (t) => {
      const utxos = await getUtxos(t.address);
      return utxos.map((u) => ({ ...u, address: t.address, index: t.index, change: t.change, path: t.path }));
    }),
  );
  return results.flat();
}

export function deriveFromMnemonic(mnemonic: string, account = 0) {
  return (index: number, change: 0 | 1) => deriveAddress(mnemonic, index, change, account);
}

export async function broadcast(rawHex: string): Promise<string> {
  return broadcastTx(rawHex);
}
