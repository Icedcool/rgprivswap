"use client";

import { useMemo, useState } from "react";
import { formatEther, parseAbi, parseEther, zeroAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { ProofView, useProver } from "@/components/academy/Proof";
import { Callout, Empty, Field, Step } from "@/components/academy/ui";
import { randomField } from "@/lib/academy/crypto";
import { fieldHex, short } from "@/lib/academy/format";
import { commitmentOf, freshNote, lockOf, nullifierHashOf, transferInput, type Deposit, type Note } from "@/lib/academy/prover";
import { useVault } from "@/lib/academy/vault";
import source from "./sources/NotePool.sol";
import { useCall, watch, type LevelDef, type WorkspaceProps } from "./kit";

const abi = parseAbi([
  "function deposit(uint256 lock) payable returns (uint256 index)",
  "function transact(uint256[8] proof, uint256 root_, uint256[2] nullifierHashes_, uint256[2] commitments, uint256 publicAmount, address recipient)",
  "function getLeaves() view returns (uint256[])",
  "function leafCount() view returns (uint256)",
  "function root() view returns (uint256)",
  "function isKnownRoot(uint256 candidate) view returns (bool)",
  "function nullifierHashes(uint256 nullifierHash) view returns (bool)",
  "function transfers(address sender) view returns (uint256)",
  "event Deposited(uint256 indexed commitment, uint256 amount, uint256 index)",
  "event LeafInserted(uint256 indexed leaf, uint256 index, uint256 root)",
  "event Transacted(uint256[2] nullifierHashes, uint256[2] commitments, uint256 publicAmount, address recipient)",
  "error NothingDeposited()",
  "error UnknownRoot()",
  "error AlreadySpent()",
  "error InvalidProof()",
  "error TransferFailed()",
  "error TreeFull()",
]);

const DEPOSIT = parseEther("0.003");
const SIGNALS = ["root", "nullifierHashes[0]", "nullifierHashes[1]", "commitments[0]", "commitments[1]", "publicAmount", "recipient"];

/** Everything a staged transact() call needs besides the proof. */
interface Transaction {
  root: bigint;
  nullifierHashes: bigint[];
  commitments: bigint[];
  publicAmount: bigint;
  recipient: Address;
}

const toWei = (text: string) => {
  try {
    return parseEther(text);
  } catch {
    return undefined;
  }
};

/** The fewest notes, at most two, that cover an amount. */
function select(notes: readonly Note[], amount: bigint): Note[] | undefined {
  const ascending = [...notes].sort((a, b) => (a.amount < b.amount ? -1 : 1));
  const single = ascending.find((note) => note.amount >= amount);
  if (single) return [single];
  const pair = ascending.slice(-2);
  return pair.length === 2 && pair[0].amount + pair[1].amount >= amount ? pair : undefined;
}

function Lesson() {
  return (
    <>
      <p>
        The pool so far has one move: put a fixed amount in, take the same amount out. To pay someone 0.001 ETH
        from a 0.003 ETH deposit without leaving the pool, a note needs a <em>value</em>, and a transaction needs
        to turn old notes into new ones.
      </p>
      <p>
        A note here is three numbers. The nullifier and secret hash to a <em>lock</em>, and the commitment is{" "}
        <em>Poseidon(amount, lock)</em>. One transaction spends up to two notes and creates two: typically a
        payment and your change, the way cash works. The circuit proves the inputs exist and are yours, and
        that <em>amounts in = amounts out + anything leaving the pool</em>. The chain sees two nullifier hashes
        and two new commitments. It does not see an amount, which note paid whom, or which output is the change.
      </p>
      <p>
        To pay someone you only need their lock. They generate a nullifier and secret, send you the hash, and
        you build a commitment around it that only they can spend. The circuit also checks each output fits in
        96 bits. Field arithmetic wraps around, so without that check a huge output would act as a negative
        number and let the sum balance while creating money.
      </p>
    </>
  );
}

function Workspace({ instance, player }: WorkspaceProps) {
  const call = useCall(instance, "NotePool", abi);
  const [stored, saveNotes] = useVault<Note[]>(`notes:${instance}:${player}`);
  const [receiving, saveReceiving] = useVault<Deposit>(`notes-lock:${instance}:${player}`);
  const notes = useMemo(() => stored ?? [], [stored]);
  const [payText, setPayText] = useState("0.001");
  const [payeeText, setPayeeText] = useState("");
  const [receivedText, setReceivedText] = useState("");
  const payment = useProver<Transaction>();
  const cashOut = useProver<Transaction>();

  const { data } = useReadContracts({
    contracts: [
      { address: instance, abi, functionName: "getLeaves" },
      { address: instance, abi, functionName: "transfers", args: [player] },
    ],
  });
  const leaves = useMemo(() => data?.[0].result ?? [], [data]);
  const transferred = (data?.[1].result ?? 0n) > 0n;
  const { data: spentFlags } = useReadContracts({
    contracts: notes.map((note) => ({ address: instance, abi, functionName: "nullifierHashes" as const, args: [nullifierHashOf(note)] as const })),
  });

  // A note counts once its commitment is in the tree. One that never got mined is ignored.
  const onChain = notes
    .map((note, index) => ({ note, commitment: commitmentOf(note), spent: spentFlags?.[index]?.result === true }))
    .filter((entry) => leaves.includes(entry.commitment));
  const spendable = onChain.filter((entry) => !entry.spent).map((entry) => entry.note);
  const balance = spendable.reduce((sum, note) => sum + note.amount, 0n);

  const pay = toWei(payText);
  const payee = /^(0x[0-9a-fA-F]+|\d+)$/.test(payeeText) ? BigInt(payeeText) : undefined;
  const funding = pay !== undefined && pay > 0n ? select(spendable, pay) : undefined;
  const joined = spendable.slice(0, 2);

  const received = toWei(receivedText);
  const incoming = receiving && received !== undefined && { ...receiving, amount: received };
  const incomingFound = !!incoming && leaves.includes(commitmentOf(incoming));

  function build(prover: typeof payment, spend: Note[], outputs: Parameters<typeof transferInput>[2], publicAmount: bigint, recipient: Address) {
    const input = transferInput(leaves, spend, outputs, publicAmount, BigInt(recipient));
    const { root, nullifierHashes, commitments } = input;
    prover.run("transfer", input, { root, nullifierHashes, commitments, publicAmount, recipient });
  }

  const stage = (title: string, { result, context }: NonNullable<typeof payment.proved>) =>
    call(
      title,
      "transact",
      [result.proof, context.root, context.nullifierHashes, context.commitments, context.publicAmount, context.recipient],
      {
        parts: ["wallet", "prover", "pool", "verifier", "nullifier", "tree"],
        watch: [
          watch(instance, abi, "nullifierHashes", [context.nullifierHashes[0]]),
          watch(instance, abi, "leafCount"),
          watch(instance, abi, "transfers", [player]),
        ],
      }
    );

  return (
    <>
      <Step index={1} title={`Deposit ${formatEther(DEPOSIT)} ETH as one note`} done={onChain.length > 0}>
        <p>
          You send the pool a lock. Money entering is visible anyway, so the contract reads the amount from the
          transaction and builds the commitment itself.
        </p>
        <button
          className="btn-primary text-sm"
          onClick={() => {
            const note = freshNote(DEPOSIT);
            saveNotes([...notes, note]);
            call("Deposit a note with a value", "deposit", [lockOf(note)], {
              value: DEPOSIT,
              parts: ["wallet", "commitment", "pool", "tree"],
              watch: [watch(instance, abi, "leafCount"), watch(instance, abi, "root")],
            });
          }}
        >
          Generate a note and stage deposit()
        </button>
        <div className="overflow-hidden rounded-md border border-border">
          <div className="flex items-center justify-between border-b border-border bg-alert/[0.03] px-4 py-2 font-mono text-[10px] uppercase tracking-widest">
            <span className="text-alert">your notes, known only to this browser</span>
            <span className="text-text-primary">spendable {formatEther(balance)} ETH</span>
          </div>
          {onChain.length === 0 && <div className="px-4 py-3"><Empty>none yet</Empty></div>}
          {onChain.map(({ note, commitment, spent }) => (
            <div key={commitment.toString()} className={`flex items-center justify-between px-4 py-2 font-mono text-xs ${spent ? "text-muted line-through" : "text-text-primary"}`}>
              <span>{formatEther(note.amount)} ETH</span>
              <span className="text-muted">leaf #{leaves.indexOf(commitment)} · {short(fieldHex(commitment), 8, 6)}</span>
            </div>
          ))}
        </div>
        <Empty>
          The pool has no balance for you anywhere. Your balance is the sum of the notes you can open, and only
          you can add it up.
        </Empty>
      </Step>

      <Step index={2} title="Pay from the note, privately" done={transferred} locked={onChain.length === 0}>
        <p>
          Choose an amount. The proof spends a note that covers it and creates two: the payment, and the change
          back to you. Leave the lock empty to pay yourself, or paste a classmate&apos;s receiving lock.
        </p>
        <div className="grid gap-3 md:grid-cols-[8rem_1fr]">
          <input className="input-field font-mono text-sm" inputMode="decimal" value={payText} onChange={(event) => setPayText(event.target.value.trim())} />
          <input
            className="input-field font-mono text-sm"
            placeholder="payee's lock (optional)"
            value={payeeText}
            onChange={(event) => setPayeeText(event.target.value.trim())}
          />
        </div>
        {!funding && spendable.length > 0 && <Empty>no one or two of your notes cover that amount</Empty>}
        {payeeText && payee === undefined && <Empty>a lock is one number, in hex or decimal</Empty>}
        <button
          className="btn-primary text-sm"
          disabled={!funding || payment.proving || (!!payeeText && payee === undefined)}
          onClick={() => {
            if (!funding || pay === undefined) return;
            const total = funding.reduce((sum, note) => sum + note.amount, 0n);
            const [paid, change] = [freshNote(pay), freshNote(total - pay)];
            // Outputs are saved before the proof exists so a reload cannot lose them.
            saveNotes([...notes, ...(payee === undefined ? [paid] : []), change]);
            build(payment, funding, [{ amount: pay, lock: payee ?? lockOf(paid) }, { amount: change.amount, lock: lockOf(change) }], 0n, zeroAddress);
          }}
        >
          Build the transfer proof
        </button>
        <ProofView state={payment.state} signals={SIGNALS} />
        {payment.proved && (
          <button className="btn-primary text-sm" onClick={() => stage("Spend notes and create new ones, with no amount shown", payment.proved!)}>
            Stage transact()
          </button>
        )}
        <Callout title="one real input, one dummy">
          The circuit always takes two inputs. When one note is enough, the second slot holds a made-up note
          worth zero, which the circuit excuses from the tree check. Its nullifier hash is published like a real
          one, so an observer cannot tell a one-note spend from a two-note spend.
        </Callout>
      </Step>

      <Step index={3} title="Join your notes and cash out" locked={!transferred}>
        <p>
          The same circuit run the other way: up to two of your notes go in, both outputs are worth zero, and
          the whole value leaves as a public amount. This is the only place a number is visible again.
        </p>
        <button
          className="btn-primary text-sm"
          disabled={joined.length === 0 || cashOut.proving}
          onClick={() =>
            build(
              cashOut,
              joined,
              [{ amount: 0n, lock: randomField() }, { amount: 0n, lock: randomField() }],
              joined.reduce((sum, note) => sum + note.amount, 0n),
              player
            )
          }
        >
          Build a proof paying {formatEther(joined.reduce((sum, note) => sum + note.amount, 0n))} ETH to your wallet
        </button>
        <ProofView state={cashOut.state} signals={SIGNALS} />
        {cashOut.proved && (
          <button className="btn-primary text-sm" onClick={() => stage("Spend your notes and withdraw their total", cashOut.proved!)}>
            Stage transact()
          </button>
        )}
      </Step>

      <Step index="+" title="Optional: get paid by a classmate">
        <p>
          Give a classmate your receiving lock. After they pay, they tell you the amount, and you look for{" "}
          <code className="text-cipher">Poseidon(amount, lock)</code> among the leaves.
        </p>
        {receiving ? (
          <Field label="your receiving lock" value={fieldHex(lockOf(receiving))} tone="public" />
        ) : (
          <button className="btn-primary text-sm" onClick={() => saveReceiving({ nullifier: randomField(), secret: randomField() })}>
            Create a receiving lock
          </button>
        )}
        {receiving && (
          <div className="grid gap-3 md:grid-cols-[1fr_auto]">
            <input
              className="input-field font-mono text-sm"
              inputMode="decimal"
              placeholder="amount they sent, in ETH"
              value={receivedText}
              onChange={(event) => setReceivedText(event.target.value.trim())}
            />
            <button
              className="btn-primary text-sm"
              disabled={!incomingFound || notes.some((note) => incoming && commitmentOf(note) === commitmentOf(incoming))}
              onClick={() => incoming && saveNotes([...notes, incoming])}
            >
              {incomingFound ? "Add it to my notes" : "Not in the tree"}
            </button>
          </div>
        )}
        <Callout title="what is still awkward">
          The payee had to hand over a lock first and be told the amount afterwards, both outside the chain, and
          a lock should be used once. Real systems give each person a long-lived key, encrypt the note&apos;s
          details to it, and publish the ciphertext with the transaction so the payee&apos;s wallet can find it
          by scanning. That is the level on keys and scanning.
        </Callout>
      </Step>
    </>
  );
}

export const notePool: LevelDef = {
  slug: "notes",
  title: "Notes",
  tagline: "Private transfers with values and change.",
  objective: "Deposit a note, make a private transfer from it, then submit.",
  parts: ["wallet", "hash", "commitment", "contract", "tree", "nullifier", "prover", "verifier", "pool"],
  contract: "NotePool",
  abi,
  source,
  shared: true,
  Lesson,
  Workspace,
  takeaway: "Two nullifier hashes in, two commitments out, and a proof that the amounts balance. The amounts themselves were never published.",
};
