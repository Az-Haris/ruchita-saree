"use server";

import { connectDb } from "../db";
import { encrypt } from "../crypto";
import { Settings } from "../models/settings";
import { sendEmailTest, sendTelegramTest } from "../notify/senders";
import { getNotificationConfig } from "../notify/settings";
import { emailSettingsSchema, fieldErrors, telegramSettingsSchema } from "../validation";
import { getAdminForAction } from "./auth";
import { expired, type ActionResult } from "./result";

const INVALID = "Check the highlighted fields.";

export async function saveTelegramSettings(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = telegramSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: INVALID, fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  await connectDb();
  const saved = (await Settings.findById("settings").select("notifications.telegram").lean())?.notifications?.telegram;
  const hasToken = !!d.botToken || !!saved?.botToken;
  if (d.enabled && !hasToken) return { ok: false, error: INVALID, fields: { botToken: "Enter the bot token to turn this on" } };
  if (d.enabled && !d.chatId) return { ok: false, error: INVALID, fields: { chatId: "Enter the chat ID to turn this on" } };
  await Settings.updateOne({ _id: "settings" }, { $set: {
    "notifications.telegram.enabled": d.enabled,
    "notifications.telegram.chatId": d.chatId,
    ...(d.botToken && { "notifications.telegram.botToken": encrypt(d.botToken) }),
  } }, { upsert: true });
  return { ok: true };
}

export async function saveEmailSettings(input: unknown): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  const parsed = emailSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: INVALID, fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  await connectDb();
  const saved = (await Settings.findById("settings").select("notifications.email").lean())?.notifications?.email;
  if (d.enabled) {
    const need: Record<string, string> = {};
    if (!d.from) need.from = "Enter the sender address";
    if (d.recipients.length === 0) need.recipients = "Add at least one recipient";
    if (d.provider === "resend" && !d.resendApiKey && !saved?.resendApiKey) need.resendApiKey = "Enter the Resend API key";
    if (d.provider === "smtp" && !d.smtp.host) need["smtp.host"] = "Enter the SMTP host";
    if (Object.keys(need).length) return { ok: false, error: INVALID, fields: need };
  }
  await Settings.updateOne({ _id: "settings" }, { $set: {
    "notifications.email.enabled": d.enabled,
    "notifications.email.provider": d.provider,
    "notifications.email.from": d.from,
    "notifications.email.recipients": d.recipients,
    "notifications.email.smtp.host": d.smtp.host,
    "notifications.email.smtp.port": d.smtp.port,
    "notifications.email.smtp.secure": d.smtp.secure,
    "notifications.email.smtp.user": d.smtp.user,
    ...(d.resendApiKey && { "notifications.email.resendApiKey": encrypt(d.resendApiKey) }),
    ...(d.smtp.pass && { "notifications.email.smtp.pass": encrypt(d.smtp.pass) }),
  } }, { upsert: true });
  return { ok: true };
}

/** Sends with the saved settings, so a test proves exactly what real orders will use. */
export async function sendTestNotification(channel: "telegram" | "email"): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  try {
    const config = await getNotificationConfig();
    const missing = channel === "telegram"
      ? !config.telegram.botToken || !config.telegram.chatId
      : !config.email.from || config.email.recipients.length === 0 || (config.email.provider === "resend" ? !config.email.resendApiKey : !config.email.smtp.host);
    if (missing) return { ok: false, error: "Fill in and save the settings first, then send a test." };
    const result = channel === "telegram" ? await sendTelegramTest(config.telegram) : await sendEmailTest(config.email);
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "Could not send." };
  }
}

