// Disperse.app contract — same address across most EVM chains.
// Lets us pay many recipients in a single tx.
// Source: https://disperse.app/
import { Contract, Interface, Transaction, Wallet, parseUnits } from "ethers";
import type { ChainId } from "./chains";
import { CHAINS } from "./chains";
import { getProvider } from "./rpc";

const DISPERSE_ADDRESS = "0xD152f549545093347A162Dce210e7293f1452150";

// Chains where the canonical disperse contract is deployed at the address above.
const DISPERSE_BY_CHAIN: Partial<Record<ChainId, string>> = {
  ethereum: DISPERSE_ADDRESS,
  bsc: DISPERSE_ADDRESS,
  base: DISPERSE_ADDRESS,
};

export const DISPERSE_ABI = [
  "function disperseEther(address[] recipients, uint256[] values) payable",
];

export function getDisperseAddress(chainId: ChainId): string | null {
  return DISPERSE_BY_CHAIN[chainId] ?? null;
}

export type DisperseInput = {
  chainId: ChainId;
  from: string;
  recipients: string[];
  values: bigint[];
};

export async function buildDisperseEtherTx(input: DisperseInput): Promise<Transaction> {
  const address = getDisperseAddress(input.chainId);
  if (!address) throw new Error(`Disperse contract not deployed on ${input.chainId}`);
  if (input.recipients.length === 0) throw new Error("No recipients");
  if (input.recipients.length !== input.values.length) {
    throw new Error("recipients/values length mismatch");
  }
  const chain = CHAINS[input.chainId];
  const provider = getProvider(input.chainId);
  const iface = new Interface(DISPERSE_ABI);
  const data = iface.encodeFunctionData("disperseEther", [input.recipients, input.values]);
  const value = input.values.reduce((a, b) => a + b, 0n);

  const [nonce, feeData, gasLimit] = await Promise.all([
    provider.getTransactionCount(input.from),
    provider.getFeeData(),
    provider.estimateGas({ from: input.from, to: address, value, data }),
  ]);

  return Transaction.from({
    to: address,
    value,
    data,
    chainId: chain.chainId,
    nonce,
    type: 2,
    maxFeePerGas: feeData.maxFeePerGas ?? undefined,
    maxPriorityFeePerGas: feeData.maxPriorityFeePerGas ?? undefined,
    // Add a 20% buffer so we don't run out under contention.
    gasLimit: (gasLimit * 120n) / 100n,
  });
}

/** Mnemonic / private-key flow: sign and broadcast directly. */
export async function disperseEtherWithKey(opts: {
  chainId: ChainId;
  privateKey: string;
  recipients: string[];
  values: bigint[];
}) {
  const provider = getProvider(opts.chainId);
  const address = getDisperseAddress(opts.chainId);
  if (!address) throw new Error(`Disperse contract not deployed on ${opts.chainId}`);
  const wallet = new Wallet(opts.privateKey, provider);
  const c = new Contract(address, DISPERSE_ABI, wallet);
  const value = opts.values.reduce((a, b) => a + b, 0n);
  const tx = await c.disperseEther(opts.recipients, opts.values, { value });
  return tx;
}

/** Convert a human ETH amount to wei. */
export function ethToWei(amount: string): bigint {
  return parseUnits(amount, 18);
}

/** Encode disperseEther calldata + summed value for low-level signers (e.g. Ledger). */
export function encodeDisperseEther(recipients: string[], values: bigint[]): { data: string; value: bigint } {
  if (recipients.length === 0) throw new Error("No recipients");
  if (recipients.length !== values.length) throw new Error("recipients/values length mismatch");
  const iface = new Interface(DISPERSE_ABI);
  const data = iface.encodeFunctionData("disperseEther", [recipients, values]);
  const value = values.reduce((a, b) => a + b, 0n);
  return { data, value };
}

