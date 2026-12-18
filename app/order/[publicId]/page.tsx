import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pixel, PurchaseEvent } from "@/components/tracking/pixel";
import { WovenDivider } from "@/components/ui/woven-divider";
import { connectDb } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { bn } from "@/lib/i18n/bn";
import { Order } from "@/lib/models/order";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: bn.thanks.title, robots: { index: false, follow: false } };

export default async function ThankYouPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  if (!/^[\w-]{22}$/.test(publicId)) notFound();
  await connectDb();
  // No name, phone or address here: this URL can end up shared or in browser history.
  const order = await Order.findOne({ publicId }).select("orderNo items subtotal deliveryCharge total source").lean();
  if (!order) notFound();
  const { pixelId } = await getSettings();
  const row = "flex justify-between gap-4";
  return (
    <main className="mx-auto max-w-lg px-4 py-14">
      <Pixel id={pixelId} />
      {pixelId && <PurchaseEvent publicId={publicId} total={order.total} items={order.items.map((i) => ({ id: String(i.productId), quantity: i.qty, item_price: i.unitPrice }))} />}
      <h1 className="text-center text-3xl text-maroon">{bn.thanks.title}</h1>
      <WovenDivider className="mx-auto my-6 max-w-40" />
      <p className="text-center">{bn.thanks.orderNo} <strong data-testid="order-no">#{order.orderNo}</strong></p>
      <div className="mt-6 rounded-xl border border-gold bg-cream/60 p-5">
        <ul className="space-y-3">
          {order.items.map((item, i) => (
            <li key={i} className={row}>
              <span>{item.name}{item.variantLabel && ` (${item.variantLabel})`} × {item.qty}</span>
              <span className="shrink-0">{formatPrice(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-gold/60 pt-4">
          <div className={row}><dt>{bn.checkout.subtotal}</dt><dd>{formatPrice(order.subtotal)}</dd></div>
          <div className={row}><dt>{bn.checkout.delivery}</dt><dd>{order.deliveryCharge === 0 ? bn.checkout.freeDelivery : formatPrice(order.deliveryCharge)}</dd></div>
          <div className={`${row} text-lg font-semibold`}><dt>{bn.checkout.total}</dt><dd>{formatPrice(order.total)}</dd></div>
        </dl>
      </div>
      <p className="mt-6 text-center">{bn.thanks.willCall}</p>
      <p className="text-center text-sm">{bn.cashOnDelivery}। {bn.thanks.cod}</p>
      {order.source === "store" && (
        <p className="mt-6 text-center"><Link href="/" className="inline-flex min-h-12 items-center font-semibold text-maroon underline">{bn.thanks.backToShop}</Link></p>
      )}
    </main>
  );
}
