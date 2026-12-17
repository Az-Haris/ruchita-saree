import type { InputHTMLAttributes } from "react";

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string };

export function Input({ label, className = "", ...props }: Props) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {label}
      <input
        className={`min-h-12 rounded-md border border-gold bg-ivory px-3 text-base font-normal ${className}`}
        {...props}
      />
    </label>
  );
}
