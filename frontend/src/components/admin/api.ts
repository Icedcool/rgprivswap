export interface Student {
  id: number;
  name: string;
  wallet: `0x${string}`;
  previous_wallets: `0x${string}`[];
  cohort: string;
}

export type StudentDraft = Pick<Student, "name" | "cohort"> & { wallet: string };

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

const WALLET = /^0x[0-9a-fA-F]{40}$/;

/**
 * Parse pasted roster lines: name, wallet, cohort, separated by commas or tabs
 * (a paste from a spreadsheet uses tabs). The wallet is found by its shape, so
 * extra columns between the name and the wallet are ignored, as is a header row.
 */
export function parseCsv(text: string): StudentDraft[] {
  return text.split("\n").flatMap((line) => {
    const cells = line.split(/[,\t]/).map((cell) => cell.trim());
    const at = cells.findIndex((cell) => WALLET.test(cell));
    return at > 0 && cells[0] ? [{ name: cells[0], wallet: cells[at], cohort: cells[at + 1] ?? "" }] : [];
  });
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
