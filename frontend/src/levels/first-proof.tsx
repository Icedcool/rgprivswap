"use client";

import { parseAbi } from "viem";
import { useReadContracts } from "wagmi";
import { ProofView, useProver } from "@/components/academy/Proof";
import { Callout, Empty, Field, Knowledge, Step } from "@/components/academy/ui";
import { hash2, randomField } from "@/lib/academy/crypto";
import { fieldHex } from "@/lib/academy/format";
import { useVault } from "@/lib/academy/vault";
import source from "./sources/ProofOfSecret.sol";
import { useCall, watch, type LevelDef, type WorkspaceProps } from "./kit";

const abi = parseAbi([
  "function commit(uint256 commitment)",
  "function prove(uint256[8] proof)",
  "function commitment() view returns (uint256)",
  "function proven() view returns (bool)",
  "function verifier() view returns (address)",
  "event Committed(uint256 commitment)",
  "event Proven(uint256 commitment)",
  "error NotPlayer()",
  "error AlreadyCommitted()",
  "error NothingCommitted()",
  "error InvalidProof()",
]);

interface Secrets {
  secret: bigint;
  salt: bigint;
}

function Lesson() {
  return (
    <>
      <p>
        Twice now you have shown the chain a secret to prove you knew it: the opening of a commitment, then both
        halves of a note. A <em>zero-knowledge proof</em> removes that step. You run a small program, a{" "}
        <em>circuit</em>, on your secret inputs. Out comes a short proof that the program accepted them. The
        proof convinces anyone and reveals nothing about the inputs.
      </p>
      <p>
        The circuit here is the level 1 check and nothing more: <em>Poseidon(secret, salt) equals the commitment</em>.
        The secret and salt are private inputs. The commitment is a <em>public signal</em>, a value the proof is
        about and that the checker must also be given. The contract passes the proof and the commitment to a{" "}
        <em>verifier</em> contract, which answers yes or no.
      </p>
      <p>
        The proof system is Groth16. A proof is always three elliptic-curve points, 256 bytes, whatever the
        circuit does. Verifying costs about 200,000 gas, also whatever the circuit does.
      </p>
    </>
  );
}

function Workspace({ instance, player }: WorkspaceProps) {
  const call = useCall(instance, "ProofOfSecret", abi);
  const [secrets, saveSecrets] = useVault<Secrets>(`first-proof:${instance}:${player}`);
  const prover = useProver();

  const { data } = useReadContracts({
    contracts: [
      { address: instance, abi, functionName: "commitment" },
      { address: instance, abi, functionName: "proven" },
    ],
  });
  const onChain = data?.[0].result ?? 0n;
  const proven = data?.[1].result ?? false;
  const commitment = secrets && hash2(secrets.secret, secrets.salt);
  const committed = onChain !== 0n && onChain === commitment;
  const proof = prover.proved?.result.proof;

  return (
    <>
      <Step index={1} title="Commit to a secret" done={committed}>
        <p>The same move as level 1. Two random numbers stay in your browser and their hash goes on chain.</p>
        <button
          className="btn-primary text-sm"
          disabled={onChain !== 0n}
          onClick={() => {
            const fresh = secrets ?? { secret: randomField(), salt: randomField() };
            saveSecrets(fresh);
            call("Publish the commitment you will prove you can open", "commit", [hash2(fresh.secret, fresh.salt)], {
              parts: ["wallet", "hash", "commitment", "contract"],
              watch: [watch(instance, abi, "commitment")],
            });
          }}
        >
          Generate a secret and stage commit()
        </button>
        {onChain !== 0n && !committed && (
          <Empty>This instance holds a commitment this browser has no secret for. Ask for a new instance above.</Empty>
        )}
      </Step>

      <Step index={2} title="Build the proof in your browser" done={!!proof || proven} locked={!committed}>
        <p>
          The prover runs the circuit on all three values and keeps two of them to itself. Nothing is sent
          anywhere in this step.
        </p>
        {secrets && commitment !== undefined && (
          <>
            <Knowledge
              wallet={
                <>
                  <Field label="private input: secret" value={fieldHex(secrets.secret)} tone="secret" />
                  <Field label="private input: salt" value={fieldHex(secrets.salt)} tone="secret" />
                </>
              }
              chain={<Field label="commitment, stored in step 1" value={fieldHex(commitment)} tone="public" />}
            />
            <button
              className="btn-primary text-sm"
              disabled={prover.proving}
              onClick={() => prover.run("preimage", { commitment, ...secrets }, undefined)}
            >
              {proof ? "Build it again" : "Build the proof"}
            </button>
            <ProofView state={prover.state} signals={["commitment"]} />
            {proof && (
              <Empty>
                Build it again and compare: the proof differs every time, because the prover mixes in fresh
                randomness. That is part of why it leaks nothing.
              </Empty>
            )}
          </>
        )}
      </Step>

      <Step index={3} title="Send the proof" done={proven} locked={!proof}>
        <p>
          Look at the calldata before you sign: eight words of proof and no secret. The contract supplies the
          commitment from its own storage and asks the verifier.
        </p>
        {proof && (
          <button
            className="btn-primary text-sm"
            onClick={() =>
              call("Prove you can open the commitment without opening it", "prove", [proof], {
                parts: ["wallet", "prover", "contract", "verifier"],
                watch: [watch(instance, abi, "proven")],
              })
            }
          >
            Stage prove()
          </button>
        )}
      </Step>

      <Step index={4} title="Try a forgery" locked={!proof}>
        <p>
          This stages the same call with point A replaced by a different, perfectly valid curve point. The dry
          run comes back <code className="text-cipher">InvalidProof()</code>. Producing three points that pass
          without knowing the secret is the problem the whole system rests on being hard.
        </p>
        {proof && (
          <button
            className="btn-primary text-sm"
            onClick={() =>
              call("Send a proof with one point swapped out", "prove", [[1n, 2n, ...proof.slice(2)]], {
                parts: ["wallet", "contract", "verifier"],
              })
            }
          >
            Stage a forged prove()
          </button>
        )}
        <Callout title="what the verifier trusts">
          The verifier contract has a <em>verification key</em> baked in, produced with the proving key by a
          one-time setup for this exact circuit. Whoever ran the setup could forge proofs if they kept its
          randomness, which is why real systems run it as a ceremony with many participants. This course&apos;s
          setup was run by one machine.
        </Callout>
      </Step>
    </>
  );
}

export const firstProof: LevelDef = {
  slug: "first-proof",
  title: "Your first proof",
  tagline: "Prove you know a secret without sending it.",
  objective: "Commit to a secret, prove you know it, then submit.",
  parts: ["wallet", "hash", "commitment", "contract", "prover", "verifier"],
  introduces: "prover",
  contract: "ProofOfSecret",
  abi,
  source,
  Lesson,
  Workspace,
  takeaway: "The chain checked a 256-byte proof against one public value. The secret and salt never left your browser.",
};
