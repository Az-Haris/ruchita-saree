// Seeds a throwaway database and builds the app against it. Run by `pnpm test:e2e`.
import { execFileSync } from "node:child_process";
import mongoose from "mongoose";
import { hashPassword } from "../lib/admin/password";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_ENV, E2E_URI } from "./env";

const img = (n: number) => ({ publicId: `saree-store/123e4567-e89b-42d3-a456-42661417400${n}`, width: 800, height: 1000, alt: "", color: "#8A2C3F" });
const base = {
  images: [img(0), img(1)], variants: [], trackStock: false, delivery: { mode: "default", insideDhaka: null, outsideDhaka: null },
  status: "published", showInStore: true, featured: false, seo: { title: "", description: "", ogImageIndex: 0, noindex: false },
  landing: { blocks: [], draftBlocks: [], stickyBar: true, draftStickyBar: true, revision: 0 }, revision: 1, previousSlugs: [], deletedAt: null,
};

async function main() {
  await mongoose.connect(E2E_URI);
  const db = mongoose.connection.db!;
  await db.dropDatabase();
  const now = Date.now();
  const product = (slug: string, o: object, age: number) => ({
    ...base, slug, slugKeys: [slug], publishedAt: new Date(now - age), createdAt: new Date(now - age), updatedAt: new Date(now - age), ...o,
  });
  await db.collection("products").insertMany([
    product("red-jamdani", { name: "Red Jamdani", price: 4500, categorySlug: "jamdani", featured: true, trackStock: true,
      variants: [{ id: "v-maroon", label: "Maroon", imageIndex: 0, stock: 10 }, { id: "v-ivory", label: "Ivory", imageIndex: 1, stock: 4 }, { id: "v-green", label: "Green", imageIndex: null, stock: 0 }] }, 3000),
    product("gold-katan", { name: "Gold Katan", price: 6000, categorySlug: "katan", delivery: { mode: "custom", insideDhaka: 200, outsideDhaka: 250 } }, 2000),
    product("free-cotton", { name: "Free Cotton", price: 1500, categorySlug: "jamdani", delivery: { mode: "free", insideDhaka: null, outsideDhaka: null } }, 1000),
    product("hidden-draft", { name: "Hidden Draft", price: 999, status: "draft" }, 500),
  ]);
  await db.collection("settings").insertOne({
    _id: "settings" as never, siteName: "Test Brand", announcement: "Eid offer", phone: "01700000000",
    categories: [{ id: "c1", name: "Jamdani", slug: "jamdani", order: 0 }, { id: "c2", name: "Katan", slug: "katan", order: 1 }],
    delivery: { insideDhaka: 120, outsideDhaka: 150 },
    homeHero: { heading: "Woven with care", subheading: "Handpicked sarees", buttonLabel: "", image: null },
    brandStory: { title: "Our story", text: "Made by weavers." },
  });
  await db.collection("admins").insertOne({ email: ADMIN_EMAIL, passwordHash: await hashPassword(ADMIN_PASSWORD), sessionVersion: 1, createdAt: new Date(), updatedAt: new Date() });
  await mongoose.disconnect();
  execFileSync("pnpm", ["exec", "next", "build"], { stdio: "inherit", env: { ...process.env, ...E2E_ENV } });
}
main().catch((e) => { console.error(e); process.exit(1); });
