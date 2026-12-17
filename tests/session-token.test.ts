import { afterEach, describe, expect, it, vi } from "vitest";
import { signSession, verifySession } from "@/lib/admin/session-token";

const secret = "a".repeat(40);
const payload = { adminId: "abc", version: 2 };

describe("session token", () => {
  afterEach(() => vi.useRealTimers());

  it("round-trips", async () => {
    expect(await verifySession(await signSession(payload, secret), secret)).toEqual(payload);
  });
  it("rejects a token signed with another secret", async () => {
    expect(await verifySession(await signSession(payload, "b".repeat(40)), secret)).toBeNull();
  });
  it("rejects garbage", async () => {
    expect(await verifySession("nope", secret)).toBeNull();
  });
  it("expires after 7 days", async () => {
    vi.useFakeTimers();
    const token = await signSession(payload, secret);
    vi.advanceTimersByTime((7 * 24 * 3600 + 5) * 1000);
    expect(await verifySession(token, secret)).toBeNull();
  });
  it("refuses a short secret", () => {
    expect(() => signSession(payload, "short")).toThrow(/32 characters/);
  });
});
