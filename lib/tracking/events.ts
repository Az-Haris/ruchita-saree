import { createHash } from "node:crypto";

/** Meta wants identifiers trimmed, lowercased and SHA-256 hashed. */
export const sha256 = (value: string) => createHash("sha256").update(value.trim().toLowerCase()).digest("hex");

/** 01712345678 -> 8801712345678, the format Meta expects (country code, digits only). */
export const metaPhone = (phone: string) => `880${phone.replace(/\D/g, "").replace(/^0/, "")}`;

/** Meta matches on the first name. Names are in Bangla or Latin script, so split on whitespace. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export type PurchaseInput = {
  publicId: string;
  total: number;
  items: { productId: string; qty: number; unitPrice: number }[];
  customer: { name: string; phone: string };
  tracking: { fbp: string; fbc: string; clientIp: string; userAgent: string; eventSourceUrl: string };
  createdAt: Date;
};

/** Shape shared with the browser pixel, so both sides report the same contents. */
export const contentsOf = (items: { productId: string; qty: number; unitPrice: number }[]) =>
  items.map((i) => ({ id: i.productId, quantity: i.qty, item_price: i.unitPrice }));

/** The Purchase event for the Conversions API. event_id is the order's publicId, which the
 *  thank-you page also passes to the browser pixel, so Meta counts the sale once. */
export function buildPurchaseEvent(o: PurchaseInput, siteUrl: string) {
  const t = o.tracking;
  const userData: Record<string, string | string[]> = {
    ph: [sha256(metaPhone(o.customer.phone))],
    country: [sha256("bd")],
  };
  const fn = firstName(o.customer.name);
  if (fn) userData.fn = [sha256(fn)];
  if (t.clientIp && t.clientIp !== "unknown") userData.client_ip_address = t.clientIp;
  if (t.userAgent) userData.client_user_agent = t.userAgent;
  if (t.fbp) userData.fbp = t.fbp;
  if (t.fbc) userData.fbc = t.fbc;
  return {
    event_name: "Purchase",
    // Meta rejects events older than seven days, so a late manual resend uses the current time.
    event_time: Math.floor((Date.now() - o.createdAt.getTime() < 6 * 864e5 ? o.createdAt.getTime() : Date.now()) / 1000),
    event_id: o.publicId,
    event_source_url: t.eventSourceUrl || `${siteUrl}/order/${o.publicId}`,
    action_source: "website",
    user_data: userData,
    custom_data: {
      currency: "BDT",
      value: o.total,
      content_type: "product",
      content_ids: o.items.map((i) => i.productId),
      contents: contentsOf(o.items),
      num_items: o.items.reduce((n, i) => n + i.qty, 0),
    },
  };
}
