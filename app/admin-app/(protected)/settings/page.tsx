import { GeneralForm } from "@/components/admin/general-form";
import { requireAdmin } from "@/lib/admin/auth";
import { cloudinaryConfig } from "@/lib/cloudinary";
import { getSettings } from "@/lib/settings";

export default async function GeneralSettingsPage() {
  await requireAdmin();
  const { siteName, logo, phone, email, social, announcement } = await getSettings();
  return (
    <GeneralForm
      initial={{ siteName, logo, phone, email, social, announcement }}
      cloudName={cloudinaryConfig()?.cloudName ?? null}
    />
  );
}
