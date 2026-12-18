import { describe, expect, it } from "vitest";
import { decrypt, encrypt } from "@/lib/crypto";

const k1 = Buffer.alloc(32, 1).toString("base64");
const k2 = Buffer.alloc(32, 2).toString("base64");

describe("AES-256-GCM", () => {
  it("round-trips, including Bangla", () => {
    for (const s of ["123456:ABC-secret_token", "পাসওয়ার্ড ১২৩", ""]) expect(decrypt(encrypt(s, k1), k1)).toBe(s);
  });
  it("uses a fresh IV, so the same input never looks the same twice", () => {
    expect(encrypt("same", k1)).not.toBe(encrypt("same", k1));
  });
  it("does not contain the plain text", () => expect(encrypt("super-secret-token", k1)).not.toContain("super-secret-token"));
  it("rejects a wrong key", () => expect(() => decrypt(encrypt("x", k1), k2)).toThrow());
  it("rejects tampered data", () => {
    const [v, iv, tag, data] = encrypt("hello world", k1).split(":");
    const flipped = Buffer.from(data, "base64url"); flipped[0] ^= 1;
    expect(() => decrypt([v, iv, tag, flipped.toString("base64url")].join(":"), k1)).toThrow();
  });
  it("rejects garbage and a bad key length", () => {
    expect(() => decrypt("nope", k1)).toThrow();
    expect(() => encrypt("x", "c2hvcnQ=")).toThrow(/32 bytes/);
  });
});
