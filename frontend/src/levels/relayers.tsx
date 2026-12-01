"use client";

import { useMemo, useState } from "react";
import { encodeAbiParameters, formatEther, keccak256, parseAbi, zeroAddress, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { useBalance, usePublicClient, useReadContracts } from "wagmi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ProofView, useProver } from "@/components/academy/Proof";
import { Callout, Code, Empty, Field, Knowledge, Step } from "@/components/academy/ui";
import { explorer } from "@/lib/academy/chain";
import { hash2, randomField } from "@/lib/academy/crypto";
import { fieldHex, short } from "@/lib/academy/format";
import { withdrawInput, type Deposit } from "@/lib/academy/prover";
import { useVault } from "@/lib/academy/vault";
import source from "./sources/RelayedPool.sol";
import { useCall, watch, type LevelDef, type WorkspaceProps } from "./kit";
import { DENOMINATION, WITHDRAW_SIGNALS } from "./pool";

const abi = parseAbi([
  "function deposit(uint256 commitment) payable returns (uint256 index)",
  "function withdraw(uint256[8] proof, uint256 root_, uint256 nullifierHash, address recipient, address relayer, uint256 fee)",
  "function claim(address recipient, bytes signature)",
  "function getLeaves() view returns (uint256[])",
  "function leafCount() view returns (uint256)",
  "function root() view returns (uint256)",
  "function isKnownRoot(uint256 candidate) view returns (bool)",
  "function nullifierHashes(uint256 nullifierHash) view returns (bool)",
  "function submitter(address recipient) view returns (address)",
  "function completed(address player) view returns (bool)",
  "event Deposited(uint256 indexed commitment, uint256 index)",
  "event LeafInserted(uint256 indexed leaf, uint256 index, uint256 root)",
  "event Withdrawn(address recipient, uint256 nullifierHash, address indexed relayer, uint256 fee)",
  "event Claimed(address indexed player, address recipient)",
  "error WrongAmount()",
  "error DuplicateCommitment()",
  "error UnknownRoot()",
  "error AlreadySpent()",
  "error FeeTooHigh()",
  "error InvalidProof()",
  "error TransferFailed()",
  "error NotWithdrawnTo()",
  "error NotRelayed()",
  "error WrongSigner()",
  "error TreeFull()",
]);

interface Secrets extends Deposit {
  /** Private key of the address the withdrawal will pay. Generated here, never funded by you. */
  key: Hex;
}

type Relay =
  | { status: "idle" | "sending" }
  | { status: "failed"; error: string }
  | { status: "sent"; hash: Hex };

function Lesson() {
  return (
    <>
      <p>
        Your last withdrawal was private in its contents and public in its sender. Every transaction needs gas,
        gas is paid by an address that already holds ETH, and that ETH came from somewhere traceable. A brand-new
        address is unlinkable and cannot send anything.
      </p>
      <p>
        A <em>relayer</em> breaks the loop. You hand your proof to someone who already has ETH. They submit the
        withdrawal and the pool pays them a fee out of the amount withdrawn. On chain the transaction is from
        the relayer, to the pool, paying an address that has never appeared before.
      </p>
      <p>
        You do not have to trust the relayer with the money. The recipient, the relayer&apos;s address and the fee
        are public signals of the proof, the same binding that stopped front-running in the last level. If the
        relayer changes any of them the proof fails. All it can do is decline to send, and then you take the
        proof elsewhere. It does see your IP address, which is why real wallets reach relayers over Tor or a mixnet.
      </p>
    </>
  );
}

function Workspace({ instance, player }: WorkspaceProps) {
  const call = useCall(instance, "RelayedPool", abi);
  const [secrets, saveSecrets] = useVault<Secrets>(`relayers:${instance}:${player}`);
  const prover = useProver<{ root: bigint; fee: bigint; relayer: Address }>();
  const [relay, setRelay] = useState<Relay>({ status: "idle" });
  const client = usePublicClient();
  const queryClient = useQueryClient();

  const fresh = useMemo(() => secrets && privateKeyToAccount(secrets.key), [secrets]);
  const commitment = secrets && hash2(secrets.nullifier, secrets.secret);
  const nullifierHash = secrets && hash2(secrets.nullifier, 0n);

  const { data } = useReadContracts({
    contracts: [
      { address: instance, abi, functionName: "getLeaves" },
      { address: instance, abi, functionName: "submitter", args: [fresh?.address ?? zeroAddress] },
      { address: instance, abi, functionName: "completed", args: [player] },
    ],
  });
  const leaves = useMemo(() => data?.[0].result ?? [], [data]);
  const relayedBy = fresh && data?.[1].result !== zeroAddress ? data?.[1].result : undefined;
  const completed = data?.[2].result ?? false;
  const deposited = commitment !== undefined && leaves.includes(commitment);
  const { data: balance } = useBalance({ address: fresh?.address });

  const quote = useQuery({
    queryKey: ["relayer"],
    refetchInterval: 30_000,
    queryFn: async (): Promise<{ relayer: Address; fee: bigint } | { error: string }> => {
      const response = await fetch("/api/relay");
      const body = await response.json();
      return response.ok ? { relayer: body.relayer, fee: BigInt(body.fee) } : { error: body.error ?? "The relayer is unavailable." };
    },
  }).data;
  const offer = quote && "fee" in quote ? quote : undefined;
  const affordable = !!offer && offer.fee < DENOMINATION;

  const proved = prover.proved;
  const request = proved &&
    fresh &&
    nullifierHash !== undefined && {
      proof: proved.result.proof.map(fieldHex),
      root: fieldHex(proved.context.root),
      nullifierHash: fieldHex(nullifierHash),
      recipient: fresh.address,
      fee: proved.context.fee.toString(),
    };

  async function sendToRelayer() {
    setRelay({ status: "sending" });
    try {
      const response = await fetch("/api/relay", { method: "POST", body: JSON.stringify(request) });
      const body = await response.json();
      if (!response.ok) return setRelay({ status: "failed", error: body.error ?? "The relayer refused the request." });
      setRelay({ status: "sent", hash: body.hash });
      await client?.waitForTransactionReceipt({ hash: body.hash });
      await queryClient.invalidateQueries();
    } catch {
      setRelay({ status: "failed", error: "The relayer could not be reached." });
    }
  }

  return (
    <>
      <Step index={1} title="Make an address nobody has seen" done={!!fresh}>
        <p>
          A new key pair, generated in this browser. It has no history and no ETH, so it cannot pay for a
          transaction of its own.
        </p>
        {fresh && secrets ? (
          <Knowledge
            wallet={<Field label="private key of the fresh address" value={secrets.key} tone="secret" />}
            chain={
              <>
                <Field label="fresh address" value={fresh.address} tone="public" />
                <Field label="balance" value={`${balance ? formatEther(balance.value) : "0"} ETH`} />
              </>
            }
          />
        ) : (
          <button
            className="btn-primary text-sm"
            onClick={() => saveSecrets({ nullifier: randomField(), secret: randomField(), key: generatePrivateKey() })}
          >
            Generate a fresh address
          </button>
        )}
        {fresh && <Empty>To use what lands there afterwards, import that private key into a wallet.</Empty>}
      </Step>

      <Step index={2} title={`Deposit ${formatEther(DENOMINATION)} ETH`} done={deposited} locked={!secrets}>
        <p>Exactly as before, from your own wallet, into a second pool that pays relayers.</p>
        {secrets && (
          <button
            className="btn-primary text-sm"
            disabled={deposited}
            onClick={() =>
              call("Deposit into the relayed pool", "deposit", [hash2(secrets.nullifier, secrets.secret)], {
                value: DENOMINATION,
                parts: ["wallet", "commitment", "pool", "tree"],
                watch: [watch(instance, abi, "leafCount"), watch(instance, abi, "root")],
              })
            }
          >
            Stage deposit()
          </button>
        )}
      </Step>

      <Step index={3} title="Prove, then hand the proof to a relayer" done={!!relayedBy} locked={!deposited}>
        <p>
          The relayer publishes its address and its price. Both go into the proof, next to your fresh address
          as the recipient.
        </p>
        {offer ? (
          <div className="grid gap-3 rounded-md border border-border p-4 md:grid-cols-2">
            <Field label="relayer" value={offer.relayer} />
            <Field label="fee right now" value={`${formatEther(offer.fee)} ETH of ${formatEther(DENOMINATION)}`} />
          </div>
        ) : (
          <Empty>{quote && "error" in quote ? quote.error : "asking the relayer for a quote…"}</Empty>
        )}
        {offer && !affordable && <Empty>Sepolia gas is too expensive for this pool&apos;s deposit size at the moment. Try again later.</Empty>}
        {secrets && fresh && offer && deposited && (
          <button
            className="btn-primary text-sm"
            disabled={!affordable || prover.proving || !!relayedBy}
            onClick={() => {
              const input = withdrawInput(leaves, secrets, BigInt(fresh.address), BigInt(offer.relayer), offer.fee);
              prover.run("withdraw", input, { root: input.root, fee: offer.fee, relayer: offer.relayer });
              setRelay({ status: "idle" });
            }}
          >
            Build the withdrawal proof
          </button>
        )}
        <ProofView state={prover.state} signals={WITHDRAW_SIGNALS} />
        {request && !relayedBy && (
          <>
            <p>
              This is the whole request. Your wallet is not asked to sign anything and none of it identifies you.
            </p>
            <Code copy>{`POST /api/relay\n${JSON.stringify({ ...request, proof: request.proof.map((word) => short(word, 10, 8)) }, null, 2)}`}</Code>
            <button className="btn-primary text-sm" disabled={relay.status === "sending" || relay.status === "sent"} onClick={sendToRelayer}>
              {relay.status === "sending" ? "Sending…" : relay.status === "sent" ? "Waiting for it to be mined…" : "Send to the relayer"}
            </button>
          </>
        )}
        {relay.status === "failed" && <p className="font-mono text-xs text-alert">{relay.error}</p>}
        {relay.status === "sent" && (
          <a href={explorer.tx(relay.hash)} target="_blank" rel="noreferrer" className="block font-mono text-xs text-signal hover:text-cipher">
            the relayer&apos;s transaction {short(relay.hash, 10, 8)} ↗
          </a>
        )}
        {relayedBy && fresh && (
          <Knowledge
            wallet={<Empty>your wallet sent nothing and signed nothing</Empty>}
            chain={
              <>
                <Field label="transaction from" value={relayedBy} tone="public" />
                <Field label="paid to" value={fresh.address} tone="public" />
                <Field label="its balance now" value={`${balance ? formatEther(balance.value) : "…"} ETH`} tone="public" />
              </>
            }
          />
        )}
      </Step>

      <Step index={4} title="Tell the Academy it was you" done={completed} locked={!relayedBy}>
        <p>
          The withdrawal worked, and for that reason the Academy cannot tell you made it. To be graded you have
          to create the link yourself: the fresh address signs a message naming your wallet, off chain and
          without gas, and you submit the signature.
        </p>
        {secrets && fresh && relayedBy && (
          <button
            className="btn-primary text-sm"
            disabled={completed}
            onClick={async () => {
              const statement = keccak256(encodeAbiParameters([{ type: "address" }, { type: "address" }], [instance, player]));
              const signature = await fresh.signMessage({ message: { raw: statement } });
              call("Present the fresh address's signature naming your wallet", "claim", [fresh.address, signature], {
                parts: ["wallet", "contract"],
                watch: [watch(instance, abi, "completed", [player])],
              });
            }}
          >
            Sign with the fresh key and stage claim()
          </button>
        )}
        <Callout title="you are undoing the privacy on purpose">
          After this call, anyone can see that the fresh address belongs to you. It exists only so a classroom
          can keep score. Notice that the pool could not produce this link and you could: privacy that the
          owner can choose to lift for one audience comes back in the level on disclosure.
        </Callout>
      </Step>
    </>
  );
}

export const relayers: LevelDef = {
  slug: "relayers",
  title: "Relayers",
  tagline: "Withdraw to an address that holds no ETH.",
  objective: "Deposit, have a relayer withdraw to a fresh address, claim it, then submit.",
  parts: ["wallet", "hash", "commitment", "contract", "tree", "nullifier", "prover", "verifier", "pool", "relayer"],
  introduces: "relayer",
  contract: "RelayedPool",
  abi,
  source,
  shared: true,
  Lesson,
  Workspace,
  takeaway: "The withdrawal was sent by the relayer and paid an address with no history. The proof fixed the recipient and the fee, so the relayer could not alter either.",
};
