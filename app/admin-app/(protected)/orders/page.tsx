import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { connectDb } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { Order } from "@/lib/models/order";

const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });

export default async function OrdersPage() {
  await requireAdmin();
  await connectDb();
  const orders = await Order.find().sort({ createdAt: -1 }).limit(100).lean();
  return (
    <>
      <h1 className="text-3xl text-maroon">Orders</h1>
      {orders.length === 0 ? (
        <p className="mt-6 text-sm">No orders yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-gold/30">
          {orders.map((o) => (
            <li key={String(o._id)}>
              <Link href={`/orders/${o._id}`} className="flex items-start justify-between gap-3 py-3" data-testid="order-row">
                <span className="min-w-0">
                  <span className="block font-semibold">#{o.orderNo} · {o.customer.name}</span>
                  <span className="block text-sm">{o.customer.phone} · {when.format(o.createdAt)}</span>
                  {o.possibleDuplicate && <span className="mt-1 inline-block rounded-full bg-rose px-3 text-xs text-maroon">Possible duplicate</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold">{formatPrice(o.total)}</span>
                  <span className="block text-xs capitalize">{o.status}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
