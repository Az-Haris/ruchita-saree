import type { ButtonHTMLAttributes } from "react";

const variants = {
  primary: "bg-maroon text-ivory hover:opacity-90",
  secondary: "border border-gold bg-transparent text-ink hover:opacity-70",
  ghost: "bg-transparent text-maroon hover:opacity-70",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants };

export function Button({ variant = "primary", className = "", ...props }: Props) {
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center rounded-md px-5 font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
