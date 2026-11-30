export interface Student {
  id: number;
  name: string;
  student_id: string;
  wallet: `0x${string}`;
  previous_wallets: `0x${string}`[];
  cohort: string;
}

export type StudentDraft = Pick<Student, "name" | "student_id" | "cohort"> & { wallet: string };

/** Call an admin API route and return its JSON, or throw the server's own error message. */
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/admin/${path}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? `Request failed (${response.status})`);
  return data;
}

/** Parse pasted roster lines: name, student id, wallet, cohort. A header row is skipped. */
export function parseCsv(text: string): StudentDraft[] {
  return text
    .split("\n")
    .map((line) => line.split(",").map((cell) => cell.trim()))
    .filter((cells) => cells.length >= 3 && cells[2].startsWith("0x"))
    .map(([name, student_id, wallet, cohort = ""]) => ({ name, student_id, wallet, cohort }));
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const escape = (cell: string | number) => `"${String(cell).replaceAll('"', '""')}"`;
  const blob = new Blob([rows.map((row) => row.map(escape).join(",")).join("\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
