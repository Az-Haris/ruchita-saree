import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { connectDb } from "../db";
import { isAdminHost } from "../hosts";
import { Admin } from "../models/admin";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from "./session-token";

/** Server actions can be POSTed to any path on any host, so admin code checks the host itself. */
export async function assertAdminHost(): Promise<void> {
  if (!isAdminHost((await headers()).get("host"))) notFound();
}

export const getAdmin = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await verifySession(token);
  if (!session || !isValidObjectId(session.adminId)) return null;
  await connectDb();
  const admin = await Admin.findById(session.adminId).select("email sessionVersion").lean();
  if (!admin || admin.sessionVersion !== session.version) return null;
  return { id: String(admin._id), email: admin.email };
});

/** Call at the top of every admin page and layout. Server actions use getAdminForAction(). */
export async function requireAdmin() {
  await assertAdminHost();
  const admin = await getAdmin();
  if (!admin) redirect("/login");
  return admin;
}

/**
 * For server actions. Returns null instead of redirecting (see CLAUDE.md), so the action can
 * return `expired` and the client can do a full navigation to /login.
 */
export async function getAdminForAction() {
  await assertAdminHost();
  return getAdmin();
}

export async function startSession(adminId: string, version: number) {
  // No `domain`, so the cookie stays host-only on the admin subdomain.
  (await cookies()).set(SESSION_COOKIE, await signSession({ adminId, version }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
