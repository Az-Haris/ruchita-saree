"use server";

import { isValidObjectId } from "mongoose";
import { connectDb } from "../db";
import { notifyOrder, type Channel } from "../notify";
import { Order, ORDER_STATUSES, type OrderStatus } from "../models/order";
import { Product } from "../models/product";
import { canMove } from "../order-status";
import { revalidateProduct } from "../revalidate";
import { getAdminForAction } from "./auth";
import { expired, type ActionResult } from "./result";

const GONE = "This order no longer exists.";

/**
 * Moves an order to a new status and settles stock in the same transaction.
 *  - cancelled: stock taken by the order goes back automatically.
 *  - returned: goes back only if the admin said the items can be sold again.
 * The `stockRestored` flag and the `from` status are checked in the same write that sets them,
 * so two admins (or one double click) can never restore twice.
 */
export async function updateOrderStatus(
  id: string, from: string, to: string, resellable: boolean | null,
): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  if (typeof id !== "string" || !isValidObjectId(id)) return { ok: false, error: GONE };
  if (!ORDER_STATUSES.includes(from as OrderStatus) || !ORDER_STATUSES.includes(to as OrderStatus))
    return { ok: false, error: "Unknown status." };
  const [f, t] = [from as OrderStatus, to as OrderStatus];
  if (!canMove(f, t)) return { ok: false, error: `An order cannot move from ${f} to ${t}.` };
  if (t === "returned" && typeof resellable !== "boolean")
    return { ok: false, error: "Say whether the returned items can be sold again." };

  const mongoose = await connectDb();
  const session = await mongoose.startSession();
  const slugs = new Set<string>();
  try {
    const outcome = await session.withTransaction(async () => {
      slugs.clear();
      const restore = t === "cancelled" || (t === "returned" && resellable === true);
      const order = await Order.findOneAndUpdate(
        { _id: id, status: f, ...(restore && { stockRestored: false }) },
        {
          $set: { status: t, ...(restore && { stockRestored: true }), ...(t === "returned" && { returnResellable: resellable }) },
          $push: { statusHistory: { status: t, at: new Date() } },
        },
        { session, returnDocument: "before" },
      ).lean();
      if (!order) return "stale" as const;
      if (restore) {
        for (const item of order.items) {
          if (!item.stockTaken || !item.variantId) continue;
          // Only variants that still count stock: a product that stopped tracking has nothing to restore.
          const r = await Product.updateOne(
            { _id: item.productId, variants: { $elemMatch: { id: item.variantId, stock: { $type: "number" } } } },
            { $inc: { "variants.$.stock": item.qty, revision: 1 } },
            { session },
          );
          if (r.modifiedCount === 1) slugs.add(item.slug);
        }
      }
      return "ok" as const;
    });
    if (outcome !== "ok") return { ok: false, error: "This order was changed by someone else. Reload the page to see its current status." };
  } finally {
    await session.endSession();
  }
  if (slugs.size) revalidateProduct([...slugs]);
  return { ok: true };
}

export async function saveOrderNote(id: string, note: string): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  if (typeof id !== "string" || !isValidObjectId(id)) return { ok: false, error: GONE };
  if (typeof note !== "string" || note.length > 2000) return { ok: false, error: "Keep the note under 2000 characters." };
  await connectDb();
  const r = await Order.updateOne({ _id: id }, { $set: { adminNote: note.trim() } });
  return r.matchedCount ? { ok: true } : { ok: false, error: GONE };
}

export async function resendNotification(id: string, channel: Channel | "both"): Promise<ActionResult> {
  if (!(await getAdminForAction())) return expired;
  if (typeof id !== "string" || !isValidObjectId(id) || !["telegram", "email", "capi", "both"].includes(channel)) return { ok: false, error: GONE };
  await connectDb();
  if (!(await Order.exists({ _id: id }))) return { ok: false, error: GONE };
  await notifyOrder(id, channel === "both" ? undefined : channel, true);
  return { ok: true };
}
