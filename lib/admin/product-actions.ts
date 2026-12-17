"use server";

import { randomUUID } from "node:crypto";
import { isValidObjectId } from "mongoose";
import { cloudinaryConfig, signParams } from "../cloudinary";
import { connectDb } from "../db";
import { Product } from "../models/product";
import { revalidateProduct } from "../revalidate";
import { getSettings } from "../settings";
import { fieldErrors, productSchema } from "../validation";
import { getAdminForAction } from "./auth";
import { expired, type ActionResult } from "./result";

export async function createUploadSignature() {
  if (!(await getAdminForAction())) return expired;
  const config = cloudinaryConfig();
  if (!config) return { ok: false as const, error: "Cloudinary is not set up. Add the three CLOUDINARY_ values to the environment." };
  const params = {
    allowed_formats: "jpg,jpeg,png,webp,heic",
    colors: "true",
    public_id: `saree-store/${randomUUID()}`,
    timestamp: Math.floor(Date.now() / 1000),
  };
  return {
    ok: true as const,
    url: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    fields: { ...params, api_key: config.apiKey, signature: signParams(params, config.apiSecret) },
  };
}

const SLUG_TAKEN = "Another product uses this URL now, or used it before. Pick a different one.";
const STALE = "This product was changed somewhere else after you opened it. Reload the page and make your edit again.";

/** `target` is null to create, or the id and revision the form was loaded with. */
export async function saveProduct(
  target: { id: string; revision: number } | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  if (!(await getAdminForAction())) return expired;
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
  const data = parsed.data;

  await connectDb();
  await Product.init(); // the slug guarantee depends on the unique index existing

  const existing = target && isValidObjectId(target.id)
    ? await Product.findOne({ _id: target.id, deletedAt: null }).lean()
    : null;
  if (target && !existing) return { ok: false, error: "This product no longer exists." };

  if (data.categorySlug && data.categorySlug !== existing?.categorySlug) {
    const { categories } = await getSettings();
    if (!categories.some((c) => c.slug === data.categorySlug))
      return { ok: false, error: "Check the highlighted fields.", fields: { categorySlug: "That category no longer exists" } };
  }

  try {
    if (!target || !existing) {
      const created = await Product.create({
        ...data,
        slugKeys: [data.slug],
        publishedAt: data.status === "published" ? new Date() : null,
      });
      revalidateProduct([data.slug]);
      return { ok: true, id: String(created._id) };
    }
    // Only slugs that have been public need a redirect and a permanent reservation.
    const previousSlugs = existing.publishedAt
      ? [...new Set([...existing.previousSlugs, existing.slug])].filter((s) => s !== data.slug)
      : [];
    const result = await Product.updateOne(
      { _id: target.id, revision: target.revision, deletedAt: null },
      {
        $set: {
          ...data,
          previousSlugs,
          slugKeys: [data.slug, ...previousSlugs],
          publishedAt: existing.publishedAt ?? (data.status === "published" ? new Date() : null),
        },
        $inc: { revision: 1 },
      },
    );
    if (result.matchedCount === 0) return { ok: false, error: STALE };
    revalidateProduct([data.slug, existing.slug, ...previousSlugs]);
    return { ok: true, id: target.id };
  } catch (error) {
    if ((error as { code?: number }).code === 11000)
      return { ok: false, error: "Check the highlighted fields.", fields: { slug: SLUG_TAKEN } };
    throw error;
  }
}

export async function deleteProduct(id: string): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  if (typeof id !== "string" || !isValidObjectId(id)) return { ok: false, error: "This product no longer exists." };
  await connectDb();
  const product = await Product.findOne({ _id: id, deletedAt: null }).lean();
  if (!product) return { ok: false, error: "This product no longer exists." };
  if (product.publishedAt) {
    await Product.updateOne({ _id: id }, { $set: { deletedAt: new Date(), status: "draft" }, $inc: { revision: 1 } });
  } else {
    await Product.deleteOne({ _id: id });
  }
  revalidateProduct([product.slug, ...product.previousSlugs]);
  return { ok: true };
}
