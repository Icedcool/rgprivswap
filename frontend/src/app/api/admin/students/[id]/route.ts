import { NextResponse } from "next/server";
import { route } from "@/lib/server/auth";
import { db, type Student } from "@/lib/server/db";
import { parseStudent } from "@/lib/server/students";

type Context = { params: { id: string } };

/** Edit a student. Changing the wallet keeps the old one, so earlier completions still count. */
export const PATCH = route<Context>(async (request, { params }) => {
  const student = parseStudent(await request.json());
  if (typeof student === "string") return NextResponse.json({ error: student }, { status: 400 });

  const sql = await db();
  const [saved] = await sql<Student[]>`
    update students set
      name = ${student.name},
      student_id = ${student.student_id},
      cohort = ${student.cohort},
      previous_wallets = case
        when wallet <> ${student.wallet} then array_append(previous_wallets, wallet)
        else previous_wallets
      end,
      wallet = ${student.wallet}
    where id = ${params.id}
    returning *`;
  return saved ? NextResponse.json(saved) : NextResponse.json({ error: "No such student." }, { status: 404 });
});

export const DELETE = route<Context>(async (_request, { params }) => {
  const sql = await db();
  await sql`delete from students where id = ${params.id}`;
  return NextResponse.json({ ok: true });
});
