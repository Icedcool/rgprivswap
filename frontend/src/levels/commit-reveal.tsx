"use client";

import { useMemo, useState } from "react";
import { parseAbi } from "viem";
import { useReadContracts } from "wagmi";
import { Callout, Empty, Field, Knowledge, Step } from "@/components/academy/ui";
import { hash2, randomField } from "@/lib/academy/crypto";
import { fieldHex } from "@/lib/academy/format";
import { useVault } from "@/lib/academy/vault";
import source from "./sources/CommitReveal.sol";
import { useCall, watch, type LevelDef, type WorkspaceProps } from "./kit";

const abi = parseAbi([
  "function commit(uint256 commitment)",
  "function open(uint256 value, uint256 salt)",
  "function commitment() view returns (uint256)",
  "function opened() view returns (bool)",
  "function openedValue() view returns (uint256)",
  "event Committed(uint256 commitment)",
  "event Opened(uint256 value, uint256 salt)",
  "error NotPlayer()",
  "error AlreadyCommitted()",
  "error NothingCommitted()",
  "error WrongOpening()",
]);

interface Secrets {
  value: bigint;
  salt: bigint;
}

function Lesson() {
  return (
    <>
      <p>
        A commitment lets you put a value on chain without showing it. You publish a hash of the value now and
        reveal the value later. Two properties make this useful. It is <em>hiding</em>: the hash tells an observer
        nothing. It is <em>binding</em>: you cannot later open it to a different value.
      </p>
      <p>
        Hashing the value alone is not hiding, because anyone could hash every likely value and compare. So you
        mix in a large random number, the salt. The hash here is Poseidon, which is built to be cheap inside
        zero-knowledge proofs. Every later level uses it.
      </p>
    </>
  );
}

function Workspace({ instance, player }: WorkspaceProps) {
  const call = useCall(instance, "CommitReveal", abi);
  const [secrets, saveSecrets] = useVault<Secrets>(`commit-reveal:${instance}:${player}`);
  const [draft, setDraft] = useState("42");
  const [salt, setSalt] = useState(randomField);

  const { data } = useReadContracts({
    contracts: [
      { address: instance, abi, functionName: "commitment" },
      { address: instance, abi, functionName: "opened" },
    ],
  });
  const onChain = data?.[0].result ?? 0n;
  const opened = data?.[1].result ?? false;
  const committed = onChain !== 0n;

  const value = /^\d+$/.test(draft) ? BigInt(draft) : 0n;
  const preview = useMemo(() => hash2(value, salt), [value, salt]);
  const watches = [watch(instance, abi, "commitment"), watch(instance, abi, "opened")];

  return (
    <>
      <Step index={1} title="Compute a commitment in your browser" done={committed}>
        <p>
          Pick a number, such as a sealed bid. Change it by one and watch the whole hash change. Nothing here has
          touched the network yet.
        </p>
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <input
            className="input-field font-mono text-sm"
            inputMode="numeric"
            value={draft}
            disabled={committed}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button className="btn-primary text-sm" disabled={committed} onClick={() => setSalt(randomField())}>
            New salt
          </button>
        </div>
        <div className="space-y-3 rounded-md border border-border bg-void/60 p-4">
          <Field label="value (secret)" value={value.toString()} tone="secret" />
          <Field label="salt (secret, random)" value={fieldHex(salt)} tone="secret" />
          <Field label="commitment = Poseidon(value, salt)" value={fieldHex(preview)} tone="public" />
        </div>
      </Step>

      <Step index={2} title="Publish only the commitment" done={committed}>
        <p>The call carries one argument: the hash. The value and salt stay in this browser.</p>
        <button
          className="btn-primary text-sm"
          disabled={committed}
          onClick={() => {
            saveSecrets({ value, salt });
            call("Publish the commitment. The value and salt are not in this call.", "commit", [preview], {
              parts: ["wallet", "hash", "commitment", "contract"],
              watch: watches,
            });
          }}
        >
          Stage commit()
        </button>
        {committed && (
          <Knowledge
            wallet={
              secrets ? (
                <>
                  <Field label="value" value={secrets.value.toString()} tone="secret" />
                  <Field label="salt" value={fieldHex(secrets.salt)} tone="secret" />
                </>
              ) : (
                <Empty>The secrets for this instance are not in this browser. Get a new instance to start over.</Empty>
              )
            }
            chain={<Field label="commitment()" value={fieldHex(onChain)} tone="public" />}
          />
        )}
      </Step>

      <Step index={3} title="Try to cheat, then open honestly" done={opened} locked={!committed || !secrets}>
        <p>
          First stage an opening with a different value. The dry run shows the contract recomputing the hash and
          refusing. That is binding. Then open with the real value.
        </p>
        {secrets && (
          <div className="flex flex-wrap gap-3">
            <button
              className="btn-primary text-sm"
              onClick={() =>
                call("Claim the committed value was one higher than it was", "open", [secrets.value + 1n, secrets.salt], {
                  parts: ["wallet", "contract", "hash"],
                })
              }
            >
              Stage a false opening
            </button>
            <button
              className="btn-primary text-sm"
              disabled={opened}
              onClick={() =>
                call("Reveal the value and salt so the contract can check them", "open", [secrets.value, secrets.salt], {
                  parts: ["wallet", "contract", "hash"],
                  watch: [...watches, watch(instance, abi, "openedValue")],
                })
              }
            >
              Stage open()
            </button>
          </div>
        )}
        <Callout title="notice">
          Opening made the value public. A commitment on its own only delays disclosure. To use a committed value
          without ever opening it, you need a zero-knowledge proof about it, which is where this course is heading.
        </Callout>
      </Step>
    </>
  );
}

export const commitReveal: LevelDef = {
  slug: "commit-reveal",
  title: "Hashes and commitments",
  tagline: "Put a value on chain without showing it.",
  objective: "Commit to a value, open it correctly, then submit.",
  parts: ["wallet", "hash", "commitment", "contract"],
  introduces: "commitment",
  contract: "CommitReveal",
  abi,
  source,
  Lesson,
  Workspace,
  takeaway: "commitment = Poseidon(value, salt). Hiding comes from the salt, binding from the hash.",
};
