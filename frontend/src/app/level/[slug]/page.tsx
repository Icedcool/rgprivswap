"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { zeroAddress } from "viem";
import { useAccount } from "wagmi";
import { Inspector } from "@/components/academy/Inspector";
import { Shell } from "@/components/academy/Shell";
import { SourceView } from "@/components/academy/SourceView";
import { SystemMap } from "@/components/academy/SystemMap";
import { Step } from "@/components/academy/ui";
import { ACADEMY, academyAbi, explorer, isDeployed, levelAddress } from "@/lib/academy/chain";
import { formatTime } from "@/lib/academy/format";
import { useConsole, useProgress } from "@/lib/academy/hooks";
import { useInspector } from "@/lib/academy/inspector";
import { PARTS } from "@/lib/academy/parts";
import { LEVELS } from "@/levels";

const Notice = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-md border border-dashed border-border-accent p-6 text-center text-sm text-text-secondary">
    {children}
  </div>
);

export default function LevelPage({ params }: { params: { slug: string } }) {
  const number = LEVELS.findIndex((candidate) => candidate.slug === params.slug);
  if (number < 0) notFound();
  const level = LEVELS[number];
  const next = LEVELS[number + 1];
  const factory = levelAddress(level.slug);

  const { address: player } = useAccount();
  const { propose } = useInspector();
  const attempt = useProgress(player)?.[number];
  const instance = attempt && attempt.instance !== zeroAddress ? attempt.instance : undefined;
  const completed = !!attempt && attempt.completedAt > 0n;
  useConsole(level, instance, player);

  const academyCall = (title: string, functionName: "createInstance" | "submit") =>
    factory &&
    propose({
      title,
      contract: "Academy",
      address: ACADEMY,
      abi: academyAbi,
      functionName,
      args: [factory],
      parts: ["wallet", "contract"],
      watch: player && [
        { label: "attempts(you, level)", address: ACADEMY, abi: academyAbi, functionName: "attempts", args: [player, factory] },
      ],
    });

  const introduced = PARTS.find((part) => part.id === level.introduces);

  return (
    <Shell wide>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)]">
        <div className="min-w-0 space-y-8">
          <header className="animate-fade-up">
            <div className="mb-3 flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-widest">
              <Link href="/" className="text-muted hover:text-cipher">
                levels
              </Link>
              <span className="text-muted">/</span>
              <span className="text-cipher">level {String(number).padStart(2, "0")}</span>
              {level.shared && <span className="rounded-full border border-signal/30 px-2 py-0.5 text-signal">shared instance</span>}
              {completed && <span className="rounded-full bg-cipher px-2 py-0.5 font-semibold text-void">completed</span>}
            </div>
            <h1 className="font-mono text-3xl font-bold tracking-tight text-text-primary md:text-4xl">{level.title}</h1>
            <p className="mt-2 text-lg text-text-secondary">{level.tagline}</p>
          </header>

          <section>
            <SystemMap parts={level.parts} introduces={level.introduces} />
            {introduced && (
              <p className="mt-2 font-mono text-[11px] text-muted">
                new in this level: <span className="text-cipher">{introduced.label}</span>. {introduced.blurb}.
              </p>
            )}
          </section>

          <article className="max-w-3xl space-y-4 text-[15px] leading-relaxed text-text-secondary [&_em]:not-italic [&_em]:text-text-primary">
            <level.Lesson />
          </article>

          <section className="card space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted">objective</div>
                <div className="text-sm text-text-primary">{level.objective}</div>
              </div>
              {instance && (
                <div className="text-right font-mono text-xs">
                  <a href={explorer.address(instance)} target="_blank" rel="noreferrer" className="text-signal hover:text-cipher">
                    instance {instance.slice(0, 10)}… ↗
                  </a>
                  <button
                    className="ml-3 text-muted underline-offset-2 hover:text-text-primary hover:underline"
                    onClick={() => academyCall("Replace your instance with a fresh one", "createInstance")}
                  >
                    new instance
                  </button>
                </div>
              )}
            </div>

            {isDeployed && !factory ? (
              <Notice>
                This level&apos;s contracts are not on chain yet, so it is read-only. The Academy&apos;s owner adds
                them with{" "}
                <code className="text-cipher">forge script script/DeployAcademy.s.sol:AddProofLevels --rpc-url sepolia --broadcast</code>{" "}
                from <code>contracts/</code>.
              </Notice>
            ) : !factory ? (
              <Notice>
                The Academy contracts are not deployed yet, so this level is read-only. Run{" "}
                <code className="text-cipher">forge script script/DeployAcademy.s.sol:DeployAcademy --rpc-url sepolia --broadcast</code>{" "}
                from <code>contracts/</code>.
              </Notice>
            ) : !player ? (
              <Notice>Connect a wallet on Sepolia to get your instance of this level.</Notice>
            ) : !instance ? (
              <Notice>
                <p className="mb-4">
                  {level.shared
                    ? "This level uses one contract shared by the whole class. Register to join it."
                    : "The Academy will deploy a fresh copy of this level's contract just for your wallet."}
                </p>
                <button className="btn-privacy text-sm" onClick={() => academyCall("Ask the Academy for an instance of this level", "createInstance")}>
                  Get instance
                </button>
              </Notice>
            ) : (
              <div className="space-y-6 pt-2">
                <level.Workspace key={instance} instance={instance} player={player} />
                <Step index="↑" title="Submit to the Academy" done={completed}>
                  <p>
                    The Academy asks this level&apos;s factory to inspect your instance. If the objective is met it
                    records your wallet as having completed the level. If not, the dry run shows{" "}
                    <code className="text-cipher">NotSolved()</code>.
                  </p>
                  <button className="btn-privacy text-sm" onClick={() => academyCall("Ask the Academy to check your instance", "submit")}>
                    {completed ? "Submit again" : "Submit instance"}
                  </button>
                </Step>
              </div>
            )}
          </section>

          {completed && attempt && (
            <section className="rounded-lg border border-cipher/30 bg-cipher/[0.05] p-6">
              <div className="mb-1 font-mono text-[10px] uppercase tracking-widest text-cipher">
                completed {formatTime(attempt.completedAt)} · recorded on chain for your wallet
              </div>
              <p className="text-text-primary">{level.takeaway}</p>
              {next && (
                <Link href={`/level/${next.slug}`} className="mt-4 inline-block font-mono text-sm text-cipher hover:underline">
                  next: {next.title} →
                </Link>
              )}
            </section>
          )}

          <SourceView name={level.contract} source={level.source} />
          <p className="font-mono text-[11px] text-muted">
            Prefer the keyboard? Open your browser console and type <span className="text-cipher">academy.help()</span>.
          </p>
        </div>

        <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto">
          <Inspector />
        </div>
      </div>
    </Shell>
  );
}
