import type { MetadataRoute } from "next";
import { connectDb } from "@/lib/db";
import { Product } from "@/lib/models/product";
import { siteUrl } from "@/lib/seo";

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = siteUrl();
  await connectDb();
  const products = await Product.find({ status: "published", deletedAt: null, "seo.noindex": { $ne: true } })
    .select("slug updatedAt").sort({ createdAt: -1 }).lean();
  return [
    { url, changeFrequency: "weekly", priority: 1 },
    { url: `${url}/products`, changeFrequency: "daily", priority: 0.8 },
    ...products.map((p) => ({ url: `${url}/products/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.9 })),
  ];
}
