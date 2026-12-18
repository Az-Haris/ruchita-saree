"use client";

import { useState, useSyncExternalStore } from "react";
import { bn } from "@/lib/i18n/bn";
import type { StoreProduct } from "@/lib/store";
import { ProductCard } from "./product-card";

type Sort = "newest" | "low" | "high";

// The chosen category lives in the URL hash, so /products#jamdani works from the menu
// while the page itself stays static. Filtering never refetches anything.
const hashListeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  hashListeners.add(l);
  window.addEventListener("hashchange", l);
  return () => { hashListeners.delete(l); window.removeEventListener("hashchange", l); };
};
const readHash = () => decodeURIComponent(location.hash.slice(1));
function setHash(slug: string) {
  history.replaceState(history.state, "", slug ? `#${slug}` : location.pathname);
  hashListeners.forEach((l) => l());
}

export function ProductBrowser({ products, categories }: { products: StoreProduct[]; categories: { slug: string; name: string }[] }) {
  const hash = useSyncExternalStore(subscribe, readHash, () => "");
  const [sort, setSort] = useState<Sort>("newest");
  const active = categories.some((c) => c.slug === hash) ? hash : "";
  const shown = products
    .filter((p) => !active || p.categorySlug === active)
    .toSorted((a, b) => (sort === "low" ? a.price - b.price : sort === "high" ? b.price - a.price : b.createdAt - a.createdAt));
  const chip = (on: boolean) =>
    `flex min-h-12 shrink-0 items-center rounded-full border px-5 text-sm transition-colors duration-200 ease-silk ${on ? "border-maroon bg-maroon text-ivory" : "border-gold"}`;
  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {categories.length > 0 && (
          <div role="group" aria-label={bn.store.categories} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            <button type="button" className={chip(active === "")} aria-pressed={active === ""} onClick={() => setHash("")}>{bn.store.all}</button>
            {categories.map((c) => (
              <button key={c.slug} type="button" className={chip(active === c.slug)} aria-pressed={active === c.slug} onClick={() => setHash(c.slug)}>{c.name}</button>
            ))}
          </div>
        )}
        <label className="flex items-center gap-2 text-sm">
          {bn.store.sort}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="min-h-12 rounded-md border border-gold bg-ivory px-3">
            <option value="newest">{bn.store.sortNewest}</option>
            <option value="low">{bn.store.sortPriceLow}</option>
            <option value="high">{bn.store.sortPriceHigh}</option>
          </select>
        </label>
      </div>
      {shown.length === 0 ? (
        <p className="py-16 text-center">{products.length === 0 ? bn.store.noProducts : bn.store.noMatch}</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((p, i) => <li key={p.id} className="min-w-0"><ProductCard product={p} priority={i < 2} /></li>)}
        </ul>
      )}
    </>
  );
}
