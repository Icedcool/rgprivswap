"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useAccount, usePublicClient, useWriteContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import {
  BaseError,
  ContractFunctionRevertedError,
  parseEventLogs,
  type Abi,
  type Address,
  type Hex,
  type Transaction,
  type TransactionReceipt,
} from "viem";
import { academyAbi } from "./chain";
import { dissect, type Dissection } from "./calldata";
import { formatValue } from "./format";
import type { PartId } from "./parts";

/** A view call read before and after the transaction, to show what it changed. */
export interface Watch {
  label: string;
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
}

export interface CallRequest {
  /** Plain-language description of what this call does. */
  title: string;
  contract: string;
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
  value?: bigint;
  watch?: Watch[];
  /** Pieces of the system this call travels through, in order. */
  parts?: PartId[];
  onMined?: (receipt: TransactionReceipt) => void;
}

export type Phase = "preview" | "signing" | "pending" | "mined" | "reverted";

export interface DecodedEvent {
  name: string;
  address: Address;
  args: Record<string, unknown>;
}

export interface Trace {
  id: number;
  request: CallRequest;
  dissection: Dissection;
  phase: Phase;
  simulation?: { ok: true; result: unknown } | { ok: false; reason: string };
  before?: string[];
  after?: string[];
  hash?: Hex;
  receipt?: TransactionReceipt;
  transaction?: Transaction;
  events?: DecodedEvent[];
  error?: string;
}

interface Inspector {
  traces: Trace[];
  active?: Trace;
  /** Stage a call: encode it, dry-run it, and show it. Nothing is sent yet. */
  propose: (request: CallRequest) => void;
  /** Ask the wallet to sign and broadcast the staged call. */
  send: (id: number) => Promise<void>;
  select: (id: number) => void;
}

const InspectorContext = createContext<Inspector | null>(null);

/** Turn a viem error into the contract's own revert name where there is one. */
function describeError(error: unknown): string {
  if (!(error instanceof BaseError)) return String(error);
  const revert = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
  if (revert instanceof ContractFunctionRevertedError) {
    const name = revert.data?.errorName ?? revert.reason;
    if (name) return `${name}(${(revert.data?.args ?? []).map(formatValue).join(", ")})`;
  }
  return error.shortMessage;
}

export function InspectorProvider({ children }: { children: ReactNode }) {
  const { address: account } = useAccount();
  const client = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const queryClient = useQueryClient();
  const [traces, setTraces] = useState<Trace[]>([]);
  const [activeId, setActiveId] = useState<number>();
  const nextId = useRef(1);

  const patch = useCallback((id: number, changes: Partial<Trace>) => {
    setTraces((all) => all.map((trace) => (trace.id === id ? { ...trace, ...changes } : trace)));
  }, []);

  const readWatches = useCallback(
    async (watch: Watch[] = []) =>
      Promise.all(
        watch.map((entry) =>
          client!
            .readContract(entry as never)
            .then(formatValue)
            .catch(() => "unreadable")
        )
      ),
    [client]
  );

  const propose = useCallback(
    (request: CallRequest) => {
      if (!client) return;
      const id = nextId.current++;
      const dissection = dissect(request.abi, request.functionName, request.args);
      setTraces((all) => [{ id, request, dissection, phase: "preview" }, ...all]);
      setActiveId(id);

      client
        .simulateContract({ ...request, account } as never)
        .then(({ result }) => patch(id, { simulation: { ok: true, result } }))
        .catch((error) => patch(id, { simulation: { ok: false, reason: describeError(error) } }));
      readWatches(request.watch).then((before) => patch(id, { before }));
    },
    [account, client, patch, readWatches]
  );

  const send = useCallback(
    async (id: number) => {
      const trace = traces.find((candidate) => candidate.id === id);
      if (!trace || !client) return;
      const { request } = trace;

      try {
        patch(id, { phase: "signing", error: undefined });
        const hash = await writeContractAsync(request as never);
        patch(id, { phase: "pending", hash });

        const receipt = await client.waitForTransactionReceipt({ hash });
        const [transaction, after] = await Promise.all([
          client.getTransaction({ hash }),
          readWatches(request.watch),
        ]);
        const events = parseEventLogs({ abi: [...academyAbi, ...request.abi], logs: receipt.logs }).map(
          (log): DecodedEvent => ({
            name: log.eventName,
            address: log.address,
            args: (log.args ?? {}) as Record<string, unknown>,
          })
        );

        const succeeded = receipt.status === "success";
        patch(id, { phase: succeeded ? "mined" : "reverted", receipt, transaction, after, events });
        await queryClient.invalidateQueries();
        if (succeeded) request.onMined?.(receipt);
      } catch (error) {
        patch(id, { phase: "preview", error: describeError(error) });
      }
    },
    [client, patch, queryClient, readWatches, traces, writeContractAsync]
  );

  const value = useMemo<Inspector>(
    () => ({
      traces,
      active: traces.find((trace) => trace.id === activeId),
      propose,
      send,
      select: setActiveId,
    }),
    [activeId, propose, send, traces]
  );

  return <InspectorContext.Provider value={value}>{children}</InspectorContext.Provider>;
}

export function useInspector() {
  const inspector = useContext(InspectorContext);
  if (!inspector) throw new Error("useInspector must be used inside InspectorProvider");
  return inspector;
}
