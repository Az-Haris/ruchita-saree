import { WovenDivider } from "@/components/ui/woven-divider";
import { bn } from "@/lib/i18n/bn";
import { getPublicSettings } from "@/lib/settings";

export default async function HomePage() {
  const { siteName } = await getPublicSettings();
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-6 px-4 py-28 text-center">
      <h1 className="text-5xl text-maroon sm:text-6xl">{siteName || bn.homeLine}</h1>
      <WovenDivider className="max-w-40" />
      {siteName && <p className="text-lg">{bn.homeLine}</p>}
      <p className="text-sm">{bn.cashOnDelivery}</p>
    </section>
  );
}
