/**
 * pnpm seed: default settings, three categories and three demo products with generated
 * placeholder images. Safe to run again: it only fills in what is missing and never overwrites
 * anything you have edited.
 *
 * The images are generated here (no files to download) and uploaded to your Cloudinary account,
 * so CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must be set for the demo
 * products. Without them only the settings and categories are created.
 */
import { randomUUID } from "node:crypto";
import { deflateSync } from "node:zlib";
import mongoose from "mongoose";
import { starterBlocks } from "../lib/blocks/schema";
import { cloudinaryConfig, signParams } from "../lib/cloudinary";
import { connectDb } from "../lib/db";
import { Product } from "../lib/models/product";
import { Settings } from "../lib/models/settings";

// ---------- placeholder images (a tiny PNG encoder, so there is no image dependency) ----------
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf: Buffer) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type: string, data: Buffer) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** A saree-like picture: a field of small woven diamonds, a plain body and a gold border (pallu). */
export function placeholderPng(w: number, h: number, base: string, accent: string, variant: number): Buffer {
  const [br, bg, bb] = rgb(base);
  const [ar, ag, ab] = rgb(accent);
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < w; x++) {
      const border = Math.min(y, h - 1 - y) < 70 || (variant === 1 && y > h * 0.7);
      const cell = 40;
      const dx = Math.abs((x % cell) - cell / 2);
      const dy = Math.abs(((y + (variant ? 20 : 0)) % cell) - cell / 2);
      const diamond = !border && dx + dy < 9 && (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0;
      const gold = border && (Math.abs(((x + y) % 24) - 12) < 4 || y % 70 < 6);
      const useAccent = diamond || gold;
      const shade = 1 - (y / h) * 0.18;
      const i = row + 1 + x * 3;
      raw[i] = Math.round((useAccent ? ar : br) * shade);
      raw[i + 1] = Math.round((useAccent ? ag : bg) * shade);
      raw[i + 2] = Math.round((useAccent ? ab : bb) * shade);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function upload(png: Buffer) {
  const config = cloudinaryConfig()!;
  const params = { public_id: `saree-store/${randomUUID()}`, timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(png)], { type: "image/png" }), "placeholder.png");
  for (const [k, v] of Object.entries({ ...params, api_key: config.apiKey, signature: signParams(params, config.apiSecret) })) form.set(k, String(v));
  const base = process.env.CLOUDINARY_UPLOAD_BASE_URL ?? "https://api.cloudinary.com";
  const res = await fetch(`${base}/v1_1/${config.cloudName}/image/upload`, { method: "POST", body: form, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Cloudinary upload failed (HTTP ${res.status})`);
  const body = (await res.json()) as { public_id: string; width: number; height: number };
  return { publicId: body.public_id, width: body.width, height: body.height };
}

// ---------- data ----------
const CATEGORIES = [
  { id: "cat-jamdani", name: "জামদানি", slug: "jamdani", order: 0 },
  { id: "cat-katan", name: "কাতান", slug: "katan", order: 1 },
  { id: "cat-cotton", name: "সুতি", slug: "cotton", order: 2 },
];

const DEMOS = [
  {
    slug: "demo-red-jamdani", name: "ডেমো লাল জামদানি", category: "jamdani", price: 4500, compareAt: 5200, featured: true,
    colors: ["#8A2C3F", "#D9B36A"], short: "হাতে বোনা জামদানি। এটি একটি ডেমো পণ্য, অ্যাডমিন থেকে মুছে ফেলুন বা বদলে নিন।",
    variants: [{ id: "v-maroon", label: "মেরুন", stock: 10, image: 0 }, { id: "v-ivory", label: "আইভরি", stock: 5, image: 1 }],
    delivery: { mode: "default" as const, insideDhaka: null, outsideDhaka: null },
  },
  {
    slug: "demo-gold-katan", name: "ডেমো গোল্ড কাতান", category: "katan", price: 6800, compareAt: null, featured: true,
    colors: ["#1F4D3A", "#E2C27D"], short: "ঝলমলে কাতান। এটি একটি ডেমো পণ্য।",
    variants: [], delivery: { mode: "custom" as const, insideDhaka: 100, outsideDhaka: 130 },
  },
  {
    slug: "demo-free-cotton", name: "ডেমো সুতি শাড়ি", category: "cotton", price: 1800, compareAt: null, featured: false,
    colors: ["#2F4A7A", "#F2E8D5"], short: "আরামদায়ক সুতি। ডেলিভারি ফ্রি। এটি একটি ডেমো পণ্য।",
    variants: [], delivery: { mode: "free" as const, insideDhaka: null, outsideDhaka: null },
  },
];

async function seedSettings() {
  const existing = await Settings.findById("settings").lean();
  if (!existing) {
    await Settings.create({
      _id: "settings", siteName: "আপনার ব্র্যান্ড", announcement: "", categories: CATEGORIES,
      delivery: { insideDhaka: 120, outsideDhaka: 150 },
      homeHero: { heading: "হাতে বোনা, যত্নে বাছাই", subheading: "আপনার পছন্দের শাড়ি, সরাসরি ঘরে", buttonLabel: "সব শাড়ি দেখুন", image: null },
      brandStory: { title: "আমাদের গল্প", text: "অ্যাডমিন > Settings থেকে এই লেখা বদলে নিন।" },
    });
    console.log("Created default settings and 3 categories.");
    return;
  }
  // Fill only what is blank.
  const fill: Record<string, unknown> = {};
  if (!existing.categories?.length) fill.categories = CATEGORIES;
  if (!existing.siteName) fill.siteName = "আপনার ব্র্যান্ড";
  if (Object.keys(fill).length) { await Settings.updateOne({ _id: "settings" }, { $set: fill }); console.log(`Filled in: ${Object.keys(fill).join(", ")}.`); }
  else console.log("Settings already exist. Left as they are.");
}

async function seedProducts() {
  if (!cloudinaryConfig()) {
    console.log("Skipped demo products: set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET, then run pnpm seed again.");
    return;
  }
  await Product.init();
  const now = new Date();
  for (const d of DEMOS) {
    if (await Product.exists({ slugKeys: d.slug })) { console.log(`Kept ${d.slug} (already there).`); continue; }
    const images = [];
    for (let i = 0; i < 2; i++) {
      const png = placeholderPng(800, 1000, i === 0 ? d.colors[0] : d.colors[1], i === 0 ? d.colors[1] : d.colors[0], i);
      images.push({ ...(await upload(png)), alt: d.name, color: i === 0 ? d.colors[0] : d.colors[1] });
    }
    const blocks = starterBlocks();
    await Product.create({
      slug: d.slug, slugKeys: [d.slug], previousSlugs: [], name: d.name, categorySlug: d.category, price: d.price, compareAtPrice: d.compareAt,
      images, shortDescription: d.short, trackStock: d.variants.length > 0,
      variants: d.variants.map((v) => ({ id: v.id, label: v.label, imageIndex: v.image, stock: v.stock })),
      delivery: d.delivery, status: "published", showInStore: true, featured: d.featured, publishedAt: now,
      seo: { title: "", description: "", ogImageIndex: 0, noindex: false },
      landing: { blocks, draftBlocks: blocks, stickyBar: true, draftStickyBar: true, revision: 1 },
    });
    console.log(`Created ${d.slug}.`);
  }
}

async function main() {
  await connectDb();
  await seedSettings();
  await seedProducts();
  console.log("Done. Pages already live update within 24 hours, or save any product in the admin to refresh them now.");
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
