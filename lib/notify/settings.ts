import "server-only";
import { connectDb } from "../db";
import { decrypt } from "../crypto";
import { Settings } from "../models/settings";
import type { CapiConfig } from "../tracking/capi";

export type TelegramConfig = { enabled: boolean; botToken: string; chatId: string };
export type EmailConfig = {
  enabled: boolean; provider: "resend" | "smtp"; recipients: string[]; from: string; resendApiKey: string;
  smtp: { host: string; port: number; secure: boolean; user: string; pass: string };
};

const plain = (v: string | undefined) => (v ? decrypt(v) : "");

/** Decrypted. For sending only: never pass this to a client component. */
export async function getNotificationConfig(): Promise<{ telegram: TelegramConfig; email: EmailConfig; capi: CapiConfig }> {
  await connectDb();
  const doc = await Settings.findById("settings").select("notifications pixel").lean();
  const n = doc?.notifications;
  return {
    capi: { enabled: (doc?.pixel?.enabled ?? false) && !!doc?.pixel?.capiToken, pixelId: doc?.pixel?.pixelId ?? "", token: plain(doc?.pixel?.capiToken), testEventCode: doc?.pixel?.testEventCode ?? "" },
    telegram: { enabled: n?.telegram?.enabled ?? false, botToken: plain(n?.telegram?.botToken), chatId: n?.telegram?.chatId ?? "" },
    email: {
      enabled: n?.email?.enabled ?? false, provider: n?.email?.provider ?? "resend",
      recipients: n?.email?.recipients ?? [], from: n?.email?.from ?? "", resendApiKey: plain(n?.email?.resendApiKey),
      smtp: {
        host: n?.email?.smtp?.host ?? "", port: n?.email?.smtp?.port ?? 587, secure: n?.email?.smtp?.secure ?? false,
        user: n?.email?.smtp?.user ?? "", pass: plain(n?.email?.smtp?.pass),
      },
    },
  };
}

/** What the admin form may see: which secrets exist, never their values. */
export async function getNotificationFormState() {
  await connectDb();
  const n = (await Settings.findById("settings").select("notifications").lean())?.notifications;
  return {
    telegram: { enabled: n?.telegram?.enabled ?? false, chatId: n?.telegram?.chatId ?? "", hasBotToken: !!n?.telegram?.botToken },
    email: {
      enabled: n?.email?.enabled ?? false, provider: (n?.email?.provider ?? "resend") as "resend" | "smtp",
      recipients: n?.email?.recipients ?? [], from: n?.email?.from ?? "", hasResendApiKey: !!n?.email?.resendApiKey,
      smtp: {
        host: n?.email?.smtp?.host ?? "", port: n?.email?.smtp?.port ?? 587, secure: n?.email?.smtp?.secure ?? false,
        user: n?.email?.smtp?.user ?? "", hasPass: !!n?.email?.smtp?.pass,
      },
    },
  };
}
export type NotificationFormState = Awaited<ReturnType<typeof getNotificationFormState>>;
