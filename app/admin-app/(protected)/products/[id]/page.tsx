import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/admin/auth";
import { cloudinaryConfig } from "@/lib/cloudinary";
import { connectDb } from "@/lib/db";
import { Product } from "@/lib/models/product";
import { getSettings } from "@/lib/settings";
import { ProductTabs } from "./tabs";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  await connectDb();
  const p = await Product.findOne({ _id: id, deletedAt: null }).lean();
  if (!p) notFound();
  const { categories } = await getSettings();
  return (
    <>
      <h1 className="text-3xl text-maroon">Edit product</h1>
      <ProductTabs id={id} active="details" />
      <ProductForm
        key={p.revision}
        categories={categories}
        cloudName={cloudinaryConfig()?.cloudName ?? null}
        product={{
          id,
          revision: p.revision,
          everPublished: p.publishedAt !== null,
          data: {
            name: p.name, slug: p.slug, categorySlug: p.categorySlug,
            price: p.price, compareAtPrice: p.compareAtPrice ?? null,
            images: p.images.map(({ publicId, width, height, alt, color }) => ({ publicId, width, height, alt: alt ?? "", color })),
            shortDescription: p.shortDescription,
            variants: p.variants.map((v) => ({ id: v.id, label: v.label, imageIndex: v.imageIndex ?? null, stock: v.stock ?? null })),
            trackStock: p.trackStock,
            delivery: { mode: p.delivery.mode, insideDhaka: p.delivery.insideDhaka ?? null, outsideDhaka: p.delivery.outsideDhaka ?? null },
            status: p.status, showInStore: p.showInStore, featured: p.featured,
            seo: { title: p.seo.title, description: p.seo.description, ogImageIndex: p.seo.ogImageIndex, noindex: p.seo.noindex },
          },
        }}
      />
    </>
  );
}
