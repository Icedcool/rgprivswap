"use client";

import { useMemo, useState } from "react";
import { formatEther, isAddress, parseAbi, parseEther, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { ProofView, useProver } from "@/components/academy/Proof";
import { Callout, Empty, Field, Knowledge, Step } from "@/components/academy/ui";
import { hash2, randomField } from "@/lib/academy/crypto";
import { fieldHex } from "@/lib/academy/format";
import { withdrawInput, type Deposit } from "@/lib/academy/prover";
import { useVault } from "@/lib/academy/vault";
import source from "./sources/Pool.sol";
import { useCall, watch, type LevelDef, type WorkspaceProps } from "./kit";

const abi = parseAbi([
  "function deposit(uint256 commitment) payable returns (uint256 index)",
  "function withdraw(uint256[8] proof, uint256 root_, uint256 nullifierHash, address recipient)",
  "function getLeaves() view returns (uint256[])",
  "function leafCount() view returns (uint256)",
  "function root() view returns (uint256)",
  "function isKnownRoot(uint256 candidate) view returns (bool)",
  "function commitments(uint256 commitment) view returns (bool)",
  "function nullifierHashes(uint256 nullifierHash) view returns (bool)",
  "function withdrew(address sender) view returns (bool)",
  "event Deposited(uint256 indexed commitment, uint256 index)",
  "event LeafInserted(uint256 indexed leaf, uint256 index, uint256 root)",
  "event Withdrawn(address recipient, uint256 nullifierHash)",
  "error WrongAmount()",
  "error DuplicateCommitment()",
  "error UnknownRoot()",
  "error AlreadySpent()",
  "error InvalidProof()",
  "error TransferFailed()",
  "error TreeFull()",
]);

export const DENOMINATION = parseEther("0.01");
export const WITHDRAW_SIGNALS = ["root", "nullifierHash", "recipient", "relayer", "fee"];

function Lesson() {
  return (
    <>
      <p>
        You now have every piece of a shielded pool. A deposit puts a commitment in a Merkle tree (level 2). A
        withdrawal publishes a nullifier hash so it cannot happen twice (level 3). A proof replaces the reveal
        that used to connect the two (level 4).
      </p>
      <p>
        The withdrawal circuit states: <em>some leaf under this root is Poseidon(nullifier, secret), and this
        nullifier hash is Poseidon(nullifier, 0), for a nullifier and secret I know</em>. It does the Merkle
        path hashing from level 2 inside the proof, so the leaf and its position are private inputs. The
        contract learns that one of the deposits is being withdrawn and has no way to tell which.
      </p>
      <p>
        Every deposit is the same amount for the same reason. If amounts differed, a withdrawal of 0.0137 ETH
        would point straight at the deposit of 0.0137 ETH. The deposits a withdrawal could belong to are its{" "}
        <em>anonymity set</em>. This pool is shared by the whole class, so yours grows as classmates deposit.
      </p>
    </>
  );
}

function Workspace({ instance, player }: WorkspaceProps) {
  const call = useCall(instance, "Pool", abi);
  const [note, saveNote] = useVault<Deposit>(`pool:${instance}:${player}`);
  const [recipient, setRecipient] = useState("");
  const prover = useProver<{ root: bigint; recipient: Address }>();
  const commitment = note && hash2(note.nullifier, note.secret);
  const nullifierHash = note && hash2(note.nullifier, 0n);

  const { data } = useReadContracts({
    contracts: [
      { address: instance, abi, functionName: "getLeaves" },
      { address: instance, abi, functionName: "nullifierHashes", args: [nullifierHash ?? 0n] },
      { address: instance, abi, functionName: "withdrew", args: [player] },
    ],
  });
  const leaves = useMemo(() => data?.[0].result ?? [], [data]);
  const spent = (!!note && data?.[1].result) ?? false;
  const passed = data?.[2].result ?? false;
  const deposited = commitment !== undefined && leaves.includes(commitment);

  const validRecipient = isAddress(recipient) && recipient.toLowerCase() !== player.toLowerCase();
  const proved = prover.proved;

  return (
    <>
      <Step index={1} title={`Deposit ${formatEther(DENOMINATION)} ETH`} done={deposited}>
        <p>
          This call is fully public: your address, the amount and the commitment. What stays private is which
          withdrawal, later, is yours.
        </p>
        <div className="flex items-center justify-between font-mono text-xs">
          <span className="text-muted">deposits in the pool, the anonymity set</span>
          <span className="text-text-primary">{leaves.length}</span>
        </div>
        <button
          className="btn-primary text-sm"
          disabled={deposited}
          onClick={() => {
            const fresh = note ?? { nullifier: randomField(), secret: randomField() };
            saveNote(fresh);
            call("Deposit into the shared pool", "deposit", [hash2(fresh.nullifier, fresh.secret)], {
              value: DENOMINATION,
              parts: ["wallet", "commitment", "pool", "tree"],
              watch: [watch(instance, abi, "leafCount"), watch(instance, abi, "root")],
            });
          }}
        >
          Generate a note and stage deposit()
        </button>
        {note && (
          <Knowledge
            wallet={
              <>
                <Field label="nullifier" value={fieldHex(note.nullifier)} tone="secret" />
                <Field label="secret" value={fieldHex(note.secret)} tone="secret" />
              </>
            }
            chain={deposited ? <Field label="commitment, a leaf in the tree" value={fieldHex(commitment!)} tone="public" /> : <Empty>nothing yet</Empty>}
          />
        )}
        <Empty>
          The note is the money. It lives in this browser&apos;s storage, and whoever holds those two numbers can
          withdraw the deposit.
        </Empty>
      </Step>

      <Step index={2} title="Prove you own a deposit, for one recipient" done={!!proved || spent} locked={!deposited}>
        <p>
          Enter an address that is not the one you deposited from: a second account in your wallet, or a
          classmate. The recipient is a public signal of the proof. If it were not, anyone who saw your
          transaction waiting to be mined could copy the proof and send the money to themselves.
        </p>
        <input
          className="input-field font-mono text-sm"
          placeholder="0x… recipient address"
          value={recipient}
          onChange={(event) => setRecipient(event.target.value.trim())}
        />
        {recipient && !validRecipient && <Empty>enter a valid address other than your own</Empty>}
        {note && deposited && (
          <button
            className="btn-primary text-sm"
            disabled={!validRecipient || prover.proving || spent}
            onClick={() => {
              const input = withdrawInput(leaves, note, BigInt(recipient));
              prover.run("withdraw", input, { root: input.root, recipient: recipient as Address });
            }}
          >
            Build the withdrawal proof
          </button>
        )}
        <ProofView state={prover.state} signals={WITHDRAW_SIGNALS} />
        {proved && (
          <Empty>
            Not among the public signals: your commitment, its index in the tree, or its siblings.
            The relayer and fee are zero until the next level.
          </Empty>
        )}
      </Step>

      <Step index={3} title="Withdraw" done={spent} locked={!proved}>
        <p>
          The contract checks the root is recent, the nullifier hash is unused and the proof is valid, then pays
          the recipient. Compare this calldata with your deposit: no value appears in both.
        </p>
        {proved && nullifierHash !== undefined && (
          <button
            className="btn-primary text-sm"
            disabled={spent}
            onClick={() =>
              call(
                "Withdraw a deposit without saying which one",
                "withdraw",
                [proved.result.proof, proved.context.root, nullifierHash, proved.context.recipient],
                {
                  parts: ["wallet", "prover", "pool", "verifier", "nullifier"],
                  watch: [watch(instance, abi, "nullifierHashes", [nullifierHash]), watch(instance, abi, "withdrew", [player])],
                }
              )
            }
          >
            Stage withdraw()
          </button>
        )}
        {spent && !passed && <Empty>This note is spent, but not by a withdrawal your wallet sent to another address.</Empty>}
        <Callout title="what still gives you away">
          Open your withdrawal on the explorer and read the From field. You paid the gas, so your depositing
          address is attached to the withdrawal after all. That is also how the Academy can grade this level.
          Sending from the recipient does not help either: a new address has no ETH to pay gas with. The next
          level deals with this.
        </Callout>
      </Step>
    </>
  );
}

export const pool: LevelDef = {
  slug: "pool",
  title: "The pool",
  tagline: "Deposit, then withdraw to a second address with a proof.",
  objective: "Deposit, withdraw to a different address with a proof, then submit.",
  parts: ["wallet", "hash", "commitment", "contract", "tree", "nullifier", "prover", "verifier", "pool"],
  introduces: "pool",
  contract: "Pool",
  abi,
  source,
  shared: true,
  Lesson,
  Workspace,
  takeaway: "The withdrawal named a root, a nullifier hash and a recipient. Nothing in it points at your deposit except the wallet that paid the gas.",
};
