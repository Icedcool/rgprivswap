"use client";

import { Fragment, useMemo, useState } from "react";
import { zeroAddress, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { ACADEMY, academyAbi, explorer, isDeployed } from "@/lib/academy/chain";
import { formatTime } from "@/lib/academy/format";
import { LEVELS } from "@/levels";
import { downloadCsv, type Student } from "./api";

interface Cell {
  instance?: Address;
  createdAt: bigint;
  completedAt: bigint;
}

/**
 * Progress is read live from the Academy contract for every wallet a student
 * has used, then merged: the earliest completion wins.
 */
function useGrades(students: Student[]) {
  const wallets = useMemo(() => students.flatMap((student) => [student.wallet, ...student.previous_wallets]), [students]);
  const { data, isLoading } = useReadContracts({
    contracts: wallets.map((wallet) => ({ address: ACADEMY, abi: academyAbi, functionName: "progress" as const, args: [wallet] as const })),
    query: { enabled: isDeployed && wallets.length > 0 },
  });

  const grades = useMemo(() => {
    const byWallet = new Map(wallets.map((wallet, index) => [wallet, data?.[index]?.result]));
    return new Map(
      students.map((student) => [
        student.id,
        LEVELS.map((_, level): Cell => {
          const attempts = [student.wallet, ...student.previous_wallets]
            .map((wallet) => byWallet.get(wallet)?.[level])
            .filter((attempt) => attempt && attempt.instance !== zeroAddress);
          const completed = attempts.filter((attempt) => attempt!.completedAt > 0n).sort((a, b) => Number(a!.completedAt - b!.completedAt));
          const best = completed[0] ?? attempts[0];
          return { instance: best?.instance, createdAt: best?.createdAt ?? 0n, completedAt: best?.completedAt ?? 0n };
        }),
      ])
    );
  }, [data, students, wallets]);

  return { grades, isLoading };
}

export function Gradebook({ students }: { students: Student[] }) {
  const cohorts = useMemo(() => [...new Set(students.map((student) => student.cohort))].sort(), [students]);
  const [cohort, setCohort] = useState("all");
  const [open, setOpen] = useState<number>();
  const shown = students.filter((student) => cohort === "all" || student.cohort === cohort);
  const { grades, isLoading } = useGrades(shown);

  const exportCsv = () =>
    downloadCsv("academy-grades.csv", [
      ["name", "student_id", "wallet", "cohort", ...LEVELS.map((level) => level.slug), "completed"],
      ...shown.map((student) => {
        const cells = grades.get(student.id) ?? [];
        return [
          student.name,
          student.student_id,
          student.wallet,
          student.cohort,
          ...cells.map((cell) => (cell.completedAt > 0n ? new Date(Number(cell.completedAt) * 1000).toISOString() : "")),
          cells.filter((cell) => cell.completedAt > 0n).length,
        ];
      }),
    ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 font-mono text-xs text-text-secondary">
          <select className="input-field !py-1.5 font-mono text-xs" value={cohort} onChange={(event) => setCohort(event.target.value)}>
            <option value="all">all cohorts</option>
            {cohorts.map((name) => (
              <option key={name} value={name}>
                {name || "(no cohort)"}
              </option>
            ))}
          </select>
          <span>
            {shown.length} student{shown.length === 1 ? "" : "s"} {isLoading && "· reading chain…"}
          </span>
        </div>
        <button className="btn-primary !py-2 text-xs" onClick={exportCsv} disabled={shown.length === 0}>
          Export CSV
        </button>
      </div>

      {!isDeployed && <p className="font-mono text-xs text-alert">The Academy contract is not deployed, so there is no progress to read yet.</p>}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-card font-mono text-[10px] uppercase tracking-widest text-muted">
              <th className="px-4 py-3 text-left font-normal">Student</th>
              {LEVELS.map((level, index) => (
                <th key={level.slug} className="px-2 py-3 text-center font-normal" title={level.title}>
                  {String(index).padStart(2, "0")}
                </th>
              ))}
              <th className="px-4 py-3 text-right font-normal">Done</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((student) => {
              const cells = grades.get(student.id) ?? [];
              const done = cells.filter((cell) => cell.completedAt > 0n).length;
              return (
                <Fragment key={student.id}>
                  <tr className="cursor-pointer hover:bg-card" onClick={() => setOpen(open === student.id ? undefined : student.id)}>
                    <td className="px-4 py-3">
                      <span className="text-text-primary">{student.name}</span>
                      <span className="ml-2 font-mono text-xs text-muted">{student.student_id}</span>
                    </td>
                    {cells.map((cell, index) => (
                      <td key={index} className="px-2 py-3 text-center">
                        <span
                          title={cell.completedAt > 0n ? `completed ${formatTime(cell.completedAt)}` : cell.instance ? "in progress" : "not started"}
                          className={`inline-block h-5 w-5 rounded-sm border text-[11px] leading-[18px] ${
                            cell.completedAt > 0n
                              ? "border-cipher bg-cipher text-void"
                              : cell.instance
                                ? "border-signal/50 text-signal"
                                : "border-border text-transparent"
                          }`}
                        >
                          {cell.completedAt > 0n ? "✓" : "·"}
                        </span>
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right font-mono text-xs text-text-secondary">
                      {done}/{LEVELS.length}
                    </td>
                  </tr>
                  {open === student.id && (
                    <tr className="bg-void/60">
                      <td colSpan={LEVELS.length + 2} className="px-4 py-4">
                        <div className="mb-3 font-mono text-xs text-text-secondary">
                          <a href={explorer.address(student.wallet)} target="_blank" rel="noreferrer" className="text-signal hover:text-cipher">
                            {student.wallet} ↗
                          </a>
                          {student.previous_wallets.map((wallet) => (
                            <span key={wallet} className="ml-3 text-muted">
                              earlier: {wallet}
                            </span>
                          ))}
                        </div>
                        <div className="grid gap-2 md:grid-cols-2">
                          {LEVELS.map((level, index) => {
                            const cell = cells[index];
                            return (
                              <div key={level.slug} className="flex items-center justify-between rounded border border-border px-3 py-2 font-mono text-xs">
                                <span className="text-text-primary">
                                  {String(index).padStart(2, "0")} {level.title}
                                </span>
                                {cell?.instance ? (
                                  <span className="text-right text-text-secondary">
                                    started {formatTime(cell.createdAt)}
                                    {cell.completedAt > 0n && <span className="text-cipher"> · done {formatTime(cell.completedAt)}</span>}
                                    <a href={explorer.address(cell.instance)} target="_blank" rel="noreferrer" className="ml-2 text-signal hover:text-cipher">
                                      instance ↗
                                    </a>
                                  </span>
                                ) : (
                                  <span className="text-muted">not started</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">No students in this view.</p>}
      </div>
    </div>
  );
}
