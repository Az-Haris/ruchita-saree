"use client";

import Image from "next/image";
import { formatPrice } from "@/lib/format";
import { bn } from "@/lib/i18n/bn";
import type { StoreProduct } from "@/lib/store";
import { useOpenProduct } from "./popup-provider";

export function ProductCard({ product, priority = false }: { product: StoreProduct; priority?: boolean }) {
  const open = useOpenProduct();
  const [first, second] = product.images;
  return (
    <button type="button" onClick={() => open(product)} data-testid="product-card" aria-label={product.name}
      className="group flex w-full min-w-0 flex-col items-stretch gap-2 text-left">
      <span className="relative block aspect-[4/5] w-full overflow-hidden rounded-lg" style={{ backgroundColor: first?.color ?? "#F1E9DC" }}>
        {first?.src && (
          <Image src={first.src} alt="" fill sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw" priority={priority}
            className="object-cover transition-opacity duration-300 ease-silk" />
        )}
        {second?.src && (
          <Image src={second.src} alt="" fill sizes="280px" loading="lazy"
            className="hidden object-cover opacity-0 transition-opacity duration-300 ease-silk md:block md:group-hover:opacity-100" />
        )}
        {product.soldOut && <span className="absolute left-2 top-2 rounded-full bg-ink px-3 text-xs leading-6 text-ivory">{bn.store.soldOut}</span>}
      </span>
      <span className="text-sm">{product.name}</span>
      <span className="flex flex-wrap items-baseline gap-2 text-sm">
        <span className="font-semibold">{formatPrice(product.price)}</span>
        {product.compareAtPrice && <s className="opacity-60">{formatPrice(product.compareAtPrice)}</s>}
      </span>
    </button>
  );
}
