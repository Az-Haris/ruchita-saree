import { PixelForm } from "@/components/admin/pixel-form";
import { requireAdmin } from "@/lib/admin/auth";
import { connectDb } from "@/lib/db";
import { Settings } from "@/lib/models/settings";

export default async function PixelPage() {
  await requireAdmin();
  await connectDb();
  const p = (await Settings.findById("settings").select("pixel").lean())?.pixel;
  return <PixelForm initial={{ enabled: p?.enabled ?? false, pixelId: p?.pixelId ?? "", testEventCode: p?.testEventCode ?? "", hasToken: !!p?.capiToken }} />;
}
