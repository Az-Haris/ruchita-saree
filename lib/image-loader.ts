"use client";

/** next/image loader. `src` is an untransformed Cloudinary delivery URL; local assets pass through. */
export default function loader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  const marker = "/image/upload/";
  if (!src.startsWith("https://res.cloudinary.com/") || !src.includes(marker)) return src;
  return src.replace(marker, `${marker}c_limit,f_auto,q_${quality ?? "auto"},w_${width}/`);
}
