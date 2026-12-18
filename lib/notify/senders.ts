import "server-only";
import nodemailer from "nodemailer";
import type { EmailConfig, TelegramConfig } from "./settings";
import { adminOrderUrl, emailContent, redact, telegramText, type NotifyOrder } from "./format";

const TIMEOUT_MS = 8000;
// Testing hooks only. Unset in production.
const TELEGRAM_BASE = () => process.env.NOTIFY_TELEGRAM_BASE_URL ?? "https://api.telegram.org";
const RESEND_BASE = () => process.env.NOTIFY_RESEND_BASE_URL ?? "https://api.resend.com";

export type SendResult = { ok: true } | { ok: false; error: string };
const fail = (error: unknown, secrets: string[]): SendResult => ({
  ok: false, error: redact(error instanceof Error ? error.message : String(error), secrets),
});

async function telegramCall(cfg: TelegramConfig, text: string, url: string | null): Promise<SendResult> {
  try {
    // Telegram rejects non-https button links, so local development sends no button.
    const button = url?.startsWith("https://") ? { reply_markup: { inline_keyboard: [[{ text: "Open order", url }]] } } : {};
    const res = await fetch(`${TELEGRAM_BASE()}/bot${cfg.botToken}/sendMessage`, {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({ chat_id: cfg.chatId, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...button }),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as { description?: string } | null;
    return fail(`Telegram: ${body?.description ?? `HTTP ${res.status}`}`, [cfg.botToken]);
  } catch (e) {
    return fail(e, [cfg.botToken]);
  }
}

export const sendTelegramOrder = (cfg: TelegramConfig, o: NotifyOrder) =>
  telegramCall(cfg, telegramText(o), adminOrderUrl(o.id));
export const sendTelegramTest = (cfg: TelegramConfig) =>
  telegramCall(cfg, "✅ Test message. Order alerts will arrive in this chat.", null);

async function emailCall(cfg: EmailConfig, mail: { subject: string; text: string; html: string }): Promise<SendResult> {
  const secrets = [cfg.resendApiKey, cfg.smtp.pass];
  try {
    if (cfg.recipients.length === 0) return { ok: false, error: "No recipients set" };
    if (cfg.provider === "resend") {
      const res = await fetch(`${RESEND_BASE()}/emails`, {
        method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "content-type": "application/json", authorization: `Bearer ${cfg.resendApiKey}` },
        body: JSON.stringify({ from: cfg.from, to: cfg.recipients, ...mail }),
      });
      if (res.ok) return { ok: true };
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      return fail(`Resend: ${body?.message ?? `HTTP ${res.status}`}`, secrets);
    }
    const transport = nodemailer.createTransport({
      host: cfg.smtp.host, port: cfg.smtp.port, secure: cfg.smtp.secure,
      auth: cfg.smtp.user ? { user: cfg.smtp.user, pass: cfg.smtp.pass } : undefined,
      connectionTimeout: TIMEOUT_MS, greetingTimeout: TIMEOUT_MS, socketTimeout: 10_000,
    });
    try {
      await transport.sendMail({ from: cfg.from, to: cfg.recipients, ...mail });
    } finally {
      transport.close();
    }
    return { ok: true };
  } catch (e) {
    return fail(e, secrets);
  }
}

export const sendEmailOrder = (cfg: EmailConfig, o: NotifyOrder) => emailCall(cfg, emailContent(o, adminOrderUrl(o.id)));
export const sendEmailTest = (cfg: EmailConfig) =>
  emailCall(cfg, { subject: "Test email", text: "This is a test. Order alerts will arrive at this address.", html: "<p>This is a test. Order alerts will arrive at this address.</p>" });
