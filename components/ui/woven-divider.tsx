/** A thin saree-paar border: two gold hairlines around a tiny repeating diamond. */
export function WovenDivider({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`h-2.5 w-full border-y border-gold/60 ${className}`}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M6 1l3 3-3 3-3-3z' fill='%23B08D4A' fill-opacity='.7'/%3E%3C/svg%3E\")",
        backgroundRepeat: "repeat-x",
        backgroundPosition: "center",
      }}
    />
  );
}
