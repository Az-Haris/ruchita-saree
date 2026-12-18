import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { SignOutButton } from "./sign-out-button";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const link = "flex min-h-12 items-center px-3 font-semibold text-maroon";
  return (
    <>
      <header className="border-b border-gold/60 bg-cream px-4 py-2 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 break-all text-sm">{admin.email}</span>
          <SignOutButton />
        </div>
        <nav className="-mx-3 flex flex-wrap">
          <Link href="/" className={link}>Dashboard</Link>
          <Link href="/orders" className={link}>Orders</Link>
          <Link href="/products" className={link}>Products</Link>
          <Link href="/settings" className={link}>Settings</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </>
  );
}
