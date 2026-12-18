"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef } from "react";
import { track, type PixelItem } from "@/lib/pixel";

/**
 * Meta's standard snippet, split in two. The small queue stub below is plain HTML in the page, so
 * events fired while the page hydrates are queued instead of lost. The heavy fbevents.js file loads
 * afterInteractive and then drains the queue.
 */
const stub = (id: string) =>
  `!function(f,b){if(f.fbq)return;var n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[]}(window,document);fbq('init',${JSON.stringify(id)});fbq('track','PageView');`;

export function Pixel({ id }: { id: string }) {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    // The stub already sent the PageView for the first load. Later route changes are client-side.
    if (first.current) { first.current = false; return; }
    track("PageView");
  }, [path]);
  if (!id) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: stub(id) }} />
      <Script src="https://connect.facebook.net/en_US/fbevents.js" strategy="afterInteractive" />
    </>
  );
}

/** Fires one event when the page appears (ViewContent on a landing page). */
export function PixelEvent({ event, items }: { event: string; items: PixelItem[] }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track(event, items);
  }, [event, items]);
  return null;
}

/** Purchase (value = the order total, as in the server copy) uses the order's publicId as the event ID, so Meta merges it with the server's copy.
 *  A reload of the thank-you page must not count the sale again. */
export function PurchaseEvent({ publicId, items, total }: { publicId: string; items: PixelItem[]; total: number }) {
  useEffect(() => {
    const key = `pixel-purchase:${publicId}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      // Storage blocked: report once per page load rather than not at all.
    }
    track("Purchase", items, publicId, total);
  }, [publicId, items, total]);
  return null;
}
