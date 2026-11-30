"use client";

import { parseAbi } from "viem";
import { useReadContracts } from "wagmi";
import { Callout, Empty, Field, Knowledge, Step } from "@/components/academy/ui";
import { hash2, randomField } from "@/lib/academy/crypto";
import { fieldHex } from "@/lib/academy/format";
import { useVault } from "@/lib/academy/vault";
import source from "./sources/NullifierVault.sol";
import { useCall, watch, type LevelDef, type WorkspaceProps } from "./kit";

const abi = parseAbi([
  "function deposit(uint256 commitment)",
  "function spend(uint256 nullifier, uint256 secret)",
  "function commitments(uint256 commitment) view returns (bool)",
  "function nullifierHashes(uint256 nullifierHash) view returns (bool)",
  "function spends() view returns (uint256)",
  "event Deposited(uint256 commitment)",
  "event Spent(uint256 nullifierHash)",
  "error NotPlayer()",
  "error DuplicateCommitment()",
  "error UnknownCommitment()",
  "error AlreadySpent()",
]);

interface Note {
  nullifier: bigint;
  secret: bigint;
}

function Lesson() {
  return (
    <>
      <p>
        A commitment in a tree proves a deposit exists. It does not stop the owner withdrawing it twice. The
        obvious fix, marking the commitment as spent, would announce which deposit was withdrawn and undo the
        privacy.
      </p>
      <p>
        The answer is a second value. A note is two secrets, a <em>nullifier</em> and a <em>secret</em>. Their hash
        is the commitment, stored at deposit. A hash of the nullifier alone is the <em>nullifier hash</em>,
        published at spend. The contract keeps a list of nullifier hashes it has seen and refuses repeats. To an
        observer the two hashes are unrelated numbers.
      </p>
    </>
  );
}

function Workspace({ instance, player }: WorkspaceProps) {
  const call = useCall(instance, "NullifierVault", abi);
  const [note, saveNote] = useVault<Note>(`nullifier-vault:${instance}:${player}`);
  const commitment = note && hash2(note.nullifier, note.secret);
  const nullifierHash = note && hash2(note.nullifier, 0n);

  const { data } = useReadContracts({
    contracts: [
      { address: instance, abi, functionName: "commitments", args: [commitment ?? 0n] },
      { address: instance, abi, functionName: "nullifierHashes", args: [nullifierHash ?? 0n] },
    ],
    query: { enabled: !!note },
  });
  const deposited = data?.[0].result ?? false;
  const spent = data?.[1].result ?? false;

  const watches = note
    ? [
        watch(instance, abi, "commitments", [commitment!]),
        watch(instance, abi, "nullifierHashes", [nullifierHash!]),
        watch(instance, abi, "spends"),
      ]
    : [];

  return (
    <>
      <Step index={1} title="Create a note and deposit its commitment" done={deposited}>
        <p>Two random numbers are generated in your browser. Only their hash goes on chain.</p>
        <button
          className="btn-primary text-sm"
          disabled={deposited}
          onClick={() => {
            const fresh = note ?? { nullifier: randomField(), secret: randomField() };
            saveNote(fresh);
            call("Record the note's commitment", "deposit", [hash2(fresh.nullifier, fresh.secret)], {
              parts: ["wallet", "hash", "commitment", "contract"],
              watch: [watch(instance, abi, "commitments", [hash2(fresh.nullifier, fresh.secret)])],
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
                <Field label="nullifierHash = Poseidon(nullifier, 0)" value={fieldHex(nullifierHash!)} tone="secret" />
              </>
            }
            chain={
              deposited ? (
                <>
                  <Field label="commitment = Poseidon(nullifier, secret)" value={fieldHex(commitment!)} tone="public" />
                  {spent && <Field label="nullifierHash, now marked spent" value={fieldHex(nullifierHash!)} tone="public" />}
                </>
              ) : (
                <Empty>nothing yet</Empty>
              )
            }
          />
        )}
      </Step>

      <Step index={2} title="Spend the note" done={spent} locked={!deposited}>
        <p>
          The contract rebuilds the commitment from what you send, checks it was deposited, then records the
          nullifier hash. Watch the state panel after it is mined: one mapping entry flips to true.
        </p>
        {note && (
          <button
            className="btn-primary text-sm"
            disabled={spent}
            onClick={() =>
              call("Spend the note by presenting its two secrets", "spend", [note.nullifier, note.secret], {
                parts: ["wallet", "contract", "hash", "nullifier"],
                watch: watches,
              })
            }
          >
            Stage spend()
          </button>
        )}
      </Step>

      <Step index={3} title="Try to spend it again" locked={!spent}>
        <p>
          Stage the identical call. The dry run comes back with the contract&apos;s own error, and there is nothing
          to sign. This single check is what prevents double spending in every shielded pool.
        </p>
        {note && (
          <button
            className="btn-primary text-sm"
            onClick={() =>
              call("Present the same note a second time", "spend", [note.nullifier, note.secret], {
                parts: ["wallet", "contract", "nullifier"],
              })
            }
          >
            Stage spend() again
          </button>
        )}
        <Callout title="what is still missing">
          Look at the calldata of your spend: the nullifier and the secret are both in it, in the clear. Anyone can
          hash them and find your commitment, so this vault links every spend to its deposit. The next level
          replaces the two revealed secrets with a zero-knowledge proof that you know them.
        </Callout>
      </Step>
    </>
  );
}

export const nullifierVault: LevelDef = {
  slug: "nullifier-vault",
  title: "Nullifiers",
  tagline: "Spend once, without pointing at the deposit.",
  objective: "Deposit a note, spend it once, then submit.",
  parts: ["wallet", "hash", "commitment", "contract", "nullifier"],
  introduces: "nullifier",
  contract: "NullifierVault",
  abi,
  source,
  Lesson,
  Workspace,
  takeaway: "Deposit publishes Poseidon(nullifier, secret). Spend publishes Poseidon(nullifier, 0). A repeat is rejected.",
};
