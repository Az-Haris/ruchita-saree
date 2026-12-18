import type { Metadata } from "next";
import { ProductBrowser } from "@/components/store/product-browser";
import { bn } from "@/lib/i18n/bn";
import { getSettings } from "@/lib/settings";
import { getStoreProducts } from "@/lib/store";

export const revalidate = 86400;
export async function generateMetadata(): Promise<Metadata> {
  const { siteName } = await getSettings();
  return { title: siteName ? `${bn.store.products} | ${siteName}` : bn.store.products, alternates: { canonical: "/products" } };
}

export default async function ProductsPage() {
  const [products, { categories }] = await Promise.all([getStoreProducts(), getSettings()]);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8">
      <h1 className="mb-6 text-4xl text-maroon">{bn.store.products}</h1>
      <ProductBrowser products={products} categories={categories.map(({ slug, name }) => ({ slug, name }))} />
    </div>
  );
}
