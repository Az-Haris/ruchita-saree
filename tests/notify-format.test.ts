import { describe, expect, it } from "vitest";
import { adminOrderUrl, emailContent, escapeHtml, redact, telegramText, type NotifyOrder } from "@/lib/notify/format";
import { canMove, TRANSITIONS } from "@/lib/order-status";
import { ORDER_STATUSES } from "@/lib/models/order";

const order = (over: Partial<NotifyOrder> = {}): NotifyOrder => ({
  id: "abc", orderNo: 1001, source: "landing", landingSlug: "red-jamdani", zone: "outside_dhaka",
  items: [{ name: "Red Jamdani", variantLabel: "Maroon", qty: 2, lineTotal: 9000 }],
  customer: { name: "Karim", phone: "01712345678", address: "House 5, Road 3, Mirpur", note: "" },
  subtotal: 9000, deliveryCharge: 150, total: 9150, possibleDuplicate: false, createdAt: new Date(), ...over,
});

describe("telegramText", () => {
  it("has everything the plan asks for", () => {
    const t = telegramText(order());
    for (const s of ["#1001", "Landing page (red-jamdani)", "Red Jamdani (Maroon) × 2", "Karim", "01712345678", "Mirpur", "Outside Dhaka", "৳150", "৳9,150"]) expect(t).toContain(s);
  });
  it("escapes HTML so a hostile name cannot break the message", () => {
    const t = telegramText(order({ customer: { name: "<b>x</b> & <a href=1>", phone: "01712345678", address: "a", note: "" } }));
    expect(t).not.toContain("<a href");
    expect(t).toContain("&#60;b&#62;x");
  });
  it("flags duplicates and free delivery", () => {
    const t = telegramText(order({ possibleDuplicate: true, deliveryCharge: 0 }));
    expect(t).toContain("Possible duplicate");
    expect(t).toContain("delivery free");
  });
  it("stays under Telegram's limit for a huge order without cutting a tag in half", () => {
    const items = Array.from({ length: 50 }, (_, i) => ({ name: `Saree number ${i} with a very long descriptive name `.repeat(3), variantLabel: "Maroon", qty: 1, lineTotal: 1000 }));
    const t = telegramText(order({ items, customer: { name: "K", phone: "01712345678", address: "x".repeat(600), note: "n".repeat(600) } }));
    expect(t.length).toBeLessThanOrEqual(4096);
    expect(t).toContain("more items");
    expect((t.match(/<b>/g) ?? []).length).toBe((t.match(/<\/b>/g) ?? []).length);
  });
});

describe("emailContent", () => {
  it("has subject, text and html versions", () => {
    const m = emailContent(order(), "https://admin.example.com/orders/abc");
    expect(m.subject).toBe("New order #1001 — ৳9,150");
    expect(m.text).toContain("Open order: https://admin.example.com/orders/abc");
    expect(m.html).toContain('href="https://admin.example.com/orders/abc"');
  });
  it("escapes customer text in the html", () => {
    const m = emailContent(order({ customer: { name: "<script>alert(1)</script>", phone: "01712345678", address: "a\nb", note: "" } }), null);
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("a<br>b");
  });
});

describe("adminOrderUrl", () => {
  it("uses https in production and http locally", () => {
    expect(adminOrderUrl("x", "admin.example.com")).toBe("https://admin.example.com/orders/x");
    expect(adminOrderUrl("x", "admin.localhost:3000")).toBe("http://admin.localhost:3000/orders/x");
    expect(adminOrderUrl("x", "")).toBeNull();
  });
});

describe("redact and escape", () => {
  it("removes secrets from error text", () => {
    expect(redact("fetch failed for /bot123456:AAH-secret-token-value/sendMessage", ["123456:AAH-secret-token-value"])).not.toContain("secret-token");
    expect(redact("x".repeat(500), []).length).toBe(300);
  });
  it("escapes quotes", () => expect(escapeHtml(`"a" & 'b'`)).not.toMatch(/["'&](?!#)/));
});

describe("order status rules", () => {
  it("cancelled and returned are final", () => {
    expect(TRANSITIONS.cancelled).toEqual([]);
    expect(TRANSITIONS.returned).toEqual([]);
  });
  it("only a shipped or delivered order can be returned", () => {
    expect(ORDER_STATUSES.filter((s) => canMove(s, "returned")).sort()).toEqual(["delivered", "shipped"]);
  });
  it("an order cannot skip ahead or move to itself", () => {
    expect(canMove("new", "shipped")).toBe(false);
    expect(canMove("new", "delivered")).toBe(false);
    for (const s of ORDER_STATUSES) expect(canMove(s, s)).toBe(false);
  });
});
