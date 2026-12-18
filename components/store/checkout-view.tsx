"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { trackInitiateCheckout } from "@/lib/pixel";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { cart, useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { bn } from "@/lib/i18n/bn";
import type { DeliveryCharges } from "@/lib/pricing";

export function CheckoutView({ defaults }: { defaults: DeliveryCharges }) {
  const lines = useCart();
  const [problemId, setProblemId] = useState<string | null>(null);
  useEffect(() => {
    trackInitiateCheckout(lines.map((l) => ({ id: l.productId, quantity: l.qty, item_price: l.snap.unitPrice })));
  }, [lines]);
  const step = "flex size-12 items-center justify-center rounded-md border border-gold text-xl disabled:opacity-40";
  if (lines.length === 0)
    return (
      <div className="py-10 text-center">
        <p>{bn.store.emptyCheckout}</p>
        <Link href="/products" className="mt-4 inline-flex min-h-12 items-center rounded-md bg-maroon px-7 font-semibold text-ivory">{bn.store.shopAll}</Link>
      </div>
    );
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <ul className="divide-y divide-gold/30 self-start">
        {lines.map((l) => (
          <li key={`${l.productId}:${l.variantId}`} data-testid="checkout-line" className="flex gap-3 py-4">
            <div className="relative aspect-[4/5] w-20 shrink-0 self-start overflow-hidden rounded" style={{ backgroundColor: l.snap.image?.color }}>
              {l.snap.image?.src && <Image src={l.snap.image.src} alt="" fill sizes="80px" className="object-cover" />}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="font-semibold">{l.snap.name}</span>
              {l.snap.variantLabel && <span className="text-sm">{l.snap.variantLabel}</span>}
              <span className="text-sm">{formatPrice(l.snap.unitPrice)}</span>
              {problemId === l.productId && <span role="alert" className="text-sm text-maroon">{bn.store.problemLine}</span>}
              <div className="flex items-center gap-1">
                <button type="button" className={step} aria-label={bn.checkout.decrease} disabled={l.qty <= 1} onClick={() => cart.setQty(l.productId, l.variantId, l.qty - 1)}>−</button>
                <output className="w-8 text-center tabular-nums">{l.qty}</output>
                <button type="button" className={step} aria-label={bn.checkout.increase} disabled={l.qty >= 99} onClick={() => cart.setQty(l.productId, l.variantId, l.qty + 1)}>+</button>
                <button type="button" className="ml-auto min-h-12 px-2 text-sm text-maroon underline" onClick={() => cart.remove(l.productId, l.variantId)}>{bn.store.remove}</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <CheckoutForm source="store" defaults={defaults}
        lines={lines.map((l) => ({ productId: l.productId, variantId: l.variantId, qty: l.qty, unitPrice: l.snap.unitPrice, delivery: l.snap.delivery }))}
        onQuote={(q) => cart.reprice(q.products)} onProblem={setProblemId} onOrdered={() => cart.clear()} />
    </div>
  );
}
