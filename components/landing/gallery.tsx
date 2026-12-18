"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const Lightbox = dynamic(() => import("./lightbox"), { ssr: false });

/** Wraps server-rendered images and opens a zoom view on tap. The lightbox code loads on first use. */
export function GalleryZoom({ items, children }: { items: { src: string; alt: string }[]; children: React.ReactNode }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div onClick={(e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-zoom]");
      if (el && items.length > 0) setOpen(Number(el.dataset.zoom));
    }}>
      {children}
      {open !== null && items[open]?.src && <Lightbox items={items} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
