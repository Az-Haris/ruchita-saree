import { requireAdmin } from "@/lib/admin/auth";
import { SignOutButton } from "./sign-out-button";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/60 bg-cream px-4 py-2">
        <div className="min-w-0">
          <span className="font-semibold text-maroon">Admin</span>
          <span className="ml-3 break-all text-sm">{admin.email}</span>
        </div>
        <SignOutButton />
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </>
  );
}
