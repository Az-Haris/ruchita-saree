import Image from "next/image";
import Link from "next/link";
import { CartButton, CartDrawer } from "@/components/store/cart-ui";
import { Pixel } from "@/components/tracking/pixel";
import { PopupProvider } from "@/components/store/popup-provider";
import { WovenDivider } from "@/components/ui/woven-divider";
import { bn } from "@/lib/i18n/bn";
import { getSettings } from "@/lib/settings";
import { baseUrl } from "@/lib/store";

export const revalidate = 86400;

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { siteName, logo, announcement, categories, phone, email, social, pixelId } = await getSettings();
  const logoSrc = logo ? baseUrl(logo.publicId) : "";
  const nav = "flex min-h-12 shrink-0 items-center px-3 text-sm";
  const socials = Object.entries(social).filter(([, url]) => url);
  return (
    <PopupProvider>
      <div className="flex min-h-dvh flex-col">
        {announcement && <p className="bg-maroon px-4 py-2 text-center text-sm text-ivory">{announcement}</p>}
        <header>
          <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between px-4">
            <span className="size-12" aria-hidden />
            {logo && logoSrc ? (
              <Link href="/" className="flex min-h-12 items-center">
                <Image src={logoSrc} alt={logo.alt || siteName} width={logo.width} height={logo.height} sizes="160px" className="h-10 w-auto" priority />
              </Link>
            ) : (
              <Link href="/" className="flex min-h-12 items-center font-heading text-2xl text-maroon">{siteName || bn.store.home}</Link>
            )}
            <CartButton />
          </div>
          <nav aria-label={bn.store.nav} className="no-scrollbar mx-auto flex max-w-6xl justify-start overflow-x-auto px-1 sm:justify-center">
            <Link href="/" className={nav}>{bn.store.home}</Link>
            <Link href="/products" className={nav}>{bn.store.products}</Link>
            {categories.map((c) => <Link key={c.id} href={`/products#${c.slug}`} className={nav}>{c.name}</Link>)}
          </nav>
          <WovenDivider />
        </header>
        <div className="flex-1">{children}</div>
        <footer className="jamdani mt-16 bg-cream">
          <WovenDivider />
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-10 text-center text-sm">
            {siteName && <p className="font-heading text-2xl text-maroon">{siteName}</p>}
            {phone && <a className="flex min-h-12 items-center" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>}
            {email && <a className="flex min-h-12 items-center" href={`mailto:${email}`}>{email}</a>}
            {socials.length > 0 && (
              <div className="flex flex-wrap justify-center">
                {socials.map(([name, url]) => <a key={name} href={url} rel="noopener noreferrer" target="_blank" className="flex min-h-12 items-center px-3 capitalize underline">{name}</a>)}
              </div>
            )}
            <div className="flex flex-wrap justify-center">
              <Link href="/privacy" className="flex min-h-12 items-center px-3">{bn.store.privacy}</Link>
              <Link href="/terms" className="flex min-h-12 items-center px-3">{bn.store.terms}</Link>
              <Link href="/delivery-returns" className="flex min-h-12 items-center px-3">{bn.store.deliveryReturns}</Link>
            </div>
          </div>
        </footer>
      </div>
      <CartDrawer />
      <Pixel id={pixelId} />
    </PopupProvider>
  );
}
