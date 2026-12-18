import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing/landing-page";
import { connectDb } from "@/lib/db";
import { getPublishedLanding } from "@/lib/landing";
import { Product } from "@/lib/models/product";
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
  const { seo, name, shortDescription } = data.product;
  return {
    title: seo.title || name,
    description: seo.description || shortDescription || undefined,
    robots: seo.noindex ? { index: false } : undefined,
  };
}

export default async function Page({ params }: Props) {
  const [data, settings] = await Promise.all([getPublishedLanding((await params).slug), getSettings()]);
  if (!data) notFound();
  return <LandingPage {...data} settings={settings} />;
}
