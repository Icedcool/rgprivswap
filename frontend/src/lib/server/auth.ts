import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAddress, verifyMessage, type Address, type Hex } from "viem";
import { signInMessage } from "@/lib/academy/signin";
import { NotConfigured } from "./db";

const COOKIE = "academy_admin";
const SESSION_HOURS = 12;
const SIGN_IN_WINDOW_MS = 5 * 60 * 1000;

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new NotConfigured("SESSION_SECRET is not set");
  return value;
}

const admins = () =>
  (process.env.ADMIN_ADDRESSES ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("hex");

/** Check a wallet signature and, if it belongs to an admin, start a session. */
export async function signIn(address: string, issuedAt: string, signature: Hex): Promise<boolean> {
  const age = Date.now() - Date.parse(issuedAt);
  if (!isAddress(address) || !(age >= 0 && age < SIGN_IN_WINDOW_MS)) return false;
  if (!admins().includes(address.toLowerCase())) return false;
  const valid = await verifyMessage({
    address: address as Address,
    message: signInMessage(address, issuedAt),
    signature,
  });
  if (!valid) return false;

  const payload = `${address.toLowerCase()}.${Date.now() + SESSION_HOURS * 3600 * 1000}`;
  cookies().set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return true;
}

export const signOut = () => cookies().delete(COOKIE);

/** The signed-in admin's address, or null. */
export function currentAdmin(): string | null {
  const [address, expires, mac] = (cookies().get(COOKIE)?.value ?? "").split(".");
  if (!address || !expires || !mac) return null;
  const expected = Buffer.from(sign(`${address}.${expires}`));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(expires) < Date.now() || !admins().includes(address)) return null;
  return address;
}

/**
 * Wrap a route handler. Admin routes answer 401 without a session; every route
 * answers 503 when the server is missing its database or session secret.
 */
export function route<Context>(
  handler: (request: Request, context: Context) => Promise<Response>,
  { open = false }: { open?: boolean } = {}
) {
  return async (request: Request, context: Context) => {
    try {
      if (!open && !currentAdmin()) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
      return await handler(request, context);
    } catch (error) {
      if (error instanceof NotConfigured) return NextResponse.json({ error: error.message }, { status: 503 });
      throw error;
    }
  };
}
