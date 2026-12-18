import { describe, expect, it } from "vitest";
import { normalizePhone } from "@/lib/phone";

describe("normalizePhone", () => {
  it.each(["01712345678", "+8801712345678", "8801712345678", "01712-345678", " 017 1234 5678 ", "০১৭১২৩৪৫৬৭৮", "+৮৮০১৭১২৩৪৫৬৭৮"])("accepts %s", (v) =>
    expect(normalizePhone(v)).toBe("01712345678"),
  );
  it.each(["01312345678", "01912345678"])("accepts operator prefix %s", (v) => expect(normalizePhone(v)).toBe(v));
  it.each(["01212345678", "01012345678", "0171234567", "017123456789", "1712345678", "02-9876543", "abc", "", "+1 415 555 0100"])("rejects %s", (v) =>
    expect(normalizePhone(v)).toBeNull(),
  );
});
