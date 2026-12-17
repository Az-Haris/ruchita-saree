import { CategoriesForm } from "@/components/admin/categories-form";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/settings";

export default async function CategoriesPage() {
  await requireAdmin();
  const { categories } = await getSettings();
  return <CategoriesForm initial={categories.map(({ id, name, slug }) => ({ id, name, slug }))} />;
}
