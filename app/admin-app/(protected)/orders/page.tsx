import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { connectDb } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { Order, ORDER_STATUSES } from "@/lib/models/order";
import type { QueryFilter } from "mongoose";
import type { OrderDoc } from "@/lib/models/order";
import { normalizePhone } from "@/lib/phone";

const PAGE = 30;
const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const day = /^\d{4}-\d{2}-\d{2}$/;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 100).replace(/^#/, "");
  const status = (ORDER_STATUSES as readonly string[]).includes(one(sp.status)) ? one(sp.status) : "";
  const source = one(sp.source) === "landing" || one(sp.source) === "store" ? one(sp.source) : "";
  const from = day.test(one(sp.from)) ? one(sp.from) : "";
  const to = day.test(one(sp.to)) ? one(sp.to) : "";
  const page = Math.max(1, Math.min(10_000, Number(one(sp.page)) || 1));

  // Everything except the status tab, so the counts next to each tab stay meaningful.
  const base: Record<string, unknown> = {};
  if (q) {
    const digits = (normalizePhone(q) ?? q.replace(/\D/g, ""));
    base.$or = [
      ...(/^\d{1,9}$/.test(q) ? [{ orderNo: Number(q) }] : []),
      ...(digits.length >= 3 ? [{ "customer.phone": { $regex: escapeRe(digits) } }] : []),
      { "customer.name": { $regex: escapeRe(q), $options: "i" } },
    ];
  }
  if (source) base.source = source;
  if (from || to) base.createdAt = { ...(from && { $gte: new Date(`${from}T00:00:00+06:00`) }), ...(to && { $lte: new Date(`${to}T23:59:59.999+06:00`) }) };

  await connectDb();
  const filter: QueryFilter<OrderDoc> = { ...base, ...(status && { status: status as OrderDoc["status"] }) };
  const [orders, total, grouped] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE).lean(),
    Order.countDocuments(filter),
    Order.aggregate<{ _id: string; n: number }>([{ $match: base }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  const counts = Object.fromEntries(grouped.map((g) => [g._id, g.n]));
  const all = grouped.reduce((s, g) => s + g.n, 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries({ q, status, source, from, to, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/orders${p.size ? `?${p}` : ""}`;
  };
  const tab = (on: boolean) => `flex min-h-12 items-center whitespace-nowrap rounded-full border px-4 text-sm ${on ? "border-maroon bg-maroon text-ivory" : "border-gold/60"}`;
  const input = "min-h-12 min-w-0 rounded-md border border-gold bg-ivory px-3";
  const failed = (c?: { status?: string }) => c?.status === "failed";

  return (
    <>
      <h1 className="text-3xl text-maroon">Orders</h1>
      <form method="get" className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        {status && <input type="hidden" name="status" value={status} />}
        <input className={input} type="search" name="q" defaultValue={q} placeholder="Order number, phone or name" aria-label="Search orders" />
        <select className={input} name="source" defaultValue={source} aria-label="Source">
          <option value="">All sources</option><option value="landing">Landing pages</option><option value="store">Store</option>
        </select>
        <input className={input} type="date" name="from" defaultValue={from} aria-label="From date" />
        <input className={input} type="date" name="to" defaultValue={to} aria-label="To date" />
        <button className="min-h-12 rounded-md border border-gold px-5 font-semibold">Filter</button>
      </form>
      <nav aria-label="Status" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link href={href({ status: "", page: "" })} className={tab(status === "")}>All ({all})</Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={href({ status: s, page: "" })} className={`${tab(status === s)} capitalize`}>{s} ({counts[s] ?? 0})</Link>
        ))}
      </nav>
      {orders.length === 0 ? (
        <p className="mt-8 text-sm">{all === 0 && !q && !source && !from && !to ? "No orders yet." : "No orders match."}</p>
      ) : (
        <ul className="mt-4 divide-y divide-gold/30">
          {orders.map((o) => (
            <li key={String(o._id)}>
              <Link href={`/orders/${o._id}`} className="flex items-start justify-between gap-3 py-3" data-testid="order-row">
                <span className="min-w-0">
                  <span className="block font-semibold">#{o.orderNo} · {o.customer.name}</span>
                  <span className="block text-sm">{o.customer.phone} · {when.format(o.createdAt)} · {o.source === "landing" ? "Landing" : "Store"}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {o.possibleDuplicate && <span className="rounded-full bg-rose px-3 text-xs text-maroon">Possible duplicate</span>}
                    {failed(o.notifications.telegram) && <span data-testid="badge-telegram" className="rounded-full bg-maroon px-3 text-xs text-ivory">Telegram failed</span>}
                    {failed(o.notifications.capi) && <span data-testid="badge-capi" className="rounded-full bg-maroon px-3 text-xs text-ivory">Facebook failed</span>}
                    {failed(o.notifications.email) && <span data-testid="badge-email" className="rounded-full bg-maroon px-3 text-xs text-ivory">Email failed</span>}
                  </span>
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
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between">
          {page > 1 ? <Link className="flex min-h-12 items-center px-3 text-maroon underline" href={href({ page: String(page - 1) })}>Newer</Link> : <span />}
          <span className="text-sm">Page {page} of {pages}</span>
          {page < pages ? <Link className="flex min-h-12 items-center px-3 text-maroon underline" href={href({ page: String(page + 1) })}>Older</Link> : <span />}
        </nav>
      )}
    </>
  );
}
