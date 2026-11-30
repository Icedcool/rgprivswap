import { NextResponse } from "next/server";
import { isAddress } from "viem";
import { route } from "@/lib/server/auth";
import { db } from "@/lib/server/db";

/** Tells a connected wallet whether it is on the roster. Names are never returned here. */
export const GET = route(
  async (request) => {
    const address = new URL(request.url).searchParams.get("address")?.toLowerCase() ?? "";
    if (!isAddress(address)) return NextResponse.json({ enrolled: false });

    const sql = await db();
    const [student] = await sql<{ cohort: string }[]>`select cohort from students where wallet = ${address}`;
    return NextResponse.json(student ? { enrolled: true, cohort: student.cohort } : { enrolled: false });
  },
  { open: true }
);
