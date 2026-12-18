"use client";

import { useSyncExternalStore } from "react";

function subscribe(tick: () => void) {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}

export function Countdown({ endsAt }: { endsAt: number }) {
  // null during SSR: the static HTML cannot know the time, so it reserves the space.
  const now = useSyncExternalStore<number | null>(subscribe, () => Math.floor(Date.now() / 1000), () => null);
  const left = now === null ? null : Math.floor(endsAt / 1000) - now;
  if (left !== null && left <= 0) return null;
  const parts = left === null ? null : [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
  return (
    <div className="flex justify-center gap-2" role="timer">
      {["দিন", "ঘণ্টা", "মিনিট", "সেকেন্ড"].map((label, i) => (
        <span key={label} className="w-16 rounded-md bg-ivory py-2 text-center text-ink">
          <span className="block text-xl font-semibold tabular-nums">{parts ? String(parts[i]).padStart(2, "0") : "--"}</span>
          <span className="block text-xs">{label}</span>
        </span>
      ))}
    </div>
  );
}
