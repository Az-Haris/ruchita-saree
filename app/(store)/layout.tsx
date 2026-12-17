import Link from "next/link";
import { WovenDivider } from "@/components/ui/woven-divider";
import { getPublicSettings } from "@/lib/settings";

export const revalidate = 86400;

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { siteName } = await getPublicSettings();
  return (
    <div className="flex min-h-dvh flex-col">
      <header>
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-center px-4">
          {siteName && (
            <Link href="/" className="flex min-h-12 items-center font-heading text-2xl text-maroon">
              {siteName}
            </Link>
          )}
        </div>
        <WovenDivider />
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-cream">
        <WovenDivider />
        <div className="mx-auto max-w-6xl px-4 py-8 text-center text-sm">{siteName}</div>
      </footer>
    </div>
  );
}
