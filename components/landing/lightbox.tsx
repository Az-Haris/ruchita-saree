"use client";

import { useEffect, useRef, useState } from "react";

export default function Lightbox({ items, start, onClose }: { items: { src: string; alt: string }[]; start: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(start);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  const step = (by: number) => setIndex((i) => (i + by + items.length) % items.length);
  const btn = "flex size-12 items-center justify-center rounded-full bg-ivory/90 text-2xl text-ink";
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.stopPropagation()}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink/95 p-0">
      <div className="flex h-full flex-col">
        <div className="flex justify-end p-3">
          <button type="button" className={btn} aria-label="বন্ধ করুন" onClick={() => ref.current?.close()}>×</button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          {/* eslint-disable-next-line @next/next/no-img-element -- full-size zoom view */}
          <img src={items[index].src} alt={items[index].alt} className="mx-auto h-full w-full touch-pinch-zoom object-contain" />
        </div>
        {items.length > 1 && (
          <div className="flex items-center justify-center gap-6 p-3 text-ivory">
            <button type="button" className={btn} aria-label="আগের ছবি" onClick={() => step(-1)}>‹</button>
            <span className="tabular-nums">{index + 1} / {items.length}</span>
            <button type="button" className={btn} aria-label="পরের ছবি" onClick={() => step(1)}>›</button>
          </div>
        )}
      </div>
    </dialog>
  );
}
