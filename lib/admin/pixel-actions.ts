"use server";

import { connectDb } from "../db";
import { encrypt } from "../crypto";
import { Settings } from "../models/settings";
import { getNotificationConfig } from "../notify/settings";
import { revalidatePublicSite } from "../revalidate";
import { sendCapiTest } from "../tracking/capi";
import { fieldErrors, pixelSettingsSchema } from "../validation";
import { getAdminForAction } from "./auth";
import { expired, type ActionResult } from "./result";

const INVALID = "Check the highlighted fields.";

export async function savePixelSettings(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = pixelSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: INVALID, fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.enabled && !d.pixelId) return { ok: false, error: INVALID, fields: { pixelId: "Enter the Pixel ID to turn this on" } };
  await connectDb();
  await Settings.updateOne({ _id: "settings" }, { $set: {
    "pixel.enabled": d.enabled, "pixel.pixelId": d.pixelId, "pixel.testEventCode": d.testEventCode,
    ...(d.capiToken && { "pixel.capiToken": encrypt(d.capiToken) }),
  } }, { upsert: true });
  // The pixel ID is in the static HTML of every public page.
  revalidatePublicSite();
  return { ok: true };
}

/** Uses the saved settings. Meta shows the event under Events Manager > Test events if a test code is set. */
export async function sendTestPixelEvent(): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  try {
    const { capi } = await getNotificationConfig();
    if (!capi.pixelId || !capi.token) return { ok: false, error: "Save the Pixel ID and the access token first, then send a test." };
    const result = await sendCapiTest(capi);
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "Could not send." };
  }
}
