import Image from "next/image";
import Link from "next/link";
import { control } from "./control";
import { requireAdmin } from "@/lib/admin/auth";
import { connectDb } from "@/lib/db";
import { imageUrl } from "@/lib/image-url";
import { Product } from "@/lib/models/product";

export default async function ProductsPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[]; status?: string | string[] }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = params.status === "draft" || params.status === "published" ? params.status : "";

  await connectDb();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const products = await Product.find({
    deletedAt: null,
    ...(status && { status }),
    ...(q && { $or: [{ name: { $regex: escaped, $options: "i" } }, { slug: { $regex: escaped, $options: "i" } }] }),
  })
    .select("name slug price status images")
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl text-maroon">Products</h1>
        <Link href="/products/new" className="inline-flex min-h-12 items-center rounded-md bg-maroon px-5 font-semibold text-ivory">New product</Link>
      </div>
      <form method="get" className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input className={control} type="search" name="q" defaultValue={q} placeholder="Search by name or slug" aria-label="Search products" />
        <select className={control} name="status" defaultValue={status} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>
        <button className="min-h-12 rounded-md border border-gold px-5 font-semibold">Search</button>
      </form>
      {products.length === 0 ? (
        <p className="mt-8 text-sm">{q || status ? "No products match." : "No products yet."}</p>
      ) : (
        <ul className="mt-4 divide-y divide-gold/30">
          {products.map((p) => (
            <li key={String(p._id)}>
              <Link href={`/products/${p._id}`} className="flex items-center gap-3 py-3">
                <span className="relative aspect-[4/5] w-14 shrink-0 overflow-hidden rounded bg-cream" style={{ backgroundColor: p.images[0]?.color }}>
                  {p.images[0] && cloudName && <Image src={imageUrl(cloudName, p.images[0].publicId)} alt="" fill sizes="56px" className="object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.name}</span>
                  <span className="block text-sm">৳{p.price}</span>
                </span>
                <span className={`rounded-full px-3 text-xs ${p.status === "published" ? "bg-maroon text-ivory" : "bg-rose"}`}>
                  {p.status === "published" ? "Published" : "Draft"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
