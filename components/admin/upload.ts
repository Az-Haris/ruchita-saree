"use client";

import { createUploadSignature } from "@/lib/admin/product-actions";
import type { ImageInput } from "@/lib/validation";

/** Uploads one file from the browser straight to Cloudinary. The file never touches our server. */
export async function uploadImage(file: File): Promise<ImageInput> {
  const signed = await createUploadSignature();
  if (!signed.ok) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full navigation is intended on the admin host
    if ("expired" in signed && signed.expired) window.location.assign("/login");
    throw new Error(signed.error);
  }
  const form = new FormData();
  for (const [key, value] of Object.entries(signed.fields)) form.append(key, String(value));
  form.append("file", file);
  const response = await fetch(signed.url, { method: "POST", body: form }).catch(() => {
    throw new Error(`Could not reach Cloudinary to upload ${file.name}. Check your connection.`);
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.public_id) {
    throw new Error(`${file.name}: ${body?.error?.message ?? `upload failed (${response.status})`}`);
  }
  const color: unknown = body.colors?.[0]?.[0];
  return {
    publicId: body.public_id,
    width: body.width,
    height: body.height,
    alt: "",
    color: typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#F1E9DC",
  };
}
