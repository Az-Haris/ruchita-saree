import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pixel, PixelEvent } from "@/components/tracking/pixel";
import { JsonLd } from "@/components/json-ld";
import { LandingPage } from "@/components/landing/landing-page";
import { connectDb } from "@/lib/db";
import { getPublishedLanding } from "@/lib/landing";
import { Product } from "@/lib/models/product";
import { productJsonLd, ogImageUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export const revalidate = 86400;
export const dynamicParams = true;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  await connectDb();
  const products = await Product.find({ status: "published", deletedAt: null }).select("slug").lean();
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getPublishedLanding((await params).slug);
  if (!data) return {};
  const { seo, name, shortDescription, slug, images } = data.product;
  const title = seo.title || name;
  const description = seo.description || shortDescription || undefined;
  const og = images[seo.ogImageIndex] ?? images[0];
  const ogImage = og ? ogImageUrl(og.publicId) : null;
  return {
    title, description,
    // Each landing page names itself as canonical, so ad parameters (?utm_..., ?fbclid=...) never split it.
    alternates: { canonical: `/products/${slug}` },
    robots: seo.noindex ? { index: false } : undefined,
    openGraph: { type: "website", title, description, url: `/products/${slug}`, ...(ogImage && { images: [{ url: ogImage, width: 1200, height: 630, alt: og?.alt || name }] }) },
    twitter: { card: ogImage ? "summary_large_image" : "summary", title, description, ...(ogImage && { images: [ogImage] }) },
  };
}

export default async function Page({ params }: Props) {
  const [data, settings] = await Promise.all([getPublishedLanding((await params).slug), getSettings()]);
  if (!data) notFound();
  const { id, price, name, slug, shortDescription, images, variants, seo } = data.product;
  const inStock = variants.length === 0 ? true : variants.some((v) => !v.soldOut);
  return (
    <>
      <LandingPage {...data} settings={settings} />
      <JsonLd data={productJsonLd({ name, slug, price, description: seo.description || shortDescription, imageIds: images.slice(0, 6).map((i) => i.publicId), inStock, brand: settings.siteName })} />
      <Pixel id={settings.pixelId} />
      {settings.pixelId && <PixelEvent event="ViewContent" items={[{ id, quantity: 1, item_price: price }]} />}
    </>
  );
}
