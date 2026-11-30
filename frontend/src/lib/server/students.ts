import { isAddress } from "viem";

export interface StudentInput {
  name: string;
  student_id: string;
  wallet: string;
  cohort: string;
}

/** Clean one roster entry, or explain what is wrong with it. */
export function parseStudent(raw: Partial<Record<keyof StudentInput, unknown>>): StudentInput | string {
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const student = {
    name: text(raw.name),
    student_id: text(raw.student_id),
    wallet: text(raw.wallet).toLowerCase(),
    cohort: text(raw.cohort),
  };
  if (!student.name) return "Every student needs a name.";
  if (!isAddress(student.wallet)) return `"${student.wallet}" is not a wallet address (${student.name}).`;
  return student;
}
