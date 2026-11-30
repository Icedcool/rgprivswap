"use client";

import { useState, type ReactNode } from "react";

export function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
      className={`font-mono text-[10px] uppercase tracking-widest text-muted hover:text-cipher transition-colors ${className}`}
    >
      {copied ? "copied" : "copy"}
    </button>
  );
}

/** A labelled monospace value with a copy control. */
export function Field({ label, value, tone = "plain" }: { label: string; value: string; tone?: "plain" | "secret" | "public" }) {
  const color = { plain: "text-text-primary", secret: "text-alert", public: "text-cipher" }[tone];
  return (
    <div className="group">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted">{label}</span>
        <CopyButton text={value} className="opacity-0 group-hover:opacity-100" />
      </div>
      <div className={`font-mono text-xs break-all leading-relaxed ${color}`}>{value}</div>
    </div>
  );
}

export function Code({ children, copy }: { children: string; copy?: boolean }) {
  return (
    <div className="relative rounded-md border border-border bg-void/70">
      {copy && <CopyButton text={children} className="absolute right-2 top-2" />}
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-text-secondary">{children}</pre>
    </div>
  );
}

export function Callout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-signal/20 bg-signal/[0.04] p-4">
      <div className="mb-1 font-mono text-[10px] uppercase tracking-widest text-signal">{title}</div>
      <div className="text-sm leading-relaxed text-text-secondary">{children}</div>
    </div>
  );
}

/** One numbered task in a level. Later steps stay dimmed until the earlier ones are done. */
export function Step({
  index,
  title,
  done,
  locked,
  children,
}: {
  index: number | string;
  title: string;
  done?: boolean;
  locked?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`relative pl-12 last:[&>.rail]:hidden ${locked ? "pointer-events-none opacity-40" : ""}`}>
      <div className="rail absolute left-[15px] top-9 bottom-[-1.5rem] w-px bg-border" aria-hidden />
      <div
        className={`absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs ${
          done ? "border-cipher bg-cipher text-void" : "border-border-accent bg-void text-text-secondary"
        }`}
      >
        {done ? "✓" : index}
      </div>
      <h3 className="mb-3 pt-1 font-mono text-sm font-semibold text-text-primary">{title}</h3>
      <div className="space-y-4 text-sm leading-relaxed text-text-secondary">{children}</div>
    </section>
  );
}

/** Side-by-side view of what stays in the browser and what the chain has recorded. */
export function Knowledge({ wallet, chain }: { wallet: ReactNode; chain: ReactNode }) {
  return (
    <div className="grid overflow-hidden rounded-md border border-border md:grid-cols-2">
      <div className="space-y-3 bg-alert/[0.03] p-4">
        <div className="font-mono text-[10px] uppercase tracking-widest text-alert">your wallet knows</div>
        {wallet}
      </div>
      <div className="space-y-3 border-t border-border bg-cipher/[0.03] p-4 md:border-l md:border-t-0">
        <div className="font-mono text-[10px] uppercase tracking-widest text-cipher">the chain saw</div>
        {chain}
      </div>
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="font-mono text-xs text-muted">{children}</p>
);
