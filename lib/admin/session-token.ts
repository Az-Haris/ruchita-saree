import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export type SessionPayload = { adminId: string; version: number };

function key(secret: string | undefined) {
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new TextEncoder().encode(secret);
}

export function signSession(payload: SessionPayload, secret = process.env.SESSION_SECRET) {
  return new SignJWT({ v: payload.version })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.adminId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(key(secret));
}

export async function verifySession(
  token: string,
  secret = process.env.SESSION_SECRET,
): Promise<SessionPayload | null> {
  const k = key(secret);
  try {
    const { payload } = await jwtVerify(token, k, { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.v !== "number") return null;
    return { adminId: payload.sub, version: payload.v };
  } catch {
    return null;
  }
}
