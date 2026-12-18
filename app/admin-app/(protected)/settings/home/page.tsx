import { HomeForm } from "@/components/admin/home-form";
import { requireAdmin } from "@/lib/admin/auth";
import { cloudinaryConfig } from "@/lib/cloudinary";
import { getSettings } from "@/lib/settings";

export default async function HomeSettingsPage() {
  await requireAdmin();
  const { homeHero, brandStory } = await getSettings();
  return <HomeForm initial={{ homeHero, brandStory }} cloudName={cloudinaryConfig()?.cloudName ?? null} />;
}
