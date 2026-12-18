import { isValidObjectId } from "mongoose";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyAddress, NotePanel, NotificationPanel, PrintButton, StatusPanel } from "@/components/admin/order-panels";
import { requireAdmin } from "@/lib/admin/auth";
import { connectDb } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { Order } from "@/lib/models/order";
import { TRANSITIONS } from "@/lib/order-status";

const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  await connectDb();
  const o = await Order.findById(id).lean();
  if (!o) notFound();
  const card = "rounded-lg border border-gold/50 bg-cream/50 p-4 print:border-0 print:bg-transparent print:p-0";
  const h2 = "mb-2 text-2xl text-maroon";
  const row = "flex justify-between gap-4";
  const fullAddress = `${o.customer.name}\n${o.customer.phone}\n${o.customer.address}`;
  // Orders from before a channel existed have no record for it.
  const ch = (channel: "telegram" | "email" | "capi", label: string) => {
    const n = o.notifications[channel];
    return { channel, label, status: n?.status ?? "", error: n?.error ?? "", at: n?.at ? when.format(n.at) : null };
  };
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="text-sm print:hidden"><Link href="/orders" className="text-maroon underline">Orders</Link></p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl text-maroon">Order #{o.orderNo}</h1>
        <PrintButton />
      </div>
      <p className="text-sm">{when.format(o.createdAt)} · {o.source === "landing" ? `Landing page (${o.landingSlug})` : "Store"} · <span data-testid="order-status" className="font-semibold capitalize">{o.status}</span></p>
      {o.possibleDuplicate && <p className="rounded-md bg-rose p-3 text-sm text-maroon">This phone number ordered the same product in the previous 24 hours.</p>}
      <section className={card}>
        <h2 className={h2}>Customer</h2>
        <p className="font-semibold">{o.customer.name}</p>
        <a className="flex min-h-12 items-center text-maroon underline print:no-underline" href={`tel:${o.customer.phone}`}>{o.customer.phone}</a>
        <p className="whitespace-pre-line">{o.customer.address}</p>
        <p className="mt-2 text-sm">{o.zone === "inside_dhaka" ? "Inside Dhaka" : "Outside Dhaka"}</p>
        {o.customer.note && <p className="mt-2 whitespace-pre-line text-sm"><strong>Customer note:</strong> {o.customer.note}</p>}
        <div className="mt-3"><CopyAddress text={fullAddress} /></div>
      </section>
      <section className={card}>
        <h2 className={h2}>Items</h2>
        <ul className="space-y-2">
          {o.items.map((item, i) => (
            <li key={i} className={row}><span>{item.name}{item.variantLabel && ` (${item.variantLabel})`} × {item.qty}</span><span className="shrink-0">{formatPrice(item.lineTotal)}</span></li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-gold/40 pt-3">
          <div className={row}><dt>Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
          <div className={row}><dt>Delivery</dt><dd>{o.deliveryCharge === 0 ? "Free" : formatPrice(o.deliveryCharge)}</dd></div>
          <div className={`${row} font-semibold`}><dt>Total (cash on delivery)</dt><dd>{formatPrice(o.total)}</dd></div>
        </dl>
      </section>
      {o.adminNote && <section className="hidden print:block"><h2 className={h2}>Note</h2><p className="whitespace-pre-line">{o.adminNote}</p></section>}
      <div className="flex flex-col gap-4 print:hidden">
        <section className={card}>
          <h2 className={h2}>Status</h2>
          <StatusPanel id={id} status={o.status} next={TRANSITIONS[o.status]} hasStock={o.items.some((i) => i.stockTaken)} />
          <ol className="mt-4 space-y-1 border-t border-gold/40 pt-3 text-sm">
            {o.statusHistory.map((h, i) => <li key={i}><span className="capitalize">{h.status}</span> · {when.format(h.at)}</li>)}
          </ol>
          {o.status === "returned" && <p className="mt-2 text-sm">Returned items {o.returnResellable ? "were put back in stock." : "were not restocked."}</p>}
        </section>
        <section className={card}><h2 className={h2}>Internal note</h2><NotePanel id={id} initial={o.adminNote} /></section>
        <section className={card}><h2 className={h2}>Notifications</h2><NotificationPanel id={id} channels={[ch("telegram", "Telegram"), ch("email", "Email"), ch("capi", "Facebook (Conversions API)")]} /></section>
      </div>
    </div>
  );
}
