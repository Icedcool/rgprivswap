"use client";

import { useCallback, useState } from "react";
import { fieldHex, short } from "@/lib/academy/format";
import { prove, type Circuit, type Proved } from "@/lib/academy/prover";
import { Field } from "./ui";

type ProverState<Context> =
  | { status: "idle" | "proving" }
  | { status: "failed"; error: string }
  | { status: "done"; result: Proved; context: Context };

/**
 * Build proofs and remember the last one together with whatever it was built for
 * (a recipient, a set of notes), so the call that follows uses exactly those values.
 */
export function useProver<Context = undefined>() {
  const [state, setState] = useState<ProverState<Context>>({ status: "idle" });

  const run = useCallback(async (circuit: Circuit, input: Record<string, unknown>, context: Context) => {
    setState({ status: "proving" });
    try {
      const result = await prove(circuit, input);
      setState({ status: "done", result, context });
    } catch (error) {
      // The witness generator throws when the inputs break a constraint.
      setState({ status: "failed", error: error instanceof Error ? error.message.split("\n")[0] : String(error) });
    }
  }, []);

  return { state, run, proved: state.status === "done" ? state : undefined, proving: state.status === "proving" };
}

/** What the prover produced: the public signals by name, and the proof itself. */
export function ProofView<Context>({ state, signals }: { state: ProverState<Context>; signals: readonly string[] }) {
  if (state.status === "failed") {
    return <p className="font-mono text-xs text-alert">the circuit rejected these inputs: {state.error}</p>;
  }
  if (state.status !== "done") {
    return state.status === "idle" ? null : (
      <p className="animate-pulse font-mono text-xs text-signal">
        computing the witness and the proof in your browser. The first run also downloads the proving key.
      </p>
    );
  }

  const { proof, signals: values, milliseconds } = state.result;
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <div className="flex items-center justify-between border-b border-border bg-cipher/[0.04] px-4 py-2 font-mono text-[10px] uppercase tracking-widest">
        <span className="text-cipher">proof ready</span>
        <span className="text-muted">
          {proof.length} words · {proof.length * 32} bytes · {(milliseconds / 1000).toFixed(1)}s
        </span>
      </div>
      <div className="space-y-3 p-4">
        {values.map((value, index) => (
          <Field key={index} label={`public signal ${index}: ${signals[index] ?? "?"}`} value={fieldHex(value)} tone="public" />
        ))}
        <div>
          <div className="font-mono text-[10px] uppercase tracking-widest text-muted">proof: points A, B, C</div>
          <div className="grid grid-cols-2 gap-x-4 font-mono text-xs text-text-secondary sm:grid-cols-4">
            {proof.map((word, index) => (
              <span key={index}>{short(fieldHex(word), 8, 6)}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
