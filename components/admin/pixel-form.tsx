"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { savePixelSettings, sendTestPixelEvent } from "@/lib/admin/pixel-actions";
import type { FieldErrors } from "@/lib/validation";
import { Card, Check, TextField } from "./fields";
import { SecretField } from "./notifications-form";
import { SaveBar, type Notice } from "./save-bar";

export type PixelFormState = { enabled: boolean; pixelId: string; testEventCode: string; hasToken: boolean };

export function PixelForm({ initial }: { initial: PixelFormState }) {
  const [f, setF] = useState({ enabled: initial.enabled, pixelId: initial.pixelId, testEventCode: initial.testEventCode, capiToken: "" });
  const [hasToken, setHasToken] = useState(initial.hasToken);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, startSaving] = useTransition();
  const [testing, startTesting] = useTransition();
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  function save() {
    setErrors({}); setNotice(null);
    startSaving(async () => {
      try {
        const r = await savePixelSettings(f);
        if (r.ok) { if (f.capiToken) setHasToken(true); set({ capiToken: "" }); return setNotice({ kind: "ok", text: "Saved." }); }
        setErrors(r.fields ?? {}); setNotice({ kind: "error", text: r.expired ? "Your session has ended. Sign in again in another tab." : r.error });
      } catch { setNotice({ kind: "error", text: "Could not save. Check your connection and try again." }); }
    });
  }
  function test() {
    setNotice(null);
    startTesting(async () => {
      try {
        const r = await sendTestPixelEvent();
        setNotice(r.ok ? { kind: "ok", text: "Test event sent. Open Events Manager > Test events to see it." } : { kind: "error", text: r.error });
      } catch { setNotice({ kind: "error", text: "Could not send. Check your connection and try again." }); }
    });
  }
  return (
    <Card title="Facebook Pixel">
      <Check label="Track visitors and orders with the Facebook Pixel" checked={f.enabled} onChange={(enabled) => set({ enabled })} />
      <TextField label="Pixel ID" value={f.pixelId} onChange={(pixelId) => set({ pixelId })} error={errors.pixelId} inputMode="numeric" autoComplete="off" hint="From Events Manager. Nothing loads on your pages until this is on and filled in." />
      <SecretField key={String(hasToken)} label="Conversions API access token" saved={hasToken} value={f.capiToken} onChange={(capiToken) => set({ capiToken })} error={errors.capiToken}
        hint="Optional but recommended: orders are also reported from our server, so ad blockers cannot hide them. Stored encrypted." />
      <TextField label="Test event code" value={f.testEventCode} onChange={(testEventCode) => set({ testEventCode })} error={errors.testEventCode} placeholder="TEST12345" autoComplete="off"
        hint="Only while testing. Server events then show under Test events and do not count as real. Clear it before running ads." />
      <SaveBar notice={notice} busy={saving} onSave={save} />
      <div>
        <Button type="button" variant="secondary" disabled={testing || saving} onClick={test}>{testing ? "Sending…" : "Send test event"}</Button>
        <p className="mt-1 text-xs">Sends with the saved settings. Save first.</p>
      </div>
    </Card>
  );
}
