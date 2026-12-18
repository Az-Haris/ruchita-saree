"use server";

import { connectDb } from "../db";
import { Product } from "../models/product";
import { Settings } from "../models/settings";
import { revalidatePublicSite } from "../revalidate";
import { categoriesSchema, deliverySettingsSchema, fieldErrors, generalSettingsSchema, homeSettingsSchema, landingFooterSchema, orderLimitsSchema } from "../validation";
import { getAdminForAction } from "./auth";
import { expired, type ActionResult } from "./result";

async function write(set: Record<string, unknown>) {
  await connectDb();
  await Settings.updateOne({ _id: "settings" }, { $set: set }, { upsert: true });
  revalidatePublicSite();
}

export async function saveGeneralSettings(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = generalSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
  await write(parsed.data);
  return { ok: true };
}

export async function saveDeliverySettings(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = deliverySettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
  await write({ delivery: parsed.data });
  return { ok: true };
}

export async function saveCategories(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = categoriesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
  await connectDb();
  const kept = parsed.data.map((c) => c.slug);
  const orphan = await Product.findOne({ deletedAt: null, categorySlug: { $nin: ["", ...kept] } })
    .select("name categorySlug")
    .lean();
  if (orphan)
    return { ok: false, error: `“${orphan.name}” is still in the category “${orphan.categorySlug}”. Move it to another category first.` };
  await write({ categories: parsed.data.map((c, order) => ({ ...c, order })) });
  return { ok: true };
}

export async function saveLandingFooter(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = landingFooterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
  await write({ landingFooter: parsed.data });
  return { ok: true };
}

export async function saveOrderLimits(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = orderLimitsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
  await write({ orderLimits: parsed.data });
  return { ok: true };
}

export async function saveHomeSettings(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = homeSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the highlighted fields.", fields: fieldErrors(parsed.error) };
  await write(parsed.data);
  return { ok: true };
}
