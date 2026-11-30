"use client";

import { useState } from "react";
import { parseAbi, parseEther } from "viem";
import { useReadContract } from "wagmi";
import { Callout, Code, Field, Step } from "@/components/academy/ui";
import source from "./sources/PublicLedger.sol";
import { useCall, watch, type LevelDef, type WorkspaceProps } from "./kit";

const abi = parseAbi([
  "function post(string memo) payable",
  "function memo() view returns (string)",
  "function received() view returns (uint256)",
  "function player() view returns (address)",
  "event MemoPosted(address indexed from, string memo, uint256 value)",
  "error NotPlayer()",
  "error EmptyMemo()",
]);

function Lesson() {
  return (
    <>
      <p>
        Before hiding anything, look at what an ordinary transaction gives away. You will store a short memo in a
        contract and then read back everything the network recorded about it.
      </p>
      <p>
        A transaction is a signed message with a handful of fields: who sent it, which contract it calls, how much
        ETH it carries, and a blob of bytes called calldata that names the function and its arguments. Every node
        keeps all of it, permanently, and anyone can ask for it.
      </p>
    </>
  );
}

function Workspace({ instance, player }: WorkspaceProps) {
  const call = useCall(instance, "PublicLedger", abi);
  const [memo, setMemo] = useState("");
  const [tip, setTip] = useState(false);
  const { data: stored } = useReadContract({ address: instance, abi, functionName: "memo" });

  return (
    <>
      <Step index={1} title="Write to the chain" done={!!stored}>
        <p>Type anything. Treat it as you would a postcard: assume the whole world reads it.</p>
        <input
          className="input-field w-full font-mono text-sm"
          placeholder="a memo for the permanent record"
          value={memo}
          onChange={(event) => setMemo(event.target.value)}
        />
        <label className="flex items-center gap-2 font-mono text-xs">
          <input type="checkbox" checked={tip} onChange={(event) => setTip(event.target.checked)} className="accent-[#00ff9d]" />
          attach 0.0001 ETH, to see the value field in action
        </label>
        <button
          className="btn-primary text-sm"
          disabled={!memo}
          onClick={() =>
            call("Store a memo in your PublicLedger instance", "post", [memo], {
              value: tip ? parseEther("0.0001") : undefined,
              parts: ["wallet", "contract"],
              watch: [watch(instance, abi, "memo"), watch(instance, abi, "received")],
            })
          }
        >
          Stage post()
        </button>
        <p>
          Staging does not send anything. Look at the panel on the right first: your text is sitting in the calldata
          as plain UTF-8 bytes.
        </p>
      </Step>

      <Step index={2} title="Read it back as a stranger" locked={!stored}>
        <p>
          This value was fetched from a public node with no wallet and no permission. Anyone with the contract
          address can run the same query, today or in ten years.
        </p>
        <Field label="memo() read from the chain" value={stored || "…"} tone="public" />
        <Code copy>{`cast call ${instance} "memo()(string)" --rpc-url $SEPOLIA_RPC_URL`}</Code>
        <Callout title="what an observer now knows">
          Your address ({player.slice(0, 8)}…) sent it, when, to which contract, what it said, how much ETH went
          with it, and what you paid in gas. From your address they can list every other transaction you have ever
          made. Each later level removes one item from that list.
        </Callout>
      </Step>
    </>
  );
}

export const publicLedger: LevelDef = {
  slug: "public-ledger",
  title: "A public transaction",
  tagline: "See everything an ordinary call reveals.",
  objective: "Store a memo in your instance, then submit.",
  parts: ["wallet", "contract"],
  introduces: "contract",
  contract: "PublicLedger",
  abi,
  source,
  Lesson,
  Workspace,
  takeaway: "Sender, receiver, amount, arguments and timing are all public by default. Privacy has to be built on top.",
};
