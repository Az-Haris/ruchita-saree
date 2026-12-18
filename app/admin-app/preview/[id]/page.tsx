import { isValidObjectId } from "mongoose";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing/landing-page";
import { requireAdmin } from "@/lib/admin/auth";
import { connectDb } from "@/lib/db";
import { parseLanding, toLandingProduct } from "@/lib/landing";
import { Product } from "@/lib/models/product";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isValidObjectId(id)) notFound();
  await connectDb();
  const p = await Product.findOne({ _id: id, deletedAt: null }).lean();
  if (!p) notFound();
  const l = p.landing;
  const draft = l?.draftBlocks?.length ? parseLanding(l.draftBlocks, l.draftStickyBar) : parseLanding(l?.blocks, l?.stickyBar);
  return <LandingPage product={toLandingProduct(p)} {...draft} settings={await getSettings()} preview />;
}
