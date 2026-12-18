import { LimitsForm } from "@/components/admin/limits-form";
import { requireAdmin } from "@/lib/admin/auth";
import { getSettings } from "@/lib/settings";

export default async function OrderLimitsPage() {
  await requireAdmin();
  return <LimitsForm initial={(await getSettings()).orderLimits} />;
}
