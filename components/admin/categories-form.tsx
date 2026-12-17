"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { saveCategories } from "@/lib/admin/settings-actions";
import type { CategoryInput, FieldErrors } from "@/lib/validation";
import { Card, TextField } from "./fields";
import { SaveBar, type Notice } from "./save-bar";

type Row = CategoryInput & { saved: boolean };

export function CategoriesForm({ initial }: { initial: CategoryInput[] }) {
  const [rows, setRows] = useState<Row[]>(initial.map((c) => ({ ...c, saved: true })));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, startSaving] = useTransition();

  const patch = (id: string, value: Partial<Row>) => setRows((l) => l.map((r) => (r.id === id ? { ...r, ...value } : r)));
  const move = (from: number, to: number) =>
    setRows((list) => {
      const next = [...list];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  function save() {
    setErrors({});
    setNotice(null);
    startSaving(async () => {
      try {
        const result = await saveCategories(rows.map(({ id, name, slug }) => ({ id, name, slug })));
        if (result.ok) {
          setRows((l) => l.map((r) => ({ ...r, saved: true })));
          return setNotice({ kind: "ok", text: "Saved." });
        }
        setErrors(result.fields ?? {});
        setNotice({ kind: "error", text: result.error });
      } catch {
        setNotice({ kind: "error", text: "Could not save. Check your connection and try again." });
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card title="Categories">
        {rows.length === 0 && <p className="text-sm">No categories yet.</p>}
        {rows.map((row, i) => (
          <div key={row.id} data-testid="category-row" className="flex flex-col gap-3 rounded-md border border-gold/40 bg-ivory p-3">
            <TextField label="Name" value={row.name} onChange={(name) => patch(row.id, { name })} error={errors[`${i}.name`]} placeholder="জামদানি" />
            <TextField label="URL slug" value={row.slug} onChange={(slug) => patch(row.id, { slug })} error={errors[`${i}.slug`]}
              placeholder="jamdani" disabled={row.saved} autoCapitalize="none" spellCheck={false}
              hint={row.saved ? "Fixed after saving, because products are linked to it. The name can change freely." : undefined} />
            <div className="flex flex-wrap gap-1">
              <Button type="button" variant="ghost" className="px-3" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move category ${i + 1} up`}>↑</Button>
              <Button type="button" variant="ghost" className="px-3" disabled={i === rows.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move category ${i + 1} down`}>↓</Button>
              <Button type="button" variant="ghost" className="px-3" onClick={() => setRows((l) => l.filter((r) => r.id !== row.id))}>Remove</Button>
            </div>
          </div>
        ))}
        <div>
          <Button type="button" variant="secondary" onClick={() => setRows((l) => [...l, { id: crypto.randomUUID(), name: "", slug: "", saved: false }])}>Add category</Button>
        </div>
      </Card>
      <SaveBar notice={notice} busy={saving} onSave={save} />
    </div>
  );
}
