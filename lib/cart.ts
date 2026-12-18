"use client";

import { useSyncExternalStore } from "react";
import type { DeliveryRule } from "./pricing";

const KEY = "saree-cart-v1";

export type CartLine = {
  productId: string;
  variantId: string | null;
  qty: number;
  /** Display only. Checkout and order creation re-read prices from the database. */
  snap: {
    name: string; slug: string; variantLabel: string; unitPrice: number; delivery: DeliveryRule;
    image: { src: string; width: number; height: number; color: string } | null;
  };
};

const EMPTY: CartLine[] = [];
let lines: CartLine[] = EMPTY;
let raw: string | null | undefined; // undefined: never read yet
const listeners = new Set<() => void>();

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
function valid(l: unknown): l is CartLine {
  const x = l as CartLine;
  return !!x && typeof x.productId === "string" && /^[a-f0-9]{24}$/.test(x.productId) &&
    (x.variantId === null || typeof x.variantId === "string") &&
    Number.isInteger(x.qty) && x.qty >= 1 && x.qty <= 99 &&
    !!x.snap && typeof x.snap.name === "string" && typeof x.snap.slug === "string" &&
    typeof x.snap.variantLabel === "string" && isNum(x.snap.unitPrice) && !!x.snap.delivery &&
    ["default", "free", "custom"].includes(x.snap.delivery.mode);
}

function read() {
  let next: string | null = null;
  try { next = localStorage.getItem(KEY); } catch { /* storage blocked: the cart lives for this tab only */ }
  if (next === raw) return;
  raw = next;
  try {
    const parsed: unknown = next ? JSON.parse(next) : [];
    lines = Array.isArray(parsed) ? parsed.filter(valid) : EMPTY;
  } catch { lines = EMPTY; }
  if (lines.length === 0) lines = EMPTY;
}
function write(next: CartLine[]) {
  lines = next.length ? next : EMPTY;
  raw = JSON.stringify(lines);
  try { localStorage.setItem(KEY, raw); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { read(); listener(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}
const getSnapshot = () => { read(); return lines; };

export const useCart = () => useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);

const same = (a: CartLine, productId: string, variantId: string | null) => a.productId === productId && a.variantId === variantId;

export const cart = {
  add(line: CartLine) {
    read();
    const found = lines.find((l) => same(l, line.productId, line.variantId));
    write(found
      ? lines.map((l) => (l === found ? { ...line, qty: Math.min(99, l.qty + line.qty) } : l))
      : [...lines, { ...line, qty: Math.min(99, line.qty) }]);
  },
  setQty(productId: string, variantId: string | null, qty: number) {
    read();
    write(lines.map((l) => (same(l, productId, variantId) ? { ...l, qty: Math.max(1, Math.min(99, qty)) } : l)));
  },
  remove(productId: string, variantId: string | null) {
    read();
    write(lines.filter((l) => !same(l, productId, variantId)));
  },
  /** Refresh display prices from the server's quote. */
  reprice(products: { id: string; price: number; delivery: DeliveryRule }[]) {
    read();
    write(lines.map((l) => {
      const p = products.find((x) => x.id === l.productId);
      return p ? { ...l, snap: { ...l.snap, unitPrice: p.price, delivery: p.delivery } } : l;
    }));
  },
  clear() { read(); write([]); },
};

export const cartCount = (list: CartLine[]) => list.reduce((n, l) => n + l.qty, 0);

/** Tiny open/close state for the drawer. */
let drawerOpen = false;
const drawerListeners = new Set<() => void>();
export const drawer = {
  set(open: boolean) { drawerOpen = open; drawerListeners.forEach((l) => l()); },
};
export const useDrawerOpen = () =>
  useSyncExternalStore((l) => { drawerListeners.add(l); return () => { drawerListeners.delete(l); }; }, () => drawerOpen, () => false);
