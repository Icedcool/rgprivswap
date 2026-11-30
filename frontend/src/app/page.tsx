"use client";

import Link from "next/link";
import { zeroAddress } from "viem";
import { useAccount } from "wagmi";
import { Shell } from "@/components/academy/Shell";
import { SystemMap } from "@/components/academy/SystemMap";
import { isDeployed } from "@/lib/academy/chain";
import { useProgress } from "@/lib/academy/hooks";
import { PARTS } from "@/lib/academy/parts";
import { LEVELS, PLANNED } from "@/levels";

export default function Home() {
  const { address } = useAccount();
  const progress = useProgress(address);
  const completedCount = progress?.filter((attempt) => attempt.completedAt > 0n).length ?? 0;
  const assembled = LEVELS.filter((_, index) => (progress?.[index]?.completedAt ?? 0n) > 0n).flatMap((level) => level.parts);

  return (
    <Shell>
      <section className="grid gap-10 pb-14 pt-6 md:grid-cols-[1.4fr_1fr] md:items-end">
        <div className="animate-fade-up">
          <div className="mb-5 font-mono text-[11px] uppercase tracking-[0.25em] text-cipher">sepolia · hands-on course</div>
          <h1 className="font-mono text-4xl font-bold leading-[1.1] tracking-tight text-text-primary md:text-[2.5rem]">
            Build private money
            <br />
            <span className="text-gradient">one primitive at a time.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-text-secondary">
            Each level hands your wallet a live contract and one new piece of privacy infrastructure. You make every
            call yourself and see the raw bytes before you sign them.
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border font-mono">
          {[
            [address ? `${completedCount}/${LEVELS.length}` : `${LEVELS.length}`, address ? "completed" : "levels live"],
            [`${PLANNED.length}`, "planned"],
            [`${new Set(assembled).size}/${PARTS.length}`, "parts assembled"],
          ].map(([value, label]) => (
            <div key={label} className="bg-card px-4 py-5">
              <dt className="text-[10px] uppercase tracking-widest text-muted">{label}</dt>
              <dd className="mt-1 text-2xl text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mb-12">
        <div className="mb-3 flex items-baseline justify-between font-mono text-[11px] uppercase tracking-widest text-muted">
          <span>the system you are assembling</span>
          <span>lit = unlocked by a completed level</span>
        </div>
        <SystemMap parts={assembled} />
      </section>

      {!isDeployed && (
        <p className="mb-6 rounded-md border border-alert/30 bg-alert/[0.05] px-4 py-3 font-mono text-xs text-alert">
          The Academy contracts are not deployed yet. Lessons are readable; calls are disabled until the deploy script has run.
        </p>
      )}

      <ol className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        {LEVELS.map((level, index) => {
          const attempt = progress?.[index];
          const done = !!attempt && attempt.completedAt > 0n;
          const started = !!attempt && attempt.instance !== zeroAddress;
          const introduced = PARTS.find((part) => part.id === level.introduces);
          return (
            <li key={level.slug}>
              <Link
                href={`/level/${level.slug}`}
                className="group grid grid-cols-[auto_1fr_auto] items-center gap-6 bg-card px-6 py-5 transition-colors hover:bg-card-hover"
              >
                <span className={`font-mono text-3xl font-bold tabular-nums ${done ? "text-cipher" : "text-border-accent group-hover:text-text-secondary"}`}>
                  {String(index).padStart(2, "0")}
                </span>
                <span>
                  <span className="block font-mono text-base font-semibold text-text-primary">{level.title}</span>
                  <span className="block text-sm text-text-secondary">{level.tagline}</span>
                </span>
                <span className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-widest">
                  {introduced && <span className="hidden text-muted sm:inline">+ {introduced.label}</span>}
                  <span
                    className={`rounded-full border px-2.5 py-1 ${
                      done ? "border-cipher bg-cipher text-void" : started ? "border-signal/40 text-signal" : "border-border text-muted"
                    }`}
                  >
                    {done ? "completed" : started ? "in progress" : "open"}
                  </span>
                  <span className="text-muted transition-transform group-hover:translate-x-1 group-hover:text-cipher">→</span>
                </span>
              </Link>
            </li>
          );
        })}
        {PLANNED.map((level, index) => (
          <li key={level.title} className="grid grid-cols-[auto_1fr_auto] items-center gap-6 px-6 py-4 opacity-45">
            <span className="font-mono text-3xl font-bold tabular-nums text-border-accent">
              {String(LEVELS.length + index).padStart(2, "0")}
            </span>
            <span>
              <span className="block font-mono text-sm text-text-primary">{level.title}</span>
              <span className="block text-sm text-text-secondary">{level.tagline}</span>
            </span>
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted">planned</span>
          </li>
        ))}
      </ol>
    </Shell>
  );
}
