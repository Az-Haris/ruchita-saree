import { isValidObjectId } from "mongoose";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Builder } from "@/components/admin/builder";
import { requireAdmin } from "@/lib/admin/auth";
import { cloudinaryConfig } from "@/lib/cloudinary";
import { connectDb } from "@/lib/db";
import { parseLanding } from "@/lib/landing";
import { Product } from "@/lib/models/product";
import { ProductTabs } from "../tabs";

export default async function LandingBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  await connectDb();
  const p = await Product.findOne({ _id: id, deletedAt: null }).lean();
  if (!p) notFound();
  const others = await Product.find({ _id: { $ne: id }, deletedAt: null }).select("name").sort({ createdAt: -1 }).limit(200).lean();
  const l = p.landing;
  const initial = l?.draftBlocks?.length ? parseLanding(l.draftBlocks, l.draftStickyBar) : parseLanding(l?.blocks, l?.stickyBar);
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/products" className="text-maroon underline">Products</Link></p>
      <h1 className="text-3xl text-maroon">{p.name}</h1>
      <ProductTabs id={id} active="landing" />
      <Builder id={id} initial={initial} initialRevision={l?.revision ?? 0} published={p.status === "published"}
        publicUrl={`${(process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "")}/products/${p.slug}`}
        others={others.map((o) => ({ id: String(o._id), name: o.name }))}
        media={{ cloudName: cloudinaryConfig()?.cloudName ?? null,
          productImages: p.images.map(({ publicId, width, height, alt, color }) => ({ publicId, width, height, alt: alt ?? "", color })) }} />
    </>
  );
}
