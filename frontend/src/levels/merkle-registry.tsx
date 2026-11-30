"use client";

import { useMemo } from "react";
import { parseAbi } from "viem";
import { useReadContracts } from "wagmi";
import { Callout, Empty, Field, Step } from "@/components/academy/ui";
import { hash2, merklePath, randomField, TREE_DEPTH, type MerklePath } from "@/lib/academy/crypto";
import { fieldHex, short } from "@/lib/academy/format";
import { useVault } from "@/lib/academy/vault";
import source from "./sources/MerkleRegistry.sol";
import { useCall, watch, type LevelDef, type WorkspaceProps } from "./kit";

const abi = parseAbi([
  "function insert(uint256 leaf) returns (uint256 index)",
  "function proveMembership(uint256 leaf, uint256 index, uint256[] siblings)",
  "function getLeaves() view returns (uint256[])",
  "function leafCount() view returns (uint256)",
  "function root() view returns (uint256)",
  "function isKnownRoot(uint256 candidate) view returns (bool)",
  "function proven(address prover) view returns (bool)",
  "event LeafInserted(uint256 indexed leaf, uint256 index, uint256 root)",
  "event MembershipProven(address indexed prover, uint256 leaf, uint256 root)",
  "error ZeroLeaf()",
  "error DuplicateLeaf()",
  "error NotYourLeaf()",
  "error WrongPathLength()",
  "error UnknownRoot()",
  "error TreeFull()",
]);

function Lesson() {
  return (
    <>
      <p>
        A pool holds thousands of commitments. To spend one you must show it is in the pool, and checking a list of
        thousands on chain would cost far too much. A Merkle tree fixes that. Hash the leaves in pairs, hash those
        results in pairs, and continue until one value is left: the root.
      </p>
      <p>
        To prove a leaf is in the tree you supply one sibling hash per level. The verifier hashes its way up and
        compares the result with the root. This tree has {TREE_DEPTH} levels, so it holds {1 << TREE_DEPTH} leaves
        and a proof is always {TREE_DEPTH} hashes.
      </p>
      <p>
        The tree in this level is shared. Your classmates&apos; leaves are in it too, and the root changes every time
        one of them inserts.
      </p>
    </>
  );
}

/** The route from a leaf to the root, drawn from the root down. */
function PathView({ path, onChainRoot }: { path: MerklePath; onChainRoot: bigint }) {
  const matches = path.root === onChainRoot;
  const cell = "flex-1 rounded border px-2 py-1.5 font-mono text-[11px]";

  return (
    <div className="rounded-md border border-border bg-void/60 p-4">
      <div className="mb-3 flex items-center justify-between font-mono text-xs">
        <span className="text-cipher">root {short(fieldHex(path.root), 10, 8)}</span>
        <span className={matches ? "text-cipher" : "text-alert"}>
          {matches ? "✓ equals root() on chain" : "a newer leaf moved the root; yours is still in the history"}
        </span>
      </div>
      <div className="space-y-1.5">
        {[...path.steps].reverse().map((step, reversed) => {
          const height = path.steps.length - 1 - reversed;
          const mine = (
            <div className={`${cell} border-cipher/40 bg-cipher/[0.06] text-cipher`}>
              {height === 0 ? "your leaf " : ""}
              {short(fieldHex(step.node), 8, 6)}
            </div>
          );
          const sibling = (
            <div className={`${cell} ${step.siblingIsEmpty ? "border-dashed border-border text-muted" : "border-signal/30 text-signal"}`}>
              {step.siblingIsEmpty ? "empty subtree" : short(fieldHex(step.sibling), 8, 6)}
            </div>
          );
          return (
            <div key={height} className="flex items-center gap-1.5">
              <span className="w-6 shrink-0 font-mono text-[10px] text-muted">h{height}</span>
              {step.nodeIsRight ? sibling : mine}
              {step.nodeIsRight ? mine : sibling}
            </div>
          );
        })}
      </div>
      <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted">
        Read upward. Each row is hashed left-then-right, Poseidon(left, right), to make the green node in the row
        above. Blue cells are the siblings you must supply. Dashed cells are empty positions with a fixed value.
      </p>
    </div>
  );
}

function Workspace({ instance, player }: WorkspaceProps) {
  const call = useCall(instance, "MerkleRegistry", abi);
  const [leaf, saveLeaf] = useVault<bigint>(`merkle-registry:${instance}:${player}`);

  const { data } = useReadContracts({
    contracts: [
      { address: instance, abi, functionName: "getLeaves" },
      { address: instance, abi, functionName: "root" },
      { address: instance, abi, functionName: "proven", args: [player] },
    ],
  });
  const leaves = useMemo(() => data?.[0].result ?? [], [data]);
  const onChainRoot = data?.[1].result ?? 0n;
  const proven = data?.[2].result ?? false;

  const index = leaf === undefined ? -1 : leaves.indexOf(leaf);
  const inserted = index >= 0;
  const path = useMemo(() => (inserted ? merklePath(leaves, index) : undefined), [inserted, leaves, index]);

  return (
    <>
      <Step index={1} title="Add a leaf to the shared tree" done={inserted}>
        <p>
          Your leaf is a commitment to two random secrets, the same shape a deposit note has in a real pool.
          Inserting costs more gas than earlier calls because the contract recomputes {TREE_DEPTH} hashes on the way
          to a new root.
        </p>
        <div className="flex items-center justify-between font-mono text-xs">
          <span className="text-muted">leaves in the tree right now</span>
          <span className="text-text-primary">
            {leaves.length} / {1 << TREE_DEPTH}
          </span>
        </div>
        <button
          className="btn-primary text-sm"
          disabled={inserted}
          onClick={() => {
            const commitment = hash2(randomField(), randomField());
            saveLeaf(commitment);
            call("Append your commitment as the next leaf", "insert", [commitment], {
              parts: ["wallet", "commitment", "contract", "tree"],
              watch: [watch(instance, abi, "leafCount"), watch(instance, abi, "root")],
            });
          }}
        >
          Generate a leaf and stage insert()
        </button>
        {leaf !== undefined && <Field label="your leaf" value={fieldHex(leaf)} tone="public" />}
      </Step>

      <Step index={2} title="Find your path" done={inserted} locked={!inserted}>
        <p>
          The browser fetched every leaf with <code className="text-cipher">getLeaves()</code>, rebuilt the tree
          locally, and extracted the siblings beside your route to the root. You are leaf #{index}.
        </p>
        {path ? <PathView path={path} onChainRoot={onChainRoot} /> : <Empty>insert a leaf first</Empty>}
      </Step>

      <Step index={3} title="Prove membership on chain" done={proven} locked={!path}>
        <p>
          Send the leaf, its index, and the {TREE_DEPTH} siblings. The contract hashes upward and checks the result
          against its recent roots. It keeps the last 30, so your proof still works if someone inserts before your
          transaction lands.
        </p>
        {path && leaf !== undefined && (
          <button
            className="btn-primary text-sm"
            disabled={proven}
            onClick={() =>
              call(
                "Give the contract your leaf and its siblings so it can recompute the root",
                "proveMembership",
                [leaf, BigInt(index), path.steps.map((step) => step.sibling)],
                {
                  parts: ["wallet", "tree", "contract"],
                  watch: [watch(instance, abi, "proven", [player]), watch(instance, abi, "isKnownRoot", [path.root])],
                }
              )
            }
          >
            Stage proveMembership()
          </button>
        )}
        <Callout title="notice">
          This proof names your leaf and its index, so everyone can see which leaf you own. A zero-knowledge proof
          runs this same hashing privately and reveals only that some leaf under the root is yours.
        </Callout>
      </Step>
    </>
  );
}

export const merkleRegistry: LevelDef = {
  slug: "merkle-registry",
  title: "Merkle trees",
  tagline: "One root that stands for every deposit.",
  objective: "Insert a leaf, prove it is in the tree, then submit.",
  parts: ["wallet", "hash", "commitment", "contract", "tree"],
  introduces: "tree",
  contract: "MerkleRegistry",
  abi,
  source,
  shared: true,
  Lesson,
  Workspace,
  takeaway: "A membership proof is one sibling per level. The contract only needs to store the root.",
};
