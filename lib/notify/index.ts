import "server-only";
import { connectDb } from "../db";
import { Order, type OrderDoc } from "../models/order";
import { sendEmailOrder, sendTelegramOrder, type SendResult } from "./senders";
import { getNotificationConfig } from "./settings";
import type { NotifyOrder } from "./format";

export type Channel = "telegram" | "email";
const STALE_SENDING_MS = 2 * 60_000;

function toNotifyOrder(o: OrderDoc & { _id: unknown }): NotifyOrder {
  return {
    id: String(o._id), orderNo: o.orderNo, source: o.source, landingSlug: o.landingSlug, zone: o.zone,
    items: o.items.map(({ name, variantLabel, qty, lineTotal }) => ({ name, variantLabel, qty, lineTotal })),
    customer: o.customer, subtotal: o.subtotal, deliveryCharge: o.deliveryCharge, total: o.total,
    possibleDuplicate: o.possibleDuplicate, createdAt: o.createdAt,
  };
}

/**
 * Takes the channel for this send. An automatic send only claims a channel that was never tried,
 * so a retried request cannot alert twice. A manual resend may also take a failed or sent one.
 */
async function claim(id: string, channel: Channel, manual: boolean) {
  const path = `notifications.${channel}`;
  const free = manual
    ? { $or: [{ [`${path}.status`]: { $ne: "sending" } }, { [`${path}.at`]: { $lt: new Date(Date.now() - STALE_SENDING_MS) } }] }
    : { [`${path}.status`]: "" };
  return Order.findOneAndUpdate({ _id: id, ...free }, { $set: { [`${path}.status`]: "sending", [`${path}.at`]: new Date(), [`${path}.error`]: "" } }, { returnDocument: "after" }).lean();
}

async function runChannel(id: string, channel: Channel, manual: boolean): Promise<void> {
  const order = await claim(id, channel, manual);
  if (!order) return;
  let result: SendResult | "skipped";
  try {
    const config = await getNotificationConfig();
    if (!config[channel].enabled) result = "skipped";
    else if (channel === "telegram") result = await sendTelegramOrder(config.telegram, toNotifyOrder(order));
    else result = await sendEmailOrder(config.email, toNotifyOrder(order));
  } catch (e) {
    // Unreadable stored secret, database hiccup and so on. Never let it escape.
    result = { ok: false, error: e instanceof Error ? e.message.slice(0, 300) : "Unknown error" };
  }
  const state = result === "skipped" ? { status: "skipped", error: "" } : result.ok ? { status: "sent", error: "" } : { status: "failed", error: result.error };
  await Order.updateOne({ _id: id }, { $set: { [`notifications.${channel}.status`]: state.status, [`notifications.${channel}.error`]: state.error, [`notifications.${channel}.at`]: new Date() } });
}

/** Both channels run independently. Nothing here ever throws, so it cannot affect the order. */
export async function notifyOrder(id: string, only?: Channel, manual = false): Promise<void> {
  try {
    await connectDb();
    const channels: Channel[] = only ? [only] : ["telegram", "email"];
    await Promise.allSettled(channels.map((c) => runChannel(id, c, manual)));
  } catch (e) {
    console.error("notification run failed:", e instanceof Error ? e.name : "unknown");
  }
}
