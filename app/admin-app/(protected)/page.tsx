import { requireAdmin } from "@/lib/admin/auth";

export default async function DashboardPage() {
  await requireAdmin();
  return (
    <>
      <h1 className="text-3xl text-maroon">Dashboard</h1>
      <p className="mt-2">You are signed in.</p>
    </>
  );
}
