"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { track as pixel } from "@/lib/pixel";
import { cart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { bn } from "@/lib/i18n/bn";
import type { StoreProduct } from "@/lib/store";

export default function ProductPopup({ product, onClose }: { product: StoreProduct; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const free = product.variants.filter((v) => !v.soldOut);
  const [variantId, setVariantId] = useState<string | null>(free.length === 1 ? free[0].id : null);
  const [qty, setQty] = useState(1);
  const [slide, setSlide] = useState(0);
  const [added, setAdded] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
    return () => clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    pixel("ViewContent", [{ id: product.id, quantity: 1, item_price: product.price }]);
  }, [product.id, product.price]);

  const goTo = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: "smooth" });
  function pick(id: string) {
    setVariantId(id);
    setHint(false);
    const idx = product.variants.find((v) => v.id === id)?.imageIndex;
    if (idx != null && idx < product.images.length) goTo(idx);
  }

  function add() {
    if (product.variants.length > 0 && !variantId) return setHint(true);
    const variant = product.variants.find((v) => v.id === variantId);
    const image = product.images[variant?.imageIndex ?? 0] ?? product.images[0];
    cart.add({
      productId: product.id, variantId, qty,
      snap: {
        name: product.name, slug: product.slug, variantLabel: variant?.label ?? "", unitPrice: product.price,
        delivery: product.delivery,
        image: image ? { src: image.src, width: image.width, height: image.height, color: image.color } : null,
      },
    });
    pixel("AddToCart", [{ id: product.id, quantity: qty, item_price: product.price }]);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1600);
  }

  // Swipe down on the handle area to close. The sheet follows the finger, then springs back or leaves.
  const down = (e: React.PointerEvent) => { drag.current = { y: e.clientY, t: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    sheet.current.style.transform = `translateY(${Math.max(0, e.clientY - drag.current.y)}px)`;
  };
  const up = (e: React.PointerEvent) => {
    if (!drag.current || !sheet.current) return;
    const dy = e.clientY - drag.current.y;
    const fast = dy / Math.max(1, e.timeStamp - drag.current.t) > 0.6;
    drag.current = null;
    sheet.current.style.transform = "";
    if (dy > 120 || (dy > 40 && fast)) dialog.current?.close();
  };

  const canAdd = !product.soldOut;
  const step = "flex size-12 items-center justify-center rounded-md border border-gold text-xl disabled:opacity-40";
  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}
      aria-label={product.name}
      className="sheet fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-ivory p-0 text-ink md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[88dvh] md:max-w-3xl md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl">
      <div ref={sheet} className="flex max-h-[inherit] flex-col transition-transform duration-200 ease-silk md:flex-row">
        <div className="relative md:w-1/2 md:shrink-0">
          <div className="absolute inset-x-0 top-0 z-10 flex touch-none items-start justify-between md:hidden"
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <span className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-ivory/80 shadow" aria-hidden />
          </div>
          <button type="button" aria-label={bn.store.close} onClick={() => dialog.current?.close()}
            className="absolute right-2 top-2 z-20 flex size-12 items-center justify-center rounded-full bg-ivory/90 text-2xl">×</button>
          <div ref={track} onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
            className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
            {product.images.map((image, i) => (
              <div key={i} className="relative aspect-[4/5] w-full shrink-0 snap-center" style={{ backgroundColor: image.color }}>
                {image.src && <Image src={image.src} alt={image.alt} fill sizes="(min-width: 768px) 384px, 100vw" className="object-cover" priority={i === 0} />}
              </div>
            ))}
          </div>
          {product.images.length > 1 && (
            <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5" aria-hidden>
              {product.images.map((_, i) => <span key={i} className={`size-2 rounded-full ${i === slide ? "bg-maroon" : "bg-ivory/80"}`} />)}
            </div>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div>
            <h2 className="text-3xl text-maroon">{product.name}</h2>
            <p className="mt-1 flex flex-wrap items-baseline gap-3">
              <span className="text-2xl font-semibold">{formatPrice(product.price)}</span>
              {product.compareAtPrice && <s className="opacity-70">{formatPrice(product.compareAtPrice)}</s>}
            </p>
          </div>
          {product.shortDescription && <p className="whitespace-pre-line text-sm">{product.shortDescription}</p>}
          {product.variants.length > 0 && (
            <fieldset>
              <legend className="mb-2 font-semibold">{bn.checkout.variant}</legend>
              <div className="grid grid-cols-2 gap-2">
                {product.variants.map((v) => (
                  <label key={v.id} className={`flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-md border p-2 text-center has-focus-visible:outline-2 has-focus-visible:outline-maroon ${variantId === v.id ? "border-maroon bg-rose" : "border-gold"} ${v.soldOut ? "cursor-not-allowed opacity-50" : ""}`}>
                    <input type="radio" name="popup-variant" className="sr-only" disabled={v.soldOut} checked={variantId === v.id} onChange={() => pick(v.id)} />
                    {v.label}
                    {v.soldOut && <span className="text-xs">{bn.store.soldOut}</span>}
                  </label>
                ))}
              </div>
              {hint && <p role="alert" className="mt-2 text-sm text-maroon">{bn.store.pickVariant}</p>}
            </fieldset>
          )}
          <div className="flex items-center justify-between">
            <span className="font-semibold">{bn.checkout.quantity}</span>
            <div className="flex items-center gap-1">
              <button type="button" className={step} aria-label={bn.checkout.decrease} disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
              <output className="w-10 text-center tabular-nums">{qty}</output>
              <button type="button" className={step} aria-label={bn.checkout.increase} disabled={qty >= 99} onClick={() => setQty(qty + 1)}>+</button>
            </div>
          </div>
          <button type="button" onClick={add} disabled={!canAdd} data-testid="add-to-cart"
            className={`flex min-h-14 items-center justify-center rounded-md px-5 text-lg font-semibold transition-colors duration-200 ease-silk disabled:opacity-60 ${added ? "bg-gold/30 text-ink" : "bg-maroon text-ivory"}`}>
            {!canAdd ? bn.store.soldOut : added ? bn.store.added : bn.addToCart}
          </button>
        </div>
      </div>
    </dialog>
  );
}
