import { NextResponse } from "next/server";
import { route } from "@/lib/server/auth";
import { db, type Student } from "@/lib/server/db";
import { parseStudent, type StudentInput } from "@/lib/server/students";

export const GET = route(async () => {
  const sql = await db();
  return NextResponse.json(await sql<Student[]>`select * from students order by cohort, name`);
});

/** Add students, one or many. A wallet already on the roster has its details updated. */
export const POST = route(async (request) => {
  const { students } = (await request.json()) as { students: unknown[] };
  const parsed = (students ?? []).map((entry) => parseStudent(entry as never));
  const problem = parsed.find((entry): entry is string => typeof entry === "string");
  if (problem || parsed.length === 0) {
    return NextResponse.json({ error: problem ?? "No students given." }, { status: 400 });
  }

  const sql = await db();
  const saved = await sql<Student[]>`
    insert into students ${sql(parsed as StudentInput[], "name", "student_id", "wallet", "cohort")}
    on conflict (wallet) do update
      set name = excluded.name, student_id = excluded.student_id, cohort = excluded.cohort
    returning *`;
  return NextResponse.json(saved);
});
