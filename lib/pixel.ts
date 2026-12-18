"use client";

/** Browser side of the Meta Pixel. Every call is a safe no-op when no pixel is installed. */
declare global {
  interface Window { fbq?: (...args: unknown[]) => void }
}

export type PixelItem = { id: string; quantity: number; item_price: number };

export function pixelData(items: PixelItem[], value?: number) {
  return {
    content_type: "product",
    content_ids: items.map((i) => i.id),
    contents: items,
    num_items: items.reduce((n, i) => n + i.quantity, 0),
    value: value ?? items.reduce((sum, i) => sum + i.quantity * i.item_price, 0),
    currency: "BDT",
  };
}

/** `value` overrides the items total, for Purchase: what the customer pays includes delivery. */
export function track(event: string, items?: PixelItem[], eventId?: string, value?: number) {
  try {
    if (typeof window.fbq !== "function") return;
    const data = items ? pixelData(items, value) : undefined;
    if (eventId) window.fbq("track", event, data ?? {}, { eventID: eventId });
    else window.fbq("track", event, data);
  } catch {
    // Tracking must never break the page.
  }
}

let checkoutStarted = false;
/** The first focus in the form and arriving at /checkout both count, but only once per page load. */
export function trackInitiateCheckout(items: PixelItem[]) {
  if (checkoutStarted || items.length === 0) return;
  checkoutStarted = true;
  track("InitiateCheckout", items);
}
