import { poseidon2 } from "poseidon-lite/poseidon2";

/** Poseidon over the BN254 scalar field, identical to PoseidonT3.sol on chain. */
export const hash2 = (a: bigint, b: bigint): bigint => poseidon2([a, b]);

/** A uniformly random 248-bit value, which always fits inside the field. */
export function randomField(): bigint {
  const bytes = crypto.getRandomValues(new Uint8Array(31));
  return BigInt("0x" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""));
}

export const TREE_DEPTH = 10;

export interface MerklePath {
  index: number;
  root: bigint;
  /** One entry per height, leaf level first. */
  steps: { node: bigint; sibling: bigint; siblingIsEmpty: boolean; nodeIsRight: boolean }[];
}

/**
 * Rebuild the tree from its leaves and return the path for one of them. Empty
 * positions hold the "zero" value for their height, exactly as MerkleTree.sol does.
 */
export function merklePath(leaves: readonly bigint[], index: number, depth = TREE_DEPTH): MerklePath {
  let layer = [...leaves];
  let zero = 0n;
  let position = index;
  const steps: MerklePath["steps"] = [];

  for (let height = 0; height < depth; height++) {
    const siblingIndex = position ^ 1;
    const siblingIsEmpty = siblingIndex >= layer.length;
    steps.push({
      node: layer[position],
      sibling: siblingIsEmpty ? zero : layer[siblingIndex],
      siblingIsEmpty,
      nodeIsRight: (position & 1) === 1,
    });

    const next: bigint[] = [];
    for (let i = 0; i < layer.length; i += 2) {
      next.push(hash2(layer[i], i + 1 < layer.length ? layer[i + 1] : zero));
    }
    layer = next;
    zero = hash2(zero, zero);
    position >>= 1;
  }

  return { index, root: layer[0], steps };
}
