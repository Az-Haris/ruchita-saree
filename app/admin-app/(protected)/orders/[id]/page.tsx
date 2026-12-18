import { isValidObjectId } from "mongoose";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { connectDb } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { Order } from "@/lib/models/order";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  await connectDb();
  const o = await Order.findById(id).lean();
  if (!o) notFound();
  const card = "rounded-lg border border-gold/50 bg-cream/50 p-4";
  const row = "flex justify-between gap-4";
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <p className="text-sm"><Link href="/orders" className="text-maroon underline">Orders</Link></p>
      <h1 className="text-3xl text-maroon">Order #{o.orderNo}</h1>
      {o.possibleDuplicate && <p className="rounded-md bg-rose p-3 text-sm text-maroon">This phone number ordered the same product in the previous 24 hours.</p>}
      <section className={card}>
        <h2 className="mb-2 text-2xl text-maroon">Customer</h2>
        <p className="font-semibold">{o.customer.name}</p>
        <a className="flex min-h-12 items-center text-maroon underline" href={`tel:${o.customer.phone}`}>{o.customer.phone}</a>
        <p className="whitespace-pre-line">{o.customer.address}</p>
        <p className="mt-2 text-sm">{o.zone === "inside_dhaka" ? "Inside Dhaka" : "Outside Dhaka"}</p>
        {o.customer.note && <p className="mt-2 whitespace-pre-line text-sm"><strong>Note:</strong> {o.customer.note}</p>}
      </section>
      <section className={card}>
        <h2 className="mb-2 text-2xl text-maroon">Items</h2>
        <ul className="space-y-2">
          {o.items.map((item, i) => (
            <li key={i} className={row}>
              <span>{item.name}{item.variantLabel && ` (${item.variantLabel})`} × {item.qty}</span>
              <span className="shrink-0">{formatPrice(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1 border-t border-gold/40 pt-3">
          <div className={row}><dt>Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
          <div className={row}><dt>Delivery</dt><dd>{formatPrice(o.deliveryCharge)}</dd></div>
          <div className={`${row} font-semibold`}><dt>Total</dt><dd>{formatPrice(o.total)}</dd></div>
        </dl>
      </section>
      <section className={`${card} text-sm`}>
        <p>Status: <span className="capitalize">{o.status}</span></p>
        <p>Source: {o.source === "landing" ? `Landing page (${o.landingSlug})` : "Store"}</p>
        {o.tracking.utm.campaign && <p>Campaign: {o.tracking.utm.campaign}</p>}
      </section>
    </div>
  );
}
