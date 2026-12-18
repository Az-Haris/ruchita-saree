import { connectDb } from "./db";
import { Product } from "./models/product";

const TTL_MS = 15_000;
const cache = new Map<string, { to: string | null; until: number }>();

/** The current slug of a published product that used to live at `slug`, or null. */
export async function currentSlugFor(slug: string): Promise<string | null> {
  const hit = cache.get(slug);
  if (hit && hit.until > Date.now()) return hit.to;
  try {
    await connectDb();
    const p = await Product.findOne({ slugKeys: slug, status: "published", deletedAt: null }).select("slug").lean();
    const to = p && p.slug !== slug ? p.slug : null;
    if (cache.size > 2000) cache.clear();
    cache.set(slug, { to, until: Date.now() + TTL_MS });
    return to;
  } catch {
    return null; // never let a database hiccup take down a landing page that is already static
  }
}
