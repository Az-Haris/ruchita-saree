"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveEmailSettings, saveTelegramSettings, sendTestNotification } from "@/lib/admin/notification-actions";
import type { NotificationFormState } from "@/lib/notify/settings";
import type { FieldErrors } from "@/lib/validation";
import { Card, Check, control, Field, TextField } from "./fields";
import { SaveBar, type Notice } from "./save-bar";

/** A secret field: shows "saved" with a Replace button, and never holds the stored value. */
export function SecretField({ label, saved, value, onChange, error, hint }: {
  label: string; saved: boolean; value: string; onChange: (v: string) => void; error?: string; hint?: string;
}) {
  const [replacing, setReplacing] = useState(!saved);
  if (!replacing)
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">{label}</span>
        <div className="flex flex-wrap items-center gap-3">
          <span data-testid="secret-saved" className="rounded-full bg-cream px-4 py-1 text-sm">Saved</span>
          <Button type="button" variant="ghost" onClick={() => setReplacing(true)}>Replace</Button>
        </div>
      </div>
    );
  return <TextField label={label} value={value} onChange={onChange} error={error} hint={hint} type="password" autoComplete="off" spellCheck={false} />;
}

function Actions({ channel, onSave, notice, saving, setNotice }: {
  channel: "telegram" | "email"; onSave: () => void; notice: Notice; saving: boolean; setNotice: (n: Notice) => void;
}) {
  const [testing, startTesting] = useTransition();
  function test() {
    setNotice(null);
    startTesting(async () => {
      try {
        const r = await sendTestNotification(channel);
        setNotice(r.ok ? { kind: "ok", text: "Test sent. Check the chat or inbox." } : { kind: "error", text: r.error });
      } catch {
        setNotice({ kind: "error", text: "Could not send. Check your connection and try again." });
      }
    });
  }
  return (
    <>
      <SaveBar notice={notice} busy={saving} onSave={onSave} />
      <div>
        <Button type="button" variant="secondary" disabled={testing || saving} onClick={test}>{testing ? "Sending…" : "Send test"}</Button>
        <p className="mt-1 text-xs">Sends with the saved settings. Save first.</p>
      </div>
    </>
  );
}

function TelegramCard({ initial }: { initial: NotificationFormState["telegram"] }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [chatId, setChatId] = useState(initial.chatId);
  const [botToken, setBotToken] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, startSaving] = useTransition();
  const [hasToken, setHasToken] = useState(initial.hasBotToken);
  function save() {
    setErrors({}); setNotice(null);
    startSaving(async () => {
      try {
        const r = await saveTelegramSettings({ enabled, chatId, botToken });
        if (r.ok) { if (botToken) setHasToken(true); setBotToken(""); return setNotice({ kind: "ok", text: "Saved." }); }
        setErrors(r.fields ?? {}); setNotice({ kind: "error", text: r.error });
      } catch { setNotice({ kind: "error", text: "Could not save. Check your connection and try again." }); }
    });
  }
  return (
    <Card title="Telegram">
      <Check label="Send new orders to Telegram" checked={enabled} onChange={setEnabled} />
      <SecretField key={String(hasToken)} label="Bot token" saved={hasToken} value={botToken} onChange={setBotToken} error={errors.botToken} hint="From @BotFather. Stored encrypted." />
      <TextField label="Chat ID" value={chatId} onChange={setChatId} error={errors.chatId} placeholder="-1001234567890" hint="Add the bot to your chat first, then send it a message." />
      <Actions channel="telegram" onSave={save} notice={notice} saving={saving} setNotice={setNotice} />
    </Card>
  );
}

function EmailCard({ initial }: { initial: NotificationFormState["email"] }) {
  const [f, setF] = useState({
    enabled: initial.enabled, provider: initial.provider, from: initial.from, recipients: initial.recipients.join("\n"),
    resendApiKey: "", host: initial.smtp.host, port: String(initial.smtp.port), secure: initial.smtp.secure, user: initial.smtp.user, pass: "",
  });
  const [saved, setSaved] = useState({ key: initial.hasResendApiKey, pass: initial.smtp.hasPass });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, startSaving] = useTransition();
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  function save() {
    setErrors({}); setNotice(null);
    startSaving(async () => {
      try {
        const r = await saveEmailSettings({
          enabled: f.enabled, provider: f.provider, from: f.from,
          recipients: f.recipients.split(/[\s,;]+/).filter(Boolean), resendApiKey: f.resendApiKey,
          smtp: { host: f.host, port: f.port.trim() === "" ? null : Number(f.port), secure: f.secure, user: f.user, pass: f.pass },
        });
        if (r.ok) {
          setSaved((s) => ({ key: s.key || !!f.resendApiKey, pass: s.pass || !!f.pass }));
          set({ resendApiKey: "", pass: "" });
          return setNotice({ kind: "ok", text: "Saved." });
        }
        setErrors(r.fields ?? {}); setNotice({ kind: "error", text: r.error });
      } catch { setNotice({ kind: "error", text: "Could not save. Check your connection and try again." }); }
    });
  }
  return (
    <Card title="Email">
      <Check label="Email new orders" checked={f.enabled} onChange={(enabled) => set({ enabled })} />
      <Field label="Send with">
        <select className={control} value={f.provider} onChange={(e) => set({ provider: e.target.value as "resend" | "smtp" })}>
          <option value="resend">Resend</option>
          <option value="smtp">SMTP (any mail server)</option>
        </select>
      </Field>
      <TextField label="From address" value={f.from} onChange={(from) => set({ from })} error={errors.from} placeholder="Shop <orders@yourdomain.com>" />
      <Field label="Recipients (one per line)" error={errors.recipients}>
        <textarea className={`${control} min-h-20 py-2`} value={f.recipients} onChange={(e) => set({ recipients: e.target.value })} />
      </Field>
      {f.provider === "resend" ? (
        <SecretField key={String(saved.key)} label="Resend API key" saved={saved.key} value={f.resendApiKey} onChange={(resendApiKey) => set({ resendApiKey })} error={errors.resendApiKey} hint="Stored encrypted." />
      ) : (
        <>
          <TextField label="SMTP host" value={f.host} onChange={(host) => set({ host })} error={errors["smtp.host"]} placeholder="smtp.example.com" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Port" value={f.port} onChange={(port) => set({ port })} error={errors["smtp.port"]} type="number" inputMode="numeric" />
            <Check label="Use TLS from the start (usually port 465)" checked={f.secure} onChange={(secure) => set({ secure })} />
          </div>
          <TextField label="Username" value={f.user} onChange={(user) => set({ user })} autoComplete="off" />
          <SecretField key={String(saved.pass)} label="Password" saved={saved.pass} value={f.pass} onChange={(pass) => set({ pass })} hint="Stored encrypted." />
        </>
      )}
      <Actions channel="email" onSave={save} notice={notice} saving={saving} setNotice={setNotice} />
    </Card>
  );
}

export function NotificationsForm({ initial }: { initial: NotificationFormState }) {
  return (
    <div className="flex flex-col gap-6">
      <TelegramCard initial={initial.telegram} />
      <EmailCard initial={initial.email} />
    </div>
  );
}
