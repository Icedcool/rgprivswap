import { NextResponse } from "next/server";
import { currentAdmin, route, signIn, signOut } from "@/lib/server/auth";

export const GET = route(async () => NextResponse.json({ admin: currentAdmin() }), { open: true });

export const POST = route(
  async (request) => {
    const { address, issuedAt, signature } = await request.json();
    const ok = await signIn(address, issuedAt, signature);
    return ok
      ? NextResponse.json({ admin: address.toLowerCase() })
      : NextResponse.json({ error: "This wallet is not an admin, or the signature is invalid or stale." }, { status: 403 });
  },
  { open: true }
);

export const DELETE = route(
  async () => {
    signOut();
    return NextResponse.json({ admin: null });
  },
  { open: true }
);
