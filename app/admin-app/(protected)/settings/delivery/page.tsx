import { DeliveryForm } from "@/components/admin/delivery-form";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/settings";

export default async function DeliverySettingsPage() {
  await requireAdmin();
  return <DeliveryForm initial={(await getSettings()).delivery} />;
}
