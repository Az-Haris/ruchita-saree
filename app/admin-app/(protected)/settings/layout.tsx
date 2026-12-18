import Link from "next/link";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const link = "flex min-h-12 items-center rounded-md border border-gold/60 px-4 text-sm font-semibold";
  return (
    <>
      <h1 className="text-3xl text-maroon">Settings</h1>
      <nav className="my-4 flex flex-wrap gap-2">
        <Link href="/settings" className={link}>General</Link>
        <Link href="/settings/home" className={link}>Home page</Link>
        <Link href="/settings/categories" className={link}>Categories</Link>
        <Link href="/settings/delivery" className={link}>Delivery charges</Link>
        <Link href="/settings/notifications" className={link}>Notifications</Link>
        <Link href="/settings/pixel" className={link}>Facebook Pixel</Link>
        <Link href="/settings/landing-footer" className={link}>Landing footer</Link>
        <Link href="/settings/order-limits" className={link}>Order limits</Link>
      </nav>
      {children}
    </>
  );
}
