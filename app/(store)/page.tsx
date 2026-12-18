import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { ProductCard } from "@/components/store/product-card";
import { WovenDivider } from "@/components/ui/woven-divider";
import { bn } from "@/lib/i18n/bn";
import { ogFromUrl, ogImageUrl, siteJsonLd } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { baseUrl, getStoreProducts } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const description = s.homeHero.subheading || s.brandStory.text.slice(0, 160) || undefined;
  const ogImage = s.homeHero.image ? ogImageUrl(s.homeHero.image.publicId) : ogFromUrl((await getStoreProducts())[0]?.images[0]?.src ?? "");
  const title = s.siteName || undefined;
  return {
    title: title ? { absolute: title } : undefined, description, alternates: { canonical: "/" },
    openGraph: { type: "website", title, description, url: "/", siteName: s.siteName || undefined, ...(ogImage && { images: [{ url: ogImage, width: 1200, height: 630 }] }) },
  };
}

export default async function HomePage() {
  const [products, s] = await Promise.all([getStoreProducts(), getSettings()]);
  const hero = s.homeHero;
  const heroSrc = hero.image ? baseUrl(hero.image.publicId) : "";
  const featured = products.filter((p) => p.featured).slice(0, 8);
  const newest = products.slice(0, 4);
  const tiles = s.categories
    .map((c) => ({ ...c, cover: products.find((p) => p.categorySlug === c.slug)?.images[0] }))
    .filter((c) => c.cover);
  const section = "mx-auto max-w-6xl px-4 pt-14";
  const grid = (list: typeof products, offset = 0) => (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4">
      {list.map((p, i) => <li key={p.id} className="min-w-0"><ProductCard product={p} priority={offset + i < 2} /></li>)}
    </ul>
  );
  return (
    <>
      <JsonLd data={siteJsonLd({ siteName: s.siteName, logoId: s.logo?.publicId ?? null, phone: s.phone, social: Object.values(s.social).filter(Boolean) })} />
      <section className="jamdani relative overflow-hidden bg-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-10 md:grid-cols-2 md:py-16">
          <div className="text-center md:text-left">
            <h1 className="text-4xl text-maroon sm:text-5xl">{hero.heading || s.siteName || bn.homeLine}</h1>
            <p className="mt-3 text-lg">{hero.subheading || bn.homeLine}</p>
            <Link href="/products" className="mt-6 inline-flex min-h-12 items-center rounded-md bg-maroon px-7 font-semibold text-ivory">{hero.buttonLabel || bn.store.shopAll}</Link>
          </div>
          {hero.image && heroSrc && (
            <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-xl" style={{ backgroundColor: hero.image.color }}>
              <Image src={heroSrc} alt={hero.image.alt || s.siteName} fill sizes="(min-width: 768px) 384px, 90vw" priority fetchPriority="high" className="object-cover" />
            </div>
          )}
        </div>
      </section>

      {products.length === 0 && <p className="py-20 text-center">{bn.store.noProducts}</p>}

      {tiles.length > 0 && (
        <section className={section}>
          <h2 className="mb-5 text-center text-3xl text-maroon">{bn.store.categories}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map((c) => (
              <li key={c.id}>
                <Link href={`/products#${c.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-lg" style={{ backgroundColor: c.cover!.color }}>
                  {c.cover!.src && <Image src={c.cover!.src} alt="" fill sizes="(min-width: 640px) 280px, 50vw" className="object-cover" />}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-3 pt-10 text-center font-heading text-xl text-ivory">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {featured.length > 0 && (
        <section className={section}>
          <h2 className="mb-5 text-center text-3xl text-maroon">{bn.store.featured}</h2>
          {grid(featured)}
        </section>
      )}

      {newest.length > 0 && (
        <section className={section}>
          <h2 className="mb-5 text-center text-3xl text-maroon">{bn.store.newArrivals}</h2>
          {grid(newest, featured.length)}
        </section>
      )}

      {(s.brandStory.title || s.brandStory.text) && (
        <section className="mt-14 bg-rose/50 py-12">
          <div className="mx-auto max-w-2xl px-4 text-center">
            {s.brandStory.title && <h2 className="text-3xl text-maroon">{s.brandStory.title}</h2>}
            <WovenDivider className="mx-auto my-4 max-w-40" />
            {s.brandStory.text && <p className="whitespace-pre-line">{s.brandStory.text}</p>}
          </div>
        </section>
      )}

      <section className={section}>
        <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-sm">
          {bn.store.trust.map((t) => <li key={t} className="flex min-h-12 items-center gap-2"><span aria-hidden className="text-gold">◆</span>{t}</li>)}
        </ul>
      </section>
    </>
  );
}
