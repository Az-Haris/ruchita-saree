import type { Metadata } from "next";
import { CheckoutView } from "@/components/store/checkout-view";
import { bn } from "@/lib/i18n/bn";
import { getSettings } from "@/lib/settings";

export const revalidate = 86400;
export const metadata: Metadata = { title: bn.store.checkoutTitle, robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const { delivery } = await getSettings();
  return (
    <div className="mx-auto max-w-5xl px-4 pt-8">
      <h1 className="mb-6 text-4xl text-maroon">{bn.store.checkoutTitle}</h1>
      <CheckoutView defaults={delivery} />
    </div>
  );
}
