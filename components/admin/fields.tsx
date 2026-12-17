"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

export const control =
  "min-h-12 w-full min-w-0 rounded-md border border-gold bg-ivory px-3 text-base font-normal aria-invalid:border-maroon aria-invalid:ring-1 aria-invalid:ring-maroon";

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {label}
        {children}
      </label>
      {hint && <p className="text-xs">{hint}</p>}
      {error && <p role="alert" className="text-sm text-maroon">{error}</p>}
    </div>
  );
}

export function TextField({ label, error, hint, value, onChange, ...props }: {
  label: string; error?: string; hint?: ReactNode; value: string; onChange: (value: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <Field label={label} error={error} hint={hint}>
      <input className={control} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} {...props} />
    </Field>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <input type="checkbox" className="size-5 accent-maroon" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-gold/50 bg-cream/50 p-4">
      <h2 className="text-2xl text-maroon">{title}</h2>
      {children}
    </section>
  );
}

/** Text from a number input, as the number the schema expects. Empty means null. */
export const toNumber = (value: string) => (value.trim() === "" ? null : Number(value));
