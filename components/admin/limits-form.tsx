"use client";

import { useState, useTransition } from "react";
import { saveOrderLimits } from "@/lib/admin/settings-actions";
import type { FieldErrors } from "@/lib/validation";
import { Card, TextField, toNumber } from "./fields";
import { SaveBar, type Notice } from "./save-bar";

export function LimitsForm({ initial }: { initial: { perPhonePerHour: number; perIpPerHour: number } }) {
  const [phone, setPhone] = useState(String(initial.perPhonePerHour));
  const [ip, setIp] = useState(String(initial.perIpPerHour));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, startSaving] = useTransition();

  function save() {
    setErrors({});
    setNotice(null);
    startSaving(async () => {
      try {
        const result = await saveOrderLimits({ perPhonePerHour: toNumber(phone), perIpPerHour: toNumber(ip) });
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
      <Card title="Spam protection for orders">
        <TextField label="Orders per hour from one phone number" value={phone} onChange={setPhone} error={errors.perPhonePerHour} type="number" inputMode="numeric" min={1} />
        <TextField label="Orders per hour from one IP address" value={ip} onChange={setIp} error={errors.perIpPerHour} type="number" inputMode="numeric" min={1}
          hint="Keep this high. Mobile operators put many customers behind the same IP address." />
      </Card>
      <SaveBar notice={notice} busy={saving} onSave={save} />
    </div>
  );
}
