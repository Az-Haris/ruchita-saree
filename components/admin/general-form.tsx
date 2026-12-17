"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveGeneralSettings } from "@/lib/admin/settings-actions";
import { imageUrl } from "@/lib/image-url";
import type { FieldErrors, GeneralSettingsInput } from "@/lib/validation";
import { Card, control, Field, TextField } from "./fields";
import { SaveBar, type Notice } from "./save-bar";
import { uploadImage } from "./upload";

export function GeneralForm({ initial, cloudName }: { initial: GeneralSettingsInput; cloudName: string | null }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, startSaving] = useTransition();

  const set = (patch: Partial<GeneralSettingsInput>) => setForm((f) => ({ ...f, ...patch }));
  const social = (key: keyof GeneralSettingsInput["social"]) => (value: string) =>
    setForm((f) => ({ ...f, social: { ...f.social, [key]: value } }));

  async function pickLogo(file: File | undefined) {
    if (!file) return;
    setNotice(null);
    setUploading(true);
    try {
      set({ logo: await uploadImage(file) });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Upload failed." });
    }
    setUploading(false);
  }

  function save() {
    setErrors({});
    setNotice(null);
    startSaving(async () => {
      try {
        const result = await saveGeneralSettings(form);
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
      <Card title="Brand">
        <TextField label="Brand name" value={form.siteName} onChange={(siteName) => set({ siteName })} error={errors.siteName} />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Logo</span>
          {form.logo && cloudName && (
            <Image src={imageUrl(cloudName, form.logo.publicId)} alt="Current logo" width={form.logo.width} height={form.logo.height} sizes="160px" className="h-16 w-auto self-start" />
          )}
          {cloudName ? (
            <div className="flex flex-wrap gap-2">
              <label className="flex min-h-12 cursor-pointer items-center rounded-md border border-dashed border-gold px-4 font-semibold text-maroon">
                {uploading ? "Uploading…" : form.logo ? "Replace logo" : "Upload logo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading}
                  onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void pickLogo(file); }} />
              </label>
              {form.logo && <Button type="button" variant="ghost" onClick={() => set({ logo: null })}>Remove</Button>}
            </div>
          ) : (
            <p className="text-xs">Logo upload is off until the three CLOUDINARY_ values are added to the environment.</p>
          )}
          <p className="text-xs">Without a logo, the header shows the brand name.</p>
        </div>
        <Field label="Announcement bar text" error={errors.announcement} hint="Appears at the top of the store once the store pages are built in Phase 4.">
          <textarea className={`${control} min-h-20 py-2`} value={form.announcement} onChange={(e) => set({ announcement: e.target.value })} />
        </Field>
      </Card>
      <Card title="Contact">
        <TextField label="Phone" value={form.phone} onChange={(phone) => set({ phone })} error={errors.phone} type="tel" />
        <TextField label="Email" value={form.email} onChange={(email) => set({ email })} error={errors.email} type="email" />
      </Card>
      <Card title="Social links">
        <TextField label="Facebook" value={form.social.facebook} onChange={social("facebook")} error={errors["social.facebook"]} placeholder="https://" />
        <TextField label="Instagram" value={form.social.instagram} onChange={social("instagram")} error={errors["social.instagram"]} placeholder="https://" />
        <TextField label="YouTube" value={form.social.youtube} onChange={social("youtube")} error={errors["social.youtube"]} placeholder="https://" />
        <TextField label="TikTok" value={form.social.tiktok} onChange={social("tiktok")} error={errors["social.tiktok"]} placeholder="https://" />
      </Card>
      <SaveBar notice={notice} busy={saving} disabled={uploading} onSave={save} />
    </div>
  );
}
