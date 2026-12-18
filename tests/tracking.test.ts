import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildPurchaseEvent, firstName, metaPhone, sha256 } from "@/lib/tracking/events";

const h = (s: string) => createHash("sha256").update(s).digest("hex");
const order = {
  publicId: "pub123", total: 9150, createdAt: new Date(),
  items: [{ productId: "p1", qty: 2, unitPrice: 4500 }],
  customer: { name: "  Karim Uddin ", phone: "01712345678" },
  tracking: { fbp: "fb.1.1.2", fbc: "fb.1.1.abc", clientIp: "203.0.113.9", userAgent: "UA", eventSourceUrl: "https://shop.example/products/red?fbclid=abc" },
};

describe("Conversions API Purchase", () => {
  it("hashes the phone with the 880 country code and the lowercase first name", () => {
    expect(metaPhone("01712345678")).toBe("8801712345678");
    expect(firstName("  Karim Uddin ")).toBe("Karim");
    const e = buildPurchaseEvent(order, "https://shop.example");
    expect(e.user_data.ph).toEqual([h("8801712345678")]);
    expect(e.user_data.fn).toEqual([h("karim")]);
    expect(sha256(" ABC ")).toBe(h("abc"));
  });
  it("sends the raw order phone and name nowhere", () => {
    const json = JSON.stringify(buildPurchaseEvent(order, "https://shop.example"));
    for (const s of ["01712345678", "8801712345678", "Karim", "karim"]) expect(json).not.toContain(s);
  });
  it("uses the publicId as event_id so Meta deduplicates with the browser", () => {
    expect(buildPurchaseEvent(order, "https://shop.example").event_id).toBe("pub123");
  });
  it("carries value, BDT, contents, num_items, source url and browser ids", () => {
    const e = buildPurchaseEvent(order, "https://shop.example");
    expect(e).toMatchObject({
      event_name: "Purchase", action_source: "website", event_source_url: order.tracking.eventSourceUrl,
      custom_data: { value: 9150, currency: "BDT", content_ids: ["p1"], num_items: 2, contents: [{ id: "p1", quantity: 2, item_price: 4500 }] },
      user_data: { client_ip_address: "203.0.113.9", client_user_agent: "UA", fbp: "fb.1.1.2", fbc: "fb.1.1.abc" },
    });
  });
  it("omits fields it does not have instead of sending blanks", () => {
    const e = buildPurchaseEvent({ ...order, tracking: { ...order.tracking, fbp: "", fbc: "", clientIp: "unknown", eventSourceUrl: "" } }, "https://shop.example");
    expect(e.user_data).not.toHaveProperty("fbp");
    expect(e.user_data).not.toHaveProperty("fbc");
    expect(e.user_data).not.toHaveProperty("client_ip_address");
    expect(e.event_source_url).toBe("https://shop.example/order/pub123");
  });
  it("uses the current time for an order too old for Meta to accept", () => {
    const old = buildPurchaseEvent({ ...order, createdAt: new Date(Date.now() - 20 * 864e5) }, "x");
    expect(Date.now() / 1000 - old.event_time).toBeLessThan(5);
  });
});
