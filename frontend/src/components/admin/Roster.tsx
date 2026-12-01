"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, parseCsv, type Student, type StudentDraft } from "./api";

const EMPTY: StudentDraft = { name: "", wallet: "", cohort: "" };
const COLUMNS: { key: keyof StudentDraft; label: string; placeholder: string }[] = [
  { key: "name", label: "Name", placeholder: "Ada Lovelace" },
  { key: "wallet", label: "Wallet", placeholder: "0x…" },
  { key: "cohort", label: "Cohort", placeholder: "Spring 2027" },
];

function DraftCells({ draft, onChange }: { draft: StudentDraft; onChange: (draft: StudentDraft) => void }) {
  return (
    <>
      {COLUMNS.map(({ key, placeholder }) => (
        <td key={key} className="px-2 py-1.5">
          <input
            className="input-field w-full !px-2 !py-1.5 font-mono text-xs"
            placeholder={placeholder}
            value={draft[key]}
            onChange={(event) => onChange({ ...draft, [key]: event.target.value })}
          />
        </td>
      ))}
    </>
  );
}

export function Roster({ students }: { students: Student[] }) {
  const queryClient = useQueryClient();
  const [fresh, setFresh] = useState(EMPTY);
  const [editing, setEditing] = useState<{ id: number; draft: StudentDraft }>();
  const [csv, setCsv] = useState("");

  const change = useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: string; body?: unknown }) => api(path, method, body),
    // Refetch the roster and any enrollment badge that depends on it.
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const add = (drafts: StudentDraft[], done: () => void) =>
    change.mutate({ path: "students", method: "POST", body: { students: drafts } }, { onSuccess: done });
  const pending = parseCsv(csv);
  const skipped = csv.split("\n").filter((line) => line.trim()).length - pending.length;
  const action = "font-mono text-[11px] uppercase tracking-widest text-muted hover:text-cipher";

  return (
    <div className="space-y-6">
      {change.error && <p className="font-mono text-xs text-error">{change.error.message}</p>}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-card font-mono text-[10px] uppercase tracking-widest text-muted">
              {COLUMNS.map((column) => (
                <th key={column.key} className="px-4 py-3 text-left font-normal">
                  {column.label}
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <tr className="bg-cipher/[0.03]">
              <DraftCells draft={fresh} onChange={setFresh} />
              <td className="px-4 text-right">
                <button className={`${action} !text-cipher`} disabled={!fresh.name || !fresh.wallet} onClick={() => add([fresh], () => setFresh(EMPTY))}>
                  add
                </button>
              </td>
            </tr>
            {students.map((student) =>
              editing?.id === student.id ? (
                <tr key={student.id}>
                  <DraftCells draft={editing.draft} onChange={(draft) => setEditing({ id: student.id, draft })} />
                  <td className="space-x-3 whitespace-nowrap px-4 text-right">
                    <button
                      className={`${action} !text-cipher`}
                      onClick={() =>
                        change.mutate(
                          { path: `students/${student.id}`, method: "PATCH", body: editing.draft },
                          { onSuccess: () => setEditing(undefined) }
                        )
                      }
                    >
                      save
                    </button>
                    <button className={action} onClick={() => setEditing(undefined)}>
                      cancel
                    </button>
                  </td>
                </tr>
              ) : (
                <tr key={student.id} className="hover:bg-card">
                  <td className="px-4 py-3 text-text-primary">{student.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-text-secondary">
                    {student.wallet}
                    {student.previous_wallets.length > 0 && (
                      <span className="ml-2 text-muted" title={student.previous_wallets.join("\n")}>
                        +{student.previous_wallets.length} earlier
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-text-secondary">{student.cohort}</td>
                  <td className="space-x-3 whitespace-nowrap px-4 text-right">
                    <button className={action} onClick={() => setEditing({ id: student.id, draft: student })}>
                      edit
                    </button>
                    <button
                      className={`${action} hover:!text-error`}
                      onClick={() => confirm(`Remove ${student.name} from the roster?`) && change.mutate({ path: `students/${student.id}`, method: "DELETE" })}
                    >
                      remove
                    </button>
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>
        {students.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">No students yet. Add one above or paste a list below.</p>}
      </div>

      <div className="card space-y-3">
        <div className="font-mono text-[11px] uppercase tracking-widest text-text-secondary">bulk import</div>
        <p className="text-sm text-text-secondary">
          Paste one student per line, straight from a spreadsheet or as <code className="text-cipher">name, wallet, cohort</code>. A wallet
          already on the roster has its details updated. Changing a wallet with <em>edit</em> keeps the old one, so
          earlier completions still count.
        </p>
        <textarea
          className="input-field h-28 w-full font-mono text-xs"
          placeholder={"Ada Lovelace, 0x…, Spring 2027"}
          value={csv}
          onChange={(event) => setCsv(event.target.value)}
        />
        {skipped > 0 && (
          <p className="font-mono text-xs text-alert">
            {skipped} line{skipped === 1 ? "" : "s"} skipped: no name followed by a full 0x wallet address.
          </p>
        )}
        <button className="btn-primary text-sm" disabled={pending.length === 0} onClick={() => add(pending, () => setCsv(""))}>
          Import {pending.length || ""} student{pending.length === 1 ? "" : "s"}
        </button>
      </div>
    </div>
  );
}
