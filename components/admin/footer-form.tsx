"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveLandingFooter } from "@/lib/admin/settings-actions";
import type { FieldErrors, LandingFooterInput } from "@/lib/validation";
import { Card, Check, TextField } from "./fields";
import { SaveBar, type Notice } from "./save-bar";

export function FooterForm({ initial }: { initial: LandingFooterInput }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, startSaving] = useTransition();
  const patch = (i: number, value: object) => setForm((f) => ({ ...f, links: f.links.map((l, n) => (n === i ? { ...l, ...value } : l)) }));

  function save() {
    setErrors({});
    setNotice(null);
    startSaving(async () => {
      try {
        const result = await saveLandingFooter(form);
        if (result.ok) return setNotice({ kind: "ok", text: "Saved." });
        setErrors(result.fields ?? {});
        setNotice({ kind: "error", text: result.error });
      } catch {
        setNotice({ kind: "error", text: "Could not save. Check your connection and try again." });
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card title="Landing page footer">
        <Check label="Show a footer on landing pages" checked={form.show} onChange={(show) => setForm((f) => ({ ...f, show }))} />
        {form.links.map((link, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-md border border-gold/40 bg-ivory p-3">
            <TextField label="Link text" value={link.label} onChange={(label) => patch(i, { label })} error={errors[`links.${i}.label`]} />
            <TextField label="Link address" value={link.url} onChange={(url) => patch(i, { url })} error={errors[`links.${i}.url`]} placeholder="https:// or /privacy" />
            <div><Button type="button" variant="ghost" onClick={() => setForm((f) => ({ ...f, links: f.links.filter((_, n) => n !== i) }))}>Remove</Button></div>
          </div>
        ))}
        <div><Button type="button" variant="secondary" onClick={() => setForm((f) => ({ ...f, links: [...f.links, { label: "", url: "" }] }))}>Add link</Button></div>
        <p className="text-xs">The brand name and phone number come from General settings.</p>
      </Card>
      <SaveBar notice={notice} busy={saving} onSave={save} />
    </div>
  );
}
