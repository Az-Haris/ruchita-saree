import "server-only";
import { cache } from "react";
import { draftSchema, starterBlocks, type Block } from "./blocks/schema";
import { connectDb } from "./db";
import { Product, type ProductDoc } from "./models/product";

type Lean = ProductDoc & { _id: unknown };

/** Only what a public page may see. Exact stock counts stay on the server. */
export function toLandingProduct(p: Lean) {
  return {
    id: String(p._id),
    slug: p.slug,
    name: p.name,
    price: p.price,
    compareAtPrice: p.compareAtPrice ?? null,
    shortDescription: p.shortDescription,
    images: p.images.map(({ publicId, width, height, alt, color }) => ({ publicId, width, height, alt: alt || p.name, color })),
    variants: p.variants.map((v) => ({ id: v.id, label: v.label, soldOut: p.trackStock && (v.stock ?? 0) <= 0 })),
    delivery: { mode: p.delivery.mode, insideDhaka: p.delivery.insideDhaka ?? null, outsideDhaka: p.delivery.outsideDhaka ?? null },
    seo: { title: p.seo.title, description: p.seo.description, noindex: p.seo.noindex, ogImageIndex: p.seo.ogImageIndex },
  };
}
export type LandingProduct = ReturnType<typeof toLandingProduct>;

export function parseLanding(blocks: unknown[] | undefined, stickyBar: boolean | undefined): { blocks: Block[]; stickyBar: boolean } {
  const parsed = draftSchema.safeParse({ blocks: blocks ?? [], stickyBar: stickyBar ?? true });
  return parsed.success && parsed.data.blocks.length > 0
    ? (parsed.data as { blocks: Block[]; stickyBar: boolean })
    : { blocks: starterBlocks(), stickyBar: stickyBar ?? true };
}

export const getPublishedLanding = cache(async (slug: string) => {
  await connectDb();
  const p = await Product.findOne({ slug, status: "published", deletedAt: null }).lean();
  if (!p) return null;
  return { product: toLandingProduct(p), ...parseLanding(p.landing?.blocks, p.landing?.stickyBar) };
});
