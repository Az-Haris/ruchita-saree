import Image from "next/image";
import Link from "next/link";
import { imageUrl } from "@/lib/image-url";
import { WovenDivider } from "@/components/ui/woven-divider";
import { getSettings } from "@/lib/settings";

export const revalidate = 86400;

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { siteName, logo } = await getSettings();
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  return (
    <div className="flex min-h-dvh flex-col">
      <header>
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-center px-4">
          {logo && cloudName ? (
            <Link href="/" className="flex min-h-12 items-center">
              <Image
                src={imageUrl(cloudName, logo.publicId)}
                alt={logo.alt || siteName}
                width={logo.width}
                height={logo.height}
                sizes="160px"
                className="h-10 w-auto"
                preload
              />
            </Link>
          ) : siteName && (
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
