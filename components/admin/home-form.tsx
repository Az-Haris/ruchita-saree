"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveHomeSettings } from "@/lib/admin/settings-actions";
import { imageUrl } from "@/lib/image-url";
import type { FieldErrors, HomeSettingsInput } from "@/lib/validation";
import { Card, control, Field, TextField } from "./fields";
import { SaveBar, type Notice } from "./save-bar";
import { uploadImage } from "./upload";

export function HomeForm({ initial, cloudName }: { initial: HomeSettingsInput; cloudName: string | null }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, startSaving] = useTransition();
  const hero = (patch: Partial<HomeSettingsInput["homeHero"]>) => setForm((f) => ({ ...f, homeHero: { ...f.homeHero, ...patch } }));
  const story = (patch: Partial<HomeSettingsInput["brandStory"]>) => setForm((f) => ({ ...f, brandStory: { ...f.brandStory, ...patch } }));

  async function pick(file: File | undefined) {
    if (!file) return;
    setNotice(null);
    setUploading(true);
    try { hero({ image: await uploadImage(file) }); }
    catch (e) { setNotice({ kind: "error", text: e instanceof Error ? e.message : "Upload failed." }); }
    setUploading(false);
  }

  function save() {
    setErrors({});
    setNotice(null);
    startSaving(async () => {
      try {
        const result = await saveHomeSettings(form);
        if (result.ok) return setNotice({ kind: "ok", text: "Saved." });
        setErrors(result.fields ?? {});
        setNotice({ kind: "error", text: result.error });
      } catch {
        setNotice({ kind: "error", text: "Could not save. Check your connection and try again." });
      }
    });
  }

  const image = form.homeHero.image;
  return (
    <div className="flex flex-col gap-6">
      <Card title="Home page hero">
        <TextField label="Heading" value={form.homeHero.heading} onChange={(heading) => hero({ heading })} error={errors["homeHero.heading"]} hint="Empty uses the brand name." />
        <Field label="Subheading" error={errors["homeHero.subheading"]}>
          <textarea className={`${control} min-h-20 py-2`} value={form.homeHero.subheading} onChange={(e) => hero({ subheading: e.target.value })} />
        </Field>
        <TextField label="Button label" value={form.homeHero.buttonLabel} onChange={(buttonLabel) => hero({ buttonLabel })} error={errors["homeHero.buttonLabel"]} />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Hero image (portrait works best)</span>
          {image && cloudName && <Image src={imageUrl(cloudName, image.publicId)} alt="Current hero" width={image.width} height={image.height} sizes="160px" className="h-40 w-auto self-start rounded" />}
          {cloudName ? (
            <div className="flex flex-wrap gap-2">
              <label className="flex min-h-12 cursor-pointer items-center rounded-md border border-dashed border-gold px-4 font-semibold text-maroon">
                {uploading ? "Uploading…" : image ? "Replace image" : "Upload image"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading}
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void pick(f); }} />
              </label>
              {image && <Button type="button" variant="ghost" onClick={() => hero({ image: null })}>Remove</Button>}
            </div>
          ) : <p className="text-xs">Image upload is off until the three CLOUDINARY_ values are added.</p>}
        </div>
      </Card>
      <Card title="Brand story strip">
        <TextField label="Title" value={form.brandStory.title} onChange={(title) => story({ title })} error={errors["brandStory.title"]} />
        <Field label="Text" error={errors["brandStory.text"]} hint="Leave both empty to hide the strip.">
          <textarea className={`${control} min-h-28 py-2`} value={form.brandStory.text} onChange={(e) => story({ text: e.target.value })} />
        </Field>
      </Card>
      <SaveBar notice={notice} busy={saving} disabled={uploading} onSave={save} />
    </div>
  );
}
