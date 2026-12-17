"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { connectDb } from "../db";
import { Admin } from "../models/admin";
import { clear, consume } from "../rate-limit";
import { assertAdminHost, endSession, startSession } from "./auth";
import { hashPassword, verifyPassword } from "./password";

const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(1024),
});

export type LoginState = { ok: true } | { ok: false; error: string; email: string } | null;

// These actions never call redirect(): Next resolves a relative action redirect against its own
// origin, which is the public host, and returns the store page. The client navigates instead.

const WINDOW_SEC = 15 * 60;
let dummyHash: Promise<string> | undefined;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  await assertAdminHost();
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const typed = String(formData.get("email") ?? "").slice(0, 254);
  if (!parsed.success) return { ok: false, error: "Enter your email and password.", email: typed };
  const { email, password } = parsed.data;

  // Vercel sets x-forwarded-for to the real client address.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const pairKey = `login:${ip}:${email}`;
  if (!(await consume(`login:${ip}`, 20, WINDOW_SEC)) || !(await consume(pairKey, 5, WINDOW_SEC))) {
    return { ok: false, error: "Too many attempts. Try again in 15 minutes.", email };
  }

  await connectDb();
  const admin = await Admin.findOne({ email }).lean();
  // Verify against a dummy hash for unknown emails, so timing does not reveal which emails exist.
  const stored = admin?.passwordHash ?? (await (dummyHash ??= hashPassword("not-a-real-password")));
  const ok = await verifyPassword(stored, password);
  if (!admin || !ok) return { ok: false, error: "Wrong email or password.", email };

  await clear(pairKey);
  await startSession(String(admin._id), admin.sessionVersion);
  return { ok: true };
}

export async function logout() {
  await assertAdminHost();
  await endSession();
}
