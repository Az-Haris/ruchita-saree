"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteProduct, saveProduct } from "@/lib/admin/product-actions";
import { imageUrl } from "@/lib/image-url";
import type { Category } from "@/lib/models/settings";
import type { FieldErrors, ImageInput, ProductInput } from "@/lib/validation";
import { Card, Check, control, Field, TextField, toNumber } from "./fields";
import { SaveBar, type Notice } from "./save-bar";
import { uploadImage } from "./upload";

export type ExistingProduct = { id: string; revision: number; everPublished: boolean; data: ProductInput };

// Images are referenced by publicId while editing, so reordering or removing one
// cannot silently point a variant at a different photo. Indexes are computed on save.
type VariantState = { id: string; label: string; imageId: string; stock: string };

const str = (n: number | null) => (n === null ? "" : String(n));

export function ProductForm({ product, categories, cloudName }: {
  product: ExistingProduct | null; categories: Category[]; cloudName: string | null;
}) {
  const d = product?.data;
  const [name, setName] = useState(d?.name ?? "");
  const [slug, setSlug] = useState(d?.slug ?? "");
  const [categorySlug, setCategorySlug] = useState(d?.categorySlug ?? "");
  const [price, setPrice] = useState(d ? String(d.price) : "");
  const [compareAt, setCompareAt] = useState(str(d?.compareAtPrice ?? null));
  const [description, setDescription] = useState(d?.shortDescription ?? "");
  const [images, setImages] = useState<ImageInput[]>(d?.images ?? []);
  const [variants, setVariants] = useState<VariantState[]>(
    d?.variants.map((v) => ({ id: v.id, label: v.label, stock: str(v.stock),
      imageId: v.imageIndex === null ? "" : (d.images[v.imageIndex]?.publicId ?? "") })) ?? [],
  );
  const [trackStock, setTrackStock] = useState(d?.trackStock ?? false);
  const [mode, setMode] = useState(d?.delivery.mode ?? "default");
  const [inside, setInside] = useState(str(d?.delivery.insideDhaka ?? null));
  const [outside, setOutside] = useState(str(d?.delivery.outsideDhaka ?? null));
  const [status, setStatus] = useState(d?.status ?? "draft");
  const [showInStore, setShowInStore] = useState(d?.showInStore ?? true);
  const [featured, setFeatured] = useState(d?.featured ?? false);
  const [seoTitle, setSeoTitle] = useState(d?.seo.title ?? "");
  const [seoDescription, setSeoDescription] = useState(d?.seo.description ?? "");
  const [ogImageId, setOgImageId] = useState(d?.images[d.seo.ogImageIndex]?.publicId ?? "");
  const [noindex, setNoindex] = useState(d?.seo.noindex ?? false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [uploading, setUploading] = useState(0);
  const [saving, startSaving] = useTransition();

  const indexOf = (publicId: string) => images.findIndex((i) => i.publicId === publicId);

  async function addFiles(files: File[]) {
    setNotice(null);
    setUploading(files.length);
    for (const file of files) {
      try {
        const image = await uploadImage(file);
        setImages((list) => [...list, image]);
      } catch (error) {
        setNotice({ kind: "error", text: error instanceof Error ? error.message : "Upload failed." });
      }
      setUploading((n) => n - 1);
    }
  }

  function move(from: number, to: number) {
    setImages((list) => {
      const next = [...list];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  const patchVariant = (id: string, patch: Partial<VariantState>) =>
    setVariants((list) => list.map((v) => (v.id === id ? { ...v, ...patch } : v)));

  function save() {
    const input = {
      name, slug, categorySlug,
      price: toNumber(price),
      compareAtPrice: toNumber(compareAt),
      images,
      shortDescription: description,
      variants: variants.map((v) => ({ id: v.id, label: v.label, stock: toNumber(v.stock),
        imageIndex: indexOf(v.imageId) < 0 ? null : indexOf(v.imageId) })),
      trackStock,
      delivery: { mode,
        insideDhaka: mode === "custom" ? toNumber(inside) : null,
        outsideDhaka: mode === "custom" ? toNumber(outside) : null },
      status, showInStore, featured,
      seo: { title: seoTitle, description: seoDescription, ogImageIndex: Math.max(indexOf(ogImageId), 0), noindex },
    };
    setErrors({});
    setNotice(null);
    startSaving(async () => {
      try {
        const result = await saveProduct(product && { id: product.id, revision: product.revision }, input);
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full navigation is intended on the admin host
        if (result.ok) return window.location.assign("/products");
        if (result.expired) return setNotice({ kind: "error", text: "Your session has ended. Sign in again in another tab, then press Save." });
        setErrors(result.fields ?? {});
        const details = Object.values(result.fields ?? {});
        setNotice({ kind: "error", text: [result.error, ...details].join(" ") });
      } catch {
        setNotice({ kind: "error", text: "Could not save. Check your connection and try again." });
      }
    });
  }

  function remove() {
    if (!product || !window.confirm(`Delete “${d?.name}”? This cannot be undone here.`)) return;
    startSaving(async () => {
      const result = await deleteProduct(product.id);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full navigation is intended on the admin host
      if (result.ok) return window.location.assign("/products");
      setNotice({ kind: "error", text: result.error });
    });
  }

  const slugChanged = product?.everPublished && slug !== d?.slug;

  return (
    <div className="flex flex-col gap-6">
      <Card title="Basics">
        <TextField label="Name" value={name} onChange={setName} error={errors.name} />
        <TextField label="URL slug" value={slug} onChange={setSlug} error={errors.slug}
          placeholder="red-jamdani" autoCapitalize="none" spellCheck={false}
          hint={slugChanged
            ? <span className="text-maroon">This changes the product’s link. The old link will redirect here and stay reserved for this product.</span>
            : <>The product’s link: /products/{slug || "…"}</>} />
        <Field label="Category" error={errors.categorySlug}
          hint={categories.length === 0 ? "No categories yet. You can add them under Settings." : undefined}>
          <select className={control} value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Price (৳)" value={price} onChange={setPrice} error={errors.price} type="number" inputMode="numeric" min={1} />
          <TextField label="Compare-at price (৳, optional)" value={compareAt} onChange={setCompareAt} error={errors.compareAtPrice} type="number" inputMode="numeric" min={0} />
        </div>
        <Field label="Short description" error={errors.shortDescription} hint="Shown in the product popup.">
          <textarea className={`${control} min-h-28 py-2`} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </Card>

      <Card title="Images">
        {!cloudName && <p className="rounded-md bg-rose p-3 text-sm text-maroon">Image uploads are off until the three CLOUDINARY_ values are added to the environment. You can still save the product as a draft.</p>}
        {images.length > 0 && (
          <ul className="flex flex-col gap-3">
            {images.map((image, i) => (
              <li key={image.publicId} data-testid="image-row" className="flex gap-3 rounded-md border border-gold/40 bg-ivory p-2">
                <div className="relative aspect-[4/5] w-20 shrink-0 self-start overflow-hidden rounded" style={{ backgroundColor: image.color }}>
                  {cloudName && <Image src={imageUrl(cloudName, image.publicId)} alt="" fill sizes="80px" className="object-cover" />}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {i === 0 && <span className="text-xs font-semibold text-maroon">Main image</span>}
                  <input className={control} placeholder="Describe the photo (alt text)" aria-label={`Alt text for image ${i + 1}`}
                    value={image.alt} onChange={(e) => setImages((l) => l.map((x) => (x.publicId === image.publicId ? { ...x, alt: e.target.value } : x)))} />
                  <div className="flex flex-wrap gap-1">
                    <Button type="button" variant="ghost" className="px-3" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move image ${i + 1} up`}>↑</Button>
                    <Button type="button" variant="ghost" className="px-3" disabled={i === images.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move image ${i + 1} down`}>↓</Button>
                    <Button type="button" variant="ghost" className="px-3" onClick={() => setImages((l) => l.filter((x) => x.publicId !== image.publicId))} aria-label={`Remove image ${i + 1}`}>Remove</Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {cloudName && (
          <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-md border border-dashed border-gold px-4 text-center font-semibold text-maroon">
            {uploading > 0 ? `Uploading… ${uploading} left` : "Add photos"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple className="sr-only" disabled={uploading > 0}
              onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void addFiles(files); }} />
          </label>
        )}
        {errors.images && <p role="alert" className="text-sm text-maroon">{errors.images}</p>}
      </Card>

      <Card title="Variants and stock">
        <Check label="Track stock" checked={trackStock} onChange={setTrackStock} />
        {variants.map((v, i) => (
          <div key={v.id} data-testid="variant-row" className="grid gap-3 rounded-md border border-gold/40 bg-ivory p-3 sm:grid-cols-2">
            <TextField label="Variant name" value={v.label} onChange={(label) => patchVariant(v.id, { label })} error={errors[`variants.${i}.label`]} placeholder="Maroon" />
            {trackStock && <TextField label="Stock" value={v.stock} onChange={(stock) => patchVariant(v.id, { stock })} error={errors[`variants.${i}.stock`]} type="number" inputMode="numeric" min={0} />}
            <Field label="Photo for this variant" error={errors[`variants.${i}.imageIndex`]}>
              <select className={control} value={indexOf(v.imageId) < 0 ? "" : v.imageId} onChange={(e) => patchVariant(v.id, { imageId: e.target.value })}>
                <option value="">None</option>
                {images.map((image, n) => <option key={image.publicId} value={image.publicId}>Image {n + 1}{image.alt ? `: ${image.alt}` : ""}</option>)}
              </select>
            </Field>
            <div className="self-end">
              <Button type="button" variant="ghost" onClick={() => setVariants((l) => l.filter((x) => x.id !== v.id))}>Remove variant</Button>
            </div>
          </div>
        ))}
        {errors.variants && <p role="alert" className="text-sm text-maroon">{errors.variants}</p>}
        <div>
          <Button type="button" variant="secondary" onClick={() => setVariants((l) => [...l, { id: crypto.randomUUID(), label: "", imageId: "", stock: "" }])}>Add variant</Button>
        </div>
      </Card>

      <Card title="Delivery">
        <Field label="Delivery charge for this product">
          <select className={control} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="default">Use the default charges</option>
            <option value="free">Free delivery</option>
            <option value="custom">Custom charges</option>
          </select>
        </Field>
        {mode === "custom" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Inside Dhaka (৳)" value={inside} onChange={setInside} error={errors["delivery.insideDhaka"]} type="number" inputMode="numeric" min={0} />
            <TextField label="Outside Dhaka (৳)" value={outside} onChange={setOutside} error={errors["delivery.outsideDhaka"]} type="number" inputMode="numeric" min={0} />
          </div>
        )}
      </Card>

      <Card title="Visibility">
        <Field label="Status">
          <select className={control} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>
        </Field>
        <div>
          <Check label="Show in the store" checked={showInStore} onChange={setShowInStore} />
          <Check label="Feature on the home page" checked={featured} onChange={setFeatured} />
        </div>
      </Card>

      <Card title="SEO">
        <TextField label="Title (optional)" value={seoTitle} onChange={setSeoTitle} error={errors["seo.title"]} />
        <Field label="Description (optional)" error={errors["seo.description"]}>
          <textarea className={`${control} min-h-20 py-2`} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} />
        </Field>
        {images.length > 1 && (
          <Field label="Image for Facebook shares">
            <select className={control} value={indexOf(ogImageId) < 0 ? images[0].publicId : ogImageId} onChange={(e) => setOgImageId(e.target.value)}>
              {images.map((image, n) => <option key={image.publicId} value={image.publicId}>Image {n + 1}{image.alt ? `: ${image.alt}` : ""}</option>)}
            </select>
          </Field>
        )}
        <Check label="Hide from search engines" checked={noindex} onChange={setNoindex} />
      </Card>

      <SaveBar notice={notice} busy={saving} disabled={uploading > 0} label={product ? "Save product" : "Create product"} onSave={save} />
      {product && (
        <div className="border-t border-gold/40 pt-4">
          <Button type="button" variant="ghost" disabled={saving} onClick={remove}>Delete product</Button>
        </div>
      )}
    </div>
  );
}
