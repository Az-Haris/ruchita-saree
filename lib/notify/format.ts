// Pure text builders, so they can be unit tested without a database or network.
import { formatPrice } from "../format";

export type NotifyOrder = {
  id: string; orderNo: number; source: "landing" | "store"; landingSlug: string; zone: "inside_dhaka" | "outside_dhaka";
  items: { name: string; variantLabel: string; qty: number; lineTotal: number }[];
  customer: { name: string; phone: string; address: string; note: string };
  subtotal: number; deliveryCharge: number; total: number; possibleDuplicate: boolean; createdAt: Date;
};

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const zoneLabel = (z: NotifyOrder["zone"]) => (z === "inside_dhaka" ? "Inside Dhaka" : "Outside Dhaka");
const sourceLabel = (o: NotifyOrder) => (o.source === "landing" ? `Landing page (${o.landingSlug})` : "Store");
const itemLine = (i: NotifyOrder["items"][number]) => `${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""} × ${i.qty} — ${formatPrice(i.lineTotal)}`;

export function adminOrderUrl(id: string, adminHost = process.env.ADMIN_HOST): string | null {
  if (!adminHost) return null;
  const local = /^(localhost|127\.0\.0\.1|[^.]+\.localhost)(:\d+)?$/.test(adminHost);
  return `${local ? "http" : "https"}://${adminHost}/orders/${id}`;
}

const TELEGRAM_LIMIT = 4000; // the API allows 4096

export function telegramText(o: NotifyOrder): string {
  const head = [`<b>New order #${o.orderNo}</b>`, escapeHtml(sourceLabel(o))];
  if (o.possibleDuplicate) head.push("⚠ Possible duplicate (same phone and product in 24h)");
  const tail = [
    "",
    `<b>${escapeHtml(o.customer.name)}</b>`,
    escapeHtml(o.customer.phone), // plain text: Telegram makes it tappable
    escapeHtml(o.customer.address),
    ...(o.customer.note ? [`Note: ${escapeHtml(o.customer.note)}`] : []),
    "",
    `${zoneLabel(o.zone)}, delivery ${o.deliveryCharge === 0 ? "free" : formatPrice(o.deliveryCharge)}`,
    `<b>Total ${formatPrice(o.total)}</b> (cash on delivery)`,
  ].join("\n");
  let lines = o.items.map((i) => escapeHtml(itemLine(i)));
  const build = () => `${head.join("\n")}\n\n${lines.join("\n")}\n${tail}`;
  // Very long carts: drop lines from the end rather than split an HTML tag in half.
  while (build().length > TELEGRAM_LIMIT && lines.length > 1) lines = [...lines.slice(0, -2), `… and ${o.items.length - (lines.length - 2)} more items`];
  return build();
}

export function emailContent(o: NotifyOrder, url: string | null) {
  const subject = `New order #${o.orderNo} — ${formatPrice(o.total)}`;
  const text = [
    `New order #${o.orderNo}`, sourceLabel(o), ...(o.possibleDuplicate ? ["Possible duplicate: same phone and product in 24h"] : []), "",
    ...o.items.map(itemLine), "",
    `Subtotal: ${formatPrice(o.subtotal)}`, `Delivery (${zoneLabel(o.zone)}): ${o.deliveryCharge === 0 ? "free" : formatPrice(o.deliveryCharge)}`,
    `Total: ${formatPrice(o.total)} (cash on delivery)`, "",
    o.customer.name, o.customer.phone, o.customer.address, ...(o.customer.note ? [`Note: ${o.customer.note}`] : []),
    ...(url ? ["", `Open order: ${url}`] : []),
  ].join("\n");
  const td = "padding:6px 0;border-bottom:1px solid #e8d5d0;";
  const html = `<!doctype html><html><body style="margin:0;background:#faf6ef;font-family:Arial,Helvetica,sans-serif;color:#1e1a17">
<div style="max-width:560px;margin:0 auto;padding:24px">
<h1 style="font-size:22px;color:#5c1a2b;margin:0 0 4px">New order #${o.orderNo}</h1>
<p style="margin:0 0 16px;color:#555">${escapeHtml(sourceLabel(o))}</p>
${o.possibleDuplicate ? '<p style="background:#e8d5d0;color:#5c1a2b;padding:8px 12px;border-radius:6px">Possible duplicate: same phone and product in 24h</p>' : ""}
<table style="width:100%;border-collapse:collapse">
${o.items.map((i) => `<tr><td style="${td}">${escapeHtml(i.name)}${i.variantLabel ? ` (${escapeHtml(i.variantLabel)})` : ""} × ${i.qty}</td><td style="${td}text-align:right">${formatPrice(i.lineTotal)}</td></tr>`).join("\n")}
<tr><td style="${td}">Subtotal</td><td style="${td}text-align:right">${formatPrice(o.subtotal)}</td></tr>
<tr><td style="${td}">Delivery (${zoneLabel(o.zone)})</td><td style="${td}text-align:right">${o.deliveryCharge === 0 ? "free" : formatPrice(o.deliveryCharge)}</td></tr>
<tr><td style="padding:8px 0;font-weight:bold">Total (cash on delivery)</td><td style="padding:8px 0;text-align:right;font-weight:bold">${formatPrice(o.total)}</td></tr>
</table>
<p style="margin:16px 0 0"><strong>${escapeHtml(o.customer.name)}</strong><br>${escapeHtml(o.customer.phone)}<br>${escapeHtml(o.customer.address).replace(/\n/g, "<br>")}</p>
${o.customer.note ? `<p style="color:#555">Note: ${escapeHtml(o.customer.note)}</p>` : ""}
${url ? `<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="background:#5c1a2b;color:#faf6ef;padding:12px 20px;border-radius:6px;text-decoration:none">Open order</a></p>` : ""}
</div></body></html>`;
  return { subject, text, html };
}

/** Error text is stored on the order and shown in admin, so strip anything secret first. */
export function redact(message: string, secrets: string[]): string {
  let out = message;
  for (const s of secrets) if (s.length >= 4) out = out.split(s).join("•••");
  return out.slice(0, 300);
}
