import "server-only";
import { cache } from "react";
import { connectDb } from "./db";
import { Product, type ProductDoc } from "./models/product";
import type { DeliveryRule } from "./pricing";

export type StoreImage = { src: string; width: number; height: number; alt: string; color: string };
export type StoreProduct = {
  id: string;
  slug: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  shortDescription: string;
  images: StoreImage[];
  variants: { id: string; label: string; soldOut: boolean; imageIndex: number | null }[];
  soldOut: boolean;
  delivery: DeliveryRule;
  categorySlug: string;
  featured: boolean;
  createdAt: number;
};

/** Untransformed Cloudinary URL. The client image loader adds width, format and quality. */
export function baseUrl(publicId: string) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  return cloud ? `https://res.cloudinary.com/${cloud}/image/upload/${publicId}` : "";
}
export const toStoreImage = (i: { publicId: string; width: number; height: number; alt?: string; color: string }, fallbackAlt: string): StoreImage => ({
  src: baseUrl(i.publicId), width: i.width, height: i.height, alt: i.alt || fallbackAlt, color: i.color,
});

/** Public shape only: exact stock counts never leave the server. */
function toStoreProduct(p: ProductDoc & { _id: unknown }): StoreProduct {
  const variants = p.variants.map((v) => ({
    id: v.id, label: v.label, imageIndex: v.imageIndex ?? null, soldOut: p.trackStock && (v.stock ?? 0) <= 0,
  }));
  return {
    id: String(p._id), slug: p.slug, name: p.name, price: p.price, compareAtPrice: p.compareAtPrice ?? null,
    shortDescription: p.shortDescription,
    images: p.images.map((i) => toStoreImage(i, p.name)),
    variants,
    soldOut: p.trackStock && variants.length > 0 && variants.every((v) => v.soldOut),
    delivery: { mode: p.delivery.mode, insideDhaka: p.delivery.insideDhaka ?? null, outsideDhaka: p.delivery.outsideDhaka ?? null },
    categorySlug: p.categorySlug, featured: p.featured, createdAt: p.createdAt.getTime(),
  };
}

export const getStoreProducts = cache(async (): Promise<StoreProduct[]> => {
  await connectDb();
  const docs = await Product.find({ status: "published", showInStore: true, deletedAt: null }).sort({ createdAt: -1 }).lean();
  return docs.map(toStoreProduct);
});
