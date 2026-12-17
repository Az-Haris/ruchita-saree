"use client";

import { useState, useTransition } from "react";
import { saveDeliverySettings } from "@/lib/admin/settings-actions";
import type { FieldErrors } from "@/lib/validation";
import { Card, TextField, toNumber } from "./fields";
import { SaveBar, type Notice } from "./save-bar";

export function DeliveryForm({ initial }: { initial: { insideDhaka: number; outsideDhaka: number } }) {
  const [inside, setInside] = useState(String(initial.insideDhaka));
  const [outside, setOutside] = useState(String(initial.outsideDhaka));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, startSaving] = useTransition();

  function save() {
    setErrors({});
    setNotice(null);
    startSaving(async () => {
      try {
        const result = await saveDeliverySettings({ insideDhaka: toNumber(inside), outsideDhaka: toNumber(outside) });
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
      <Card title="Default delivery charges">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Inside Dhaka (৳)" value={inside} onChange={setInside} error={errors.insideDhaka} type="number" inputMode="numeric" min={0} />
          <TextField label="Outside Dhaka (৳)" value={outside} onChange={setOutside} error={errors.outsideDhaka} type="number" inputMode="numeric" min={0} />
        </div>
        <p className="text-xs">A product can override these with free delivery or its own amounts.</p>
      </Card>
      <SaveBar notice={notice} busy={saving} onSave={save} />
    </div>
  );
}
