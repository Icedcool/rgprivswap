"use client";

import { formatEther, formatGwei } from "viem";
import { useInspector, type Phase, type Trace } from "@/lib/academy/inspector";
import { castCommand } from "@/lib/academy/calldata";
import { explorer } from "@/lib/academy/chain";
import { formatValue, short } from "@/lib/academy/format";
import { Code, CopyButton } from "./ui";

/** One colour per argument, shared by the argument table and the calldata words. */
const ARG_COLORS = ["#00ff9d", "#00d4ff", "#ffb454", "#c792ea", "#f78c6c", "#89ddff"];
const argColor = (index: number) => ARG_COLORS[index % ARG_COLORS.length];

const PHASES: { id: Phase; label: string }[] = [
  { id: "preview", label: "staged" },
  { id: "signing", label: "signing" },
  { id: "pending", label: "in mempool" },
  { id: "mined", label: "mined" },
];

function PhaseRail({ phase }: { phase: Phase }) {
  const reached = phase === "reverted" ? PHASES.length - 1 : PHASES.findIndex((entry) => entry.id === phase);
  return (
    <ol className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest">
      {PHASES.map((entry, index) => {
        const current = index === reached;
        const failed = current && phase === "reverted";
        return (
          <li key={entry.id} className="flex items-center gap-2">
            {index > 0 && <span className={`h-px w-4 ${index <= reached ? "bg-cipher/60" : "bg-border"}`} />}
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                failed ? "bg-error" : index <= reached ? "bg-cipher shadow-glow" : "bg-border-accent"
              } ${current && phase !== "mined" && !failed ? "animate-pulse" : ""}`}
            />
            <span className={failed ? "text-error" : index <= reached ? "text-cipher" : "text-muted"}>
              {failed ? "reverted" : entry.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Panel({ index, title, aside, children }: { index: string; title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-border px-5 py-4">
      <header className="mb-3 flex items-baseline justify-between">
        <h4 className="font-mono text-[11px] uppercase tracking-widest text-text-secondary">
          <span className="mr-2 text-muted">{index}</span>
          {title}
        </h4>
        {aside}
      </header>
      {children}
    </section>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex justify-between gap-4 py-1 font-mono text-xs">
    <span className="shrink-0 text-muted">{label}</span>
    <span className="break-all text-right text-text-primary">{children}</span>
  </div>
);

function CallPanel({ trace }: { trace: Trace }) {
  const { request, dissection } = trace;
  return (
    <Panel index="01" title="The call">
      <p className="mb-3 text-sm text-text-secondary">{request.title}</p>
      <Row label="to">
        <a href={explorer.address(request.address)} target="_blank" rel="noreferrer" className="hover:text-cipher">
          {request.contract} · {short(request.address)}
        </a>
      </Row>
      <Row label="function">{dissection.signature}</Row>
      {request.value ? <Row label="value">{formatEther(request.value)} ETH</Row> : null}
      {dissection.inputs.length > 0 && (
        <table className="mt-3 w-full font-mono text-xs">
          <tbody>
            {dissection.inputs.map((input, index) => (
              <tr key={index} className="border-t border-border/60 align-top">
                <td className="whitespace-nowrap py-1.5 pr-3">
                  <span className="mr-2 inline-block h-2 w-2 rounded-sm" style={{ background: argColor(index) }} />
                  {input.name}
                </td>
                <td className="py-1.5 pr-3 text-muted">{input.type}</td>
                <td className="break-all py-1.5 text-right" style={{ color: argColor(index) }}>
                  {formatValue(request.args?.[index])}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function CalldataPanel({ trace }: { trace: Trace }) {
  const { dissection } = trace;
  return (
    <Panel
      index="02"
      title="Calldata, byte for byte"
      aside={<CopyButton text={dissection.data} />}
    >
      <div className="space-y-1 font-mono text-[11px] leading-relaxed">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold text-text-primary">{dissection.selector}</span>
          <span className="text-muted">selector: first 4 bytes of keccak256(&quot;{dissection.signature}&quot;)</span>
        </div>
        {dissection.words.map((word, index) => (
          <div key={index} className="flex items-center justify-between gap-3">
            <span className="break-all" style={{ color: argColor(word.arg) }}>
              {word.hex}
            </span>
            <span className="shrink-0 text-muted">{word.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 font-mono text-[10px] text-muted">
        {(dissection.data.length - 2) / 2} bytes. This is exactly what your wallet signs and what every node stores.
      </p>
    </Panel>
  );
}

function SimulationPanel({ trace }: { trace: Trace }) {
  const { simulation } = trace;
  return (
    <Panel index="03" title="Dry run (eth_call)">
      {!simulation ? (
        <p className="font-mono text-xs text-muted">asking a node to execute the call without mining it…</p>
      ) : simulation.ok ? (
        <p className="font-mono text-xs text-cipher">
          ✓ would succeed
          {simulation.result !== undefined && (
            <span className="text-text-secondary"> · returns {formatValue(simulation.result)}</span>
          )}
        </p>
      ) : (
        <div className="rounded-md border border-error/30 bg-error/[0.06] p-3 font-mono text-xs">
          <div className="text-error">✗ would revert: {simulation.reason}</div>
          <div className="mt-1 text-muted">The contract rejects this call, so there is nothing worth sending.</div>
        </div>
      )}
    </Panel>
  );
}

function ReceiptPanels({ trace }: { trace: Trace }) {
  const { receipt, transaction, events = [], before = [], after = [], request } = trace;
  if (!receipt) return null;
  const fee = receipt.gasUsed * receipt.effectiveGasPrice;

  return (
    <>
      <Panel
        index="05"
        title="Receipt"
        aside={
          <a href={explorer.tx(receipt.transactionHash)} target="_blank" rel="noreferrer" className="font-mono text-[10px] uppercase tracking-widest text-signal hover:text-cipher">
            etherscan ↗
          </a>
        }
      >
        <Row label="status">
          <span className={receipt.status === "success" ? "text-cipher" : "text-error"}>{receipt.status}</span>
        </Row>
        <Row label="tx hash">{short(receipt.transactionHash, 10, 8)}</Row>
        <Row label="block">{receipt.blockNumber.toString()}</Row>
        <Row label="from">{short(receipt.from)}</Row>
        {transaction && <Row label="nonce">{transaction.nonce}</Row>}
        <Row label="gas used">{receipt.gasUsed.toLocaleString()}</Row>
        <Row label="gas price">{formatGwei(receipt.effectiveGasPrice)} gwei</Row>
        <Row label="fee paid">{formatEther(fee)} ETH</Row>
      </Panel>

      <Panel index="06" title={`Events emitted (${events.length})`}>
        {events.length === 0 && <p className="font-mono text-xs text-muted">none</p>}
        <div className="space-y-3">
          {events.map((event, index) => (
            <div key={index} className="rounded-md border border-border bg-void/60 p-3">
              <div className="mb-1 flex justify-between font-mono text-xs">
                <span className="text-signal">{event.name}</span>
                <span className="text-muted">{short(event.address)}</span>
              </div>
              {Object.entries(event.args).map(([name, value]) => (
                <Row key={name} label={name}>
                  {formatValue(value)}
                </Row>
              ))}
            </div>
          ))}
        </div>
      </Panel>

      {request.watch && request.watch.length > 0 && (
        <Panel index="07" title="Contract state, before and after">
          <div className="space-y-2">
            {request.watch.map((watch, index) => {
              const changed = before[index] !== after[index];
              return (
                <div key={index} className="font-mono text-xs">
                  <div className="text-muted">
                    {watch.label} {changed && <span className="text-cipher">· changed</span>}
                  </div>
                  <div className="break-all text-text-secondary">
                    <span className={changed ? "line-through decoration-muted" : ""}>{before[index] ?? "…"}</span>
                    {changed && <span className="text-cipher"> → {after[index]}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      )}
    </>
  );
}

function TraceView({ trace }: { trace: Trace }) {
  const { send } = useInspector();
  const { request, dissection, phase, simulation } = trace;
  const busy = phase === "signing" || phase === "pending";

  return (
    <>
      <div className="px-5 pb-4">
        <div className="mb-3 font-mono text-sm text-text-primary">
          {request.contract}.<span className="text-cipher">{request.functionName}</span>()
        </div>
        <PhaseRail phase={phase} />
      </div>

      <CallPanel trace={trace} />
      <CalldataPanel trace={trace} />
      <SimulationPanel trace={trace} />
      <Panel index="04" title="Same call from a terminal">
        <Code copy>{castCommand(request.address, dissection.signature, request.args, request.value)}</Code>
      </Panel>

      {phase !== "mined" && phase !== "reverted" && (
        <div className="border-t border-border px-5 py-4">
          <button
            className="btn-privacy w-full text-sm"
            disabled={busy || !simulation?.ok}
            onClick={() => send(trace.id)}
          >
            {phase === "signing" ? "Confirm in your wallet…" : phase === "pending" ? "Waiting for a block…" : "Sign & send"}
          </button>
          {trace.hash && (
            <a href={explorer.tx(trace.hash)} target="_blank" rel="noreferrer" className="mt-2 block text-center font-mono text-[11px] text-signal hover:text-cipher">
              {short(trace.hash, 10, 8)} ↗
            </a>
          )}
          {trace.error && <p className="mt-2 font-mono text-xs text-error">{trace.error}</p>}
        </div>
      )}

      <ReceiptPanels trace={trace} />
    </>
  );
}

export function Inspector() {
  const { active, traces, select } = useInspector();

  return (
    <aside className="card overflow-hidden !p-0">
      <header className="flex items-center justify-between px-5 py-4">
        <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-cipher">under the hood</h3>
        <span className="font-mono text-[10px] text-muted">{traces.length} call{traces.length === 1 ? "" : "s"} this session</span>
      </header>

      {active ? (
        <TraceView trace={active} />
      ) : (
        <div className="border-t border-border px-5 py-10 text-center">
          <div className="mx-auto mb-4 h-10 w-10 rounded-full border border-dashed border-border-accent" />
          <p className="mx-auto max-w-xs text-sm text-text-secondary">
            Nothing is sent until you have seen it. Each action on the left stages a call here: the function, the
            raw calldata, and a dry run. Then you sign.
          </p>
        </div>
      )}

      {traces.length > 1 && (
        <footer className="border-t border-border px-5 py-3">
          <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted">history</div>
          <div className="flex flex-wrap gap-1.5">
            {traces.map((trace) => (
              <button
                key={trace.id}
                onClick={() => select(trace.id)}
                className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors ${
                  trace.id === active?.id
                    ? "border-cipher/40 text-cipher"
                    : "border-border text-text-secondary hover:border-border-accent"
                }`}
              >
                {trace.request.functionName}
                <span className={`ml-1.5 ${trace.phase === "mined" ? "text-cipher" : trace.phase === "reverted" ? "text-error" : "text-muted"}`}>
                  {trace.phase === "mined" ? "✓" : trace.phase === "reverted" ? "✗" : "·"}
                </span>
              </button>
            ))}
          </div>
        </footer>
      )}
    </aside>
  );
}
