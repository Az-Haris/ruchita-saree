"use client";

import { useRef, useState, type FormEvent } from "react";
import { formatPrice } from "@/lib/format";
import { bn } from "@/lib/i18n/bn";
import { customerFields } from "@/lib/order-schema";
import { trackInitiateCheckout } from "@/lib/pixel";
import { toEnglishDigits } from "@/lib/phone";
import { orderTotals, type DeliveryCharges, type DeliveryRule, type Zone } from "@/lib/pricing";
import type { Quote } from "@/lib/orders/create";

export type CheckoutLine = {
  productId: string; variantId: string | null; qty: number; unitPrice: number; delivery: DeliveryRule;
};
type Variant = { id: string; label: string; soldOut: boolean };
type Props = {
  defaults: DeliveryCharges;
  preview?: boolean;
  onQuote?: (quote: Quote) => void;
  onProblem?: (productId: string) => void;
  onOrdered?: () => void;
} & (
  | { source: "landing"; product: { id: string; price: number; delivery: DeliveryRule; variants: Variant[] } }
  | { source: "store"; lines: CheckoutLine[] }
);

const t = bn.checkout;
const field = "min-h-12 w-full rounded-md border border-gold bg-ivory px-3 text-base aria-invalid:border-maroon aria-invalid:ring-1 aria-invalid:ring-maroon";
type Errors = Partial<Record<"name" | "phone" | "address" | "zone" | "variant", string>>;

const clock = () => performance.now();

function cookie(name: string) {
  return document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";
}
function tracking() {
  const q = new URLSearchParams(window.location.search);
  const utm = (k: string) => (q.get(`utm_${k}`) ?? "").slice(0, 300);
  const fbclid = q.get("fbclid");
  return {
    fbp: cookie("_fbp").slice(0, 300),
    fbc: (cookie("_fbc") || (fbclid ? `fb.1.${Date.now()}.${fbclid}` : "")).slice(0, 600),
    eventSourceUrl: window.location.href.slice(0, 2000),
    utm: { source: utm("source"), medium: utm("medium"), campaign: utm("campaign"), content: utm("content"), term: utm("term") },
  };
}

export function CheckoutForm(props: Props) {
  const product = props.source === "landing" ? props.product : null;
  const firstFree = product?.variants.filter((v) => !v.soldOut) ?? [];
  const [variantId, setVariantId] = useState<string | null>(firstFree.length === 1 ? firstFree[0].id : null);
  const [qty, setQty] = useState(1);
  const [values, setValues] = useState({ name: "", phone: "", address: "", note: "", website: "" });
  const [zone, setZone] = useState<Zone | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const startedAt = useRef<number | null>(null);
  // One key per set of order contents: a retry after a dropped connection reuses it.
  const attempt = useRef<{ key: string; signature: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const base: CheckoutLine[] = props.source === "landing"
    ? [{ productId: props.product.id, variantId, qty, unitPrice: props.product.price, delivery: props.product.delivery }]
    : props.lines;
  const lines = base.map((line) => {
    const fresh = quote?.products.find((p) => p.id === line.productId);
    return fresh ? { ...line, unitPrice: fresh.price, delivery: fresh.delivery } : line;
  });
  const defaults = quote?.defaults ?? props.defaults;
  const totalFor = (z: Zone) => orderTotals(lines, z, defaults);
  const totals = zone ? totalFor(zone) : null;
  const subtotal = totalFor("inside_dhaka").subtotal;
  const allSoldOut = !!product && product.variants.length > 0 && firstFree.length === 0;

  const set = (key: keyof typeof values) => (value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || props.preview) return;
    setMessage("");
    const next: Errors = {};
    for (const key of ["name", "phone", "address"] as const) {
      const result = customerFields[key].safeParse(values[key]);
      if (!result.success) next[key] = bn.errors[key];
    }
    if (!zone) next.zone = bn.errors.zone;
    if (product && product.variants.length > 0 && !variantId) next.variant = bn.errors.variant;
    setErrors(next);
    if (Object.values(next).some(Boolean) || !zone || !totals) {
      requestAnimationFrame(() => {
        const el = form.current?.querySelector<HTMLElement>("[data-error]");
        el?.scrollIntoView({ block: "center" });
      });
      return;
    }

    const content = {
      ...values, zone, source: props.source,
      items: lines.map(({ productId, variantId: v, qty: n }) => ({ productId, variantId: v, qty: n })),
    };
    const signature = JSON.stringify(content);
    if (attempt.current?.signature !== signature) attempt.current = { key: crypto.randomUUID(), signature };

    setBusy(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...content, idempotencyKey: attempt.current.key, expectedTotal: totals.total,
          elapsedMs: Math.round(clock() - (startedAt.current ?? clock())),
          tracking: tracking(),
        }),
      });
      const body = await response.json();
      if (response.ok && body.publicId) {
        props.onOrdered?.();
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- the thank-you page is a fresh document load
        window.location.assign(`/order/${body.publicId}`);
        return; // stay busy until the thank-you page loads
      }
      if (body.quote) { setQuote(body.quote); props.onQuote?.(body.quote); }
      if (body.productId) props.onProblem?.(body.productId);
      setMessage(body.error || bn.errors.network);
    } catch {
      setMessage(bn.errors.network);
    }
    setBusy(false);
  }

  const error = (key: keyof Errors) =>
    errors[key] && <p data-error role="alert" className="mt-1 text-sm text-maroon">{errors[key]}</p>;
  const touch = () => {
    startedAt.current ??= clock();
    trackInitiateCheckout(lines.map((l) => ({ id: l.productId, quantity: l.qty, item_price: l.unitPrice })));
  };
  const card = (selected: boolean) =>
    `flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-md border p-3 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-maroon ${selected ? "border-maroon bg-rose" : "border-gold bg-ivory"}`;

  return (
    <form ref={form} noValidate onSubmit={submit} onFocus={touch} onPointerDown={touch} className="flex flex-col gap-5 text-left">
      {product && product.variants.length > 0 && (
        <fieldset>
          <legend className="mb-2 font-semibold">{t.variant}</legend>
          <div className="grid grid-cols-2 gap-2">
            {product.variants.map((v) => (
              <label key={v.id} className={`${card(variantId === v.id)} ${v.soldOut ? "cursor-not-allowed opacity-50" : ""}`}>
                <input type="radio" name="variant" className="sr-only" disabled={v.soldOut} checked={variantId === v.id}
                  onChange={() => { setVariantId(v.id); setErrors((e) => ({ ...e, variant: undefined })); }} />
                <span>{v.label}</span>
                {v.soldOut && <span className="text-xs">{t.soldOut}</span>}
              </label>
            ))}
          </div>
          {error("variant")}
        </fieldset>
      )}
      {product && (
        <div className="flex items-center justify-between">
          <span className="font-semibold">{t.quantity}</span>
          <div className="flex items-center gap-1">
            <button type="button" className="size-12 rounded-md border border-gold text-xl disabled:opacity-40" aria-label={t.decrease} disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</button>
            <output className="w-10 text-center tabular-nums">{qty}</output>
            <button type="button" className="size-12 rounded-md border border-gold text-xl disabled:opacity-40" aria-label={t.increase} disabled={qty >= 99} onClick={() => setQty(qty + 1)}>+</button>
          </div>
        </div>
      )}
      <div>
        <label className="flex flex-col gap-1.5 font-semibold">
          {t.name}
          <input className={`${field} font-normal`} name="name" autoComplete="name" value={values.name} onChange={(e) => set("name")(e.target.value)} aria-invalid={!!errors.name} />
        </label>
        {error("name")}
      </div>
      <div>
        <label className="flex flex-col gap-1.5 font-semibold">
          {t.phone}
          <input className={`${field} font-normal`} name="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="01XXXXXXXXX" value={values.phone} onChange={(e) => set("phone")(toEnglishDigits(e.target.value))} aria-invalid={!!errors.phone} />
        </label>
        {error("phone")}
      </div>
      <div>
        <label className="flex flex-col gap-1.5 font-semibold">
          {t.address}
          <textarea className={`${field} min-h-24 py-2 font-normal`} name="address" autoComplete="street-address" placeholder={t.addressHint} value={values.address} onChange={(e) => set("address")(e.target.value)} aria-invalid={!!errors.address} />
        </label>
        {error("address")}
      </div>
      <fieldset>
        <legend className="mb-2 font-semibold">{t.zone}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["inside_dhaka", "outside_dhaka"] as const).map((z) => {
            const amount = totalFor(z).deliveryCharge;
            return (
              <label key={z} data-zone={z} className={card(zone === z)}>
                <input type="radio" name="zone" className="sr-only" checked={zone === z}
                  onChange={() => { setZone(z); setErrors((e) => ({ ...e, zone: undefined })); }} />
                <span className="font-semibold">{z === "inside_dhaka" ? bn.insideDhaka : bn.outsideDhaka}</span>
                <span className="text-sm">{amount === 0 ? t.freeDelivery : formatPrice(amount)}</span>
              </label>
            );
          })}
        </div>
        {error("zone")}
      </fieldset>
      <label className="flex flex-col gap-1.5 font-semibold">
        {t.note}
        <textarea className={`${field} min-h-16 py-2 font-normal`} name="note" value={values.note} maxLength={600} onChange={(e) => set("note")(e.target.value)} />
      </label>
      <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => set("website")(e.target.value)} /></label>
      </div>

      <dl className="space-y-1 border-t border-gold/60 pt-4">
        <div className="flex justify-between"><dt>{t.subtotal}</dt><dd data-testid="subtotal">{formatPrice(subtotal)}</dd></div>
        <div className="flex justify-between"><dt>{t.delivery}</dt><dd data-testid="delivery">{totals ? (totals.deliveryCharge === 0 ? t.freeDelivery : formatPrice(totals.deliveryCharge)) : "—"}</dd></div>
        <div className="flex justify-between text-lg font-semibold"><dt>{t.total}</dt><dd data-testid="total">{formatPrice(totals?.total ?? subtotal)}</dd></div>
      </dl>
      {message && <p role="alert" className="rounded-md bg-rose p-3 text-sm text-maroon">{message}</p>}
      <button type="submit" disabled={busy || allSoldOut} aria-busy={busy}
        className="flex min-h-14 items-center justify-center gap-2 rounded-md bg-maroon px-5 text-lg font-semibold text-ivory transition-opacity disabled:opacity-60">
        {busy && <span aria-hidden className="size-5 animate-spin rounded-full border-2 border-ivory border-t-transparent" />}
        {allSoldOut ? t.soldOut : busy ? t.sending : `${bn.confirmOrder} · ${formatPrice(totals?.total ?? subtotal)}`}
      </button>
      <p className="text-center text-sm">{bn.cashOnDelivery}</p>
    </form>
  );
}
