import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh every public page that shows this product, including pages at its old slugs. */
export function revalidateProduct(slugs: string[]) {
  for (const slug of new Set(slugs)) revalidatePath(`/products/${slug}`);
  revalidatePath("/products");
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
}

export function revalidatePublicSite() {
  revalidatePath("/", "layout");
}
