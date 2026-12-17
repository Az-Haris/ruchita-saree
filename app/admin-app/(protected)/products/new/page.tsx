import { ProductForm } from "@/components/admin/product-form";
import { requireAdmin } from "@/lib/admin/auth";
import { cloudinaryConfig } from "@/lib/cloudinary";
import { getSettings } from "@/lib/settings";

export default async function NewProductPage() {
  await requireAdmin();
  const { categories } = await getSettings();
  return (
    <>
      <h1 className="mb-6 text-3xl text-maroon">New product</h1>
      <ProductForm product={null} categories={categories} cloudName={cloudinaryConfig()?.cloudName ?? null} />
    </>
  );
}
