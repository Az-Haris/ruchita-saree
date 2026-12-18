"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { cart, cartCount, drawer, useCart, useDrawerOpen } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { bn } from "@/lib/i18n/bn";

export function CartButton() {
  const lines = useCart();
  const count = cartCount(lines);
  return (
    <button type="button" onClick={() => drawer.set(true)} aria-label={`${bn.store.cart}, ${count}`}
      className="relative flex size-12 items-center justify-center text-maroon">
      <svg aria-hidden viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 8h14l-1 12H6zM9 8V6a3 3 0 016 0v2" />
      </svg>
      {count > 0 && (
        // keyed on the count so the bump animation replays on every change
        <span key={count} data-testid="cart-count" className="bump absolute right-0.5 top-1 flex min-w-5 items-center justify-center rounded-full bg-maroon px-1 text-xs font-semibold leading-5 text-ivory">
          {count}
        </span>
      )}
    </button>
  );
}

export function CartDrawer() {
  const open = useDrawerOpen();
  const lines = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const subtotal = lines.reduce((s, l) => s + l.snap.unitPrice * l.qty, 0);
  const step = "flex size-12 items-center justify-center rounded-md border border-gold text-xl disabled:opacity-40";
  return (
    <dialog ref={ref} onClose={() => drawer.set(false)}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
      aria-label={bn.store.cart} className="drawer m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-ivory p-0 text-ink">
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-gold/60 px-4">
          <h2 className="text-2xl text-maroon">{bn.store.cart}</h2>
          <button type="button" className="flex size-12 items-center justify-center text-2xl" aria-label={bn.store.close} onClick={() => ref.current?.close()}>×</button>
        </div>
        {lines.length === 0 ? (
          <p className="flex-1 p-6 text-center">{bn.store.cartEmpty}</p>
        ) : (
          <ul className="flex-1 divide-y divide-gold/30 overflow-y-auto px-4">
            {lines.map((l) => (
              <li key={`${l.productId}:${l.variantId}`} data-testid="cart-line" className="flex gap-3 py-4">
                <div className="relative aspect-[4/5] w-20 shrink-0 self-start overflow-hidden rounded" style={{ backgroundColor: l.snap.image?.color }}>
                  {l.snap.image?.src && <Image src={l.snap.image.src} alt="" fill sizes="80px" className="object-cover" />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-semibold">{l.snap.name}</span>
                  {l.snap.variantLabel && <span className="text-sm">{l.snap.variantLabel}</span>}
                  <span className="text-sm">{formatPrice(l.snap.unitPrice)}</span>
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
        )}
        {lines.length > 0 && (
          <div className="border-t border-gold/60 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="mb-1 flex justify-between text-lg font-semibold"><span>{bn.checkout.subtotal}</span><span data-testid="drawer-subtotal">{formatPrice(subtotal)}</span></p>
            <p className="mb-3 text-sm">{bn.store.deliveryAtCheckout}</p>
            <Link href="/checkout" onClick={() => drawer.set(false)} data-testid="go-checkout"
              className="flex min-h-14 items-center justify-center rounded-md bg-maroon text-lg font-semibold text-ivory">{bn.store.checkoutNow}</Link>
          </div>
        )}
      </div>
    </dialog>
  );
}
