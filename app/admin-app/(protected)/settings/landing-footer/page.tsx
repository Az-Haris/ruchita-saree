import { FooterForm } from "@/components/admin/footer-form";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/settings";

export default async function LandingFooterPage() {
  await requireAdmin();
  return <FooterForm initial={(await getSettings()).landingFooter} />;
}
