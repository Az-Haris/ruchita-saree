import { NotificationsForm } from "@/components/admin/notifications-form";
import { requireAdmin } from "@/lib/admin/auth";
import { getNotificationFormState } from "@/lib/notify/settings";

export default async function NotificationsPage() {
  await requireAdmin();
  return <NotificationsForm initial={await getNotificationFormState()} />;
}
