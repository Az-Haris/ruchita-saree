import Link from "next/link";

export function ProductTabs({ id, active }: { id: string; active: "details" | "landing" }) {
  const tab = (on: boolean) => `flex min-h-12 items-center rounded-md border px-4 text-sm font-semibold ${on ? "border-maroon bg-maroon text-ivory" : "border-gold/60"}`;
  return (
    <nav className="my-4 flex flex-wrap gap-2">
      <Link href={`/products/${id}`} className={tab(active === "details")}>Product details</Link>
      <Link href={`/products/${id}/landing`} className={tab(active === "landing")}>Landing page</Link>
    </nav>
  );
}
