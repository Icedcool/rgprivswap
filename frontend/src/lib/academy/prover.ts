import { hash2, merklePath, randomField, TREE_DEPTH } from "./crypto";

/** One per file in circuits/src. Each has a verifier contract generated from the same proving key. */
export type Circuit = "preimage" | "withdraw" | "transfer";

export interface Proved {
  /** Points A, B and C flattened to the uint256[8] the level contracts take. */
  proof: bigint[];
  /** The public signals, in the order the circuit declares them. */
  signals: bigint[];
  milliseconds: number;
}

/**
 * Run a circuit on private inputs and produce a Groth16 proof. The witness generator
 * (wasm) and proving key (zkey) are fetched once; the inputs never leave this machine.
 */
export async function prove(circuit: Circuit, input: Record<string, unknown>, base = "/circuits"): Promise<Proved> {
  const { groth16 } = await import("snarkjs");
  const started = performance.now();
  const { proof, publicSignals } = await groth16.fullProve(input, `${base}/${circuit}.wasm`, `${base}/${circuit}.zkey`);
  const { pi_a: a, pi_b: b, pi_c: c } = proof;
  return {
    // The verifier contract expects each coordinate of B with its two halves swapped.
    proof: [a[0], a[1], b[0][1], b[0][0], b[1][1], b[1][0], c[0], c[1]].map(BigInt),
    signals: publicSignals.map(BigInt),
    milliseconds: performance.now() - started,
  };
}

/** A fixed-size deposit, as used from the nullifier level through the relayer level. */
export interface Deposit {
  nullifier: bigint;
  secret: bigint;
}

/** Inputs to withdraw.circom for a deposit that is somewhere in `leaves`. */
export function withdrawInput(leaves: readonly bigint[], deposit: Deposit, recipient: bigint, relayer = 0n, fee = 0n) {
  const index = leaves.indexOf(hash2(deposit.nullifier, deposit.secret));
  const path = merklePath(leaves, index);
  return {
    root: path.root,
    nullifierHash: hash2(deposit.nullifier, 0n),
    recipient,
    relayer,
    fee,
    ...deposit,
    index,
    siblings: path.steps.map((step) => step.sibling),
  };
}

/** A note with a value, as used in the notes level. */
export interface Note extends Deposit {
  amount: bigint;
}

export const lockOf = (note: Deposit) => hash2(note.nullifier, note.secret);
export const commitmentOf = (note: Note) => hash2(note.amount, lockOf(note));
export const nullifierHashOf = (note: Deposit) => hash2(note.nullifier, 0n);
export const freshNote = (amount: bigint): Note => ({ amount, nullifier: randomField(), secret: randomField() });

/**
 * Inputs to transfer.circom. The circuit always takes two inputs and two outputs,
 * so a missing input is filled with a note worth zero that is not in the tree.
 */
export function transferInput(
  leaves: readonly bigint[],
  spend: readonly Note[],
  outputs: readonly [{ amount: bigint; lock: bigint }, { amount: bigint; lock: bigint }],
  publicAmount = 0n,
  recipient = 0n
) {
  const inputs = [...spend, freshNote(0n), freshNote(0n)].slice(0, 2).map((note) => {
    const index = note.amount ? leaves.indexOf(commitmentOf(note)) : 0;
    const siblings = note.amount
      ? merklePath(leaves, index).steps.map((step) => step.sibling)
      : Array<bigint>(TREE_DEPTH).fill(0n);
    return { note, index, siblings };
  });
  return {
    root: merklePath(leaves, 0).root,
    nullifierHashes: inputs.map(({ note }) => nullifierHashOf(note)),
    commitments: outputs.map((output) => hash2(output.amount, output.lock)),
    publicAmount,
    recipient,
    inAmount: inputs.map(({ note }) => note.amount),
    inNullifier: inputs.map(({ note }) => note.nullifier),
    inSecret: inputs.map(({ note }) => note.secret),
    inIndex: inputs.map(({ index }) => index),
    inSiblings: inputs.map(({ siblings }) => siblings),
    outAmount: outputs.map((output) => output.amount),
    outLock: outputs.map((output) => output.lock),
  };
}
