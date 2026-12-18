import "server-only";
import { randomBytes } from "node:crypto";
import { connectDb } from "../db";
import { bn } from "../i18n/bn";
import { Counter } from "../models/counter";
import { Order, type OrderItem } from "../models/order";
import { Product } from "../models/product";
import { orderRequestSchema, type OrderRequest } from "../order-schema";
import { normalizePhone } from "../phone";
import { orderTotals, type DeliveryCharges, type DeliveryRule } from "../pricing";
import { consume } from "../rate-limit";
import { getSettings } from "../settings";

const MIN_FILL_MS = 2500;

export type Quote = {
  defaults: DeliveryCharges;
  products: { id: string; price: number; delivery: DeliveryRule }[];
};
export type CreateOrderResult =
  | { ok: true; orderId: string; publicId: string; changedSlugs: string[] }
  | { ok: false; status: number; error: string; quote?: Quote; productId?: string };

class Rejected extends Error {
  constructor(public result: Extract<CreateOrderResult, { ok: false }>) {
    super(result.error);
  }
}
const reject = (error: string, status = 409, quote?: Quote, productId?: string) =>
  new Rejected({ ok: false, status, error, quote, productId });

async function existingOrder(key: string): Promise<CreateOrderResult | null> {
  const found = await Order.findOne({ idempotencyKey: key }).select("publicId").lean();
  return found ? { ok: true, orderId: String(found._id), publicId: found.publicId, changedSlugs: [] } : null;
}

async function nextOrderNo(): Promise<number> {
  // Outside the order transaction on purpose: a rejected order leaves a gap in the numbering,
  // but concurrent orders do not all contend on this one document.
  const bump = () =>
    Counter.findOneAndUpdate({ _id: "order" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" }).lean();
  const doc = await bump().catch((error: { code?: number }) => {
    if (error.code === 11000) return bump();
    throw error;
  });
  return 1000 + doc!.seq;
}

/** The same product and variant sent twice becomes one line, so stock checks see the real quantity. */
function mergeLines(items: OrderRequest["items"]) {
  const lines = new Map<string, OrderRequest["items"][number]>();
  for (const item of items) {
    const key = `${item.productId}:${item.variantId ?? ""}`;
    const prev = lines.get(key);
    lines.set(key, prev ? { ...prev, qty: prev.qty + item.qty } : { ...item });
  }
  return [...lines.values()];
}

export async function createOrder(
  body: unknown,
  client: { ip: string; userAgent: string },
): Promise<CreateOrderResult> {
  const parsed = orderRequestSchema.safeParse(body);
  if (!parsed.success) return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? bn.errors.invalid };
  const data = parsed.data;
  if (data.website !== "") return { ok: false, status: 400, error: bn.errors.invalid };

  const mongoose = await connectDb();
  await Promise.all([Order.init(), Counter.init()]);

  // A retry of an order that already succeeded gets the same answer, before any other check.
  const replay = await existingOrder(data.idempotencyKey);
  if (replay) return replay;

  if (data.elapsedMs < MIN_FILL_MS) return { ok: false, status: 429, error: bn.errors.tooFast };

  const phone = normalizePhone(data.phone)!;
  const settings = await getSettings();
  const { perPhonePerHour, perIpPerHour } = settings.orderLimits;
  if (!(await consume(`order:ip:${client.ip}`, perIpPerHour, 3600)) ||
      !(await consume(`order:phone:${phone}`, perPhonePerHour, 3600))) {
    return { ok: false, status: 429, error: bn.errors.rateLimited };
  }

  const lines = mergeLines(data.items);
  const productIds = [...new Set(lines.map((l) => l.productId))];
  const orderNo = await nextOrderNo();
  const publicId = randomBytes(16).toString("base64url");

  const session = await mongoose.startSession();
  let orderId = "";
  try {
    const changedSlugs = await session.withTransaction(async () => {
      const products = await Product.find({ _id: { $in: productIds }, status: "published", deletedAt: null })
        .session(session)
        .lean();
      const byId = new Map(products.map((p) => [String(p._id), p]));
      const items: OrderItem[] = [];
      const rules: DeliveryRule[] = [];
      const touched = new Set<string>();

      for (const line of lines) {
        const p = byId.get(line.productId);
        if (!p) throw reject(bn.errors.unavailable, 409, undefined, line.productId);
        const variant = p.variants.find((v) => v.id === line.variantId);
        if (p.variants.length > 0 ? !variant : line.variantId !== null) throw reject(bn.errors.variant);
        if (p.trackStock) {
          const taken = await Product.updateOne(
            { _id: p._id, variants: { $elemMatch: { id: line.variantId, stock: { $gte: line.qty } } } },
            { $inc: { "variants.$.stock": -line.qty, revision: 1 } },
            { session },
          );
          if (taken.modifiedCount !== 1) throw reject(bn.errors.soldOut, 409, undefined, line.productId);
          touched.add(p.slug);
        }
        const imageIndex = variant?.imageIndex ?? 0;
        items.push({
          productId: p._id, variantId: line.variantId, name: p.name, slug: p.slug,
          image: p.images[imageIndex]?.publicId ?? "", variantLabel: variant?.label ?? "",
          unitPrice: p.price, qty: line.qty, lineTotal: p.price * line.qty, stockTaken: p.trackStock,
        });
        rules.push({ mode: p.delivery.mode, insideDhaka: p.delivery.insideDhaka ?? null, outsideDhaka: p.delivery.outsideDhaka ?? null });
      }

      const totals = orderTotals(
        items.map((item, i) => ({ unitPrice: item.unitPrice, qty: item.qty, delivery: rules[i] })),
        data.zone,
        settings.delivery,
      );
      if (totals.total !== data.expectedTotal) {
        throw reject(bn.errors.changed, 409, {
          defaults: settings.delivery,
          products: items.map((item, i) => ({ id: String(item.productId), price: item.unitPrice, delivery: rules[i] })),
        });
      }

      const since = new Date(Date.now() - 24 * 3600 * 1000);
      const duplicate = await Order.exists({
        "customer.phone": phone, "items.productId": { $in: productIds }, createdAt: { $gte: since },
      }).session(session);

      const [created] = await Order.create(
        [{
          orderNo, publicId, idempotencyKey: data.idempotencyKey, items, ...totals,
          customer: { name: data.name, phone, address: data.address, note: data.note },
          zone: data.zone, source: data.source,
          landingSlug: data.source === "landing" ? items[0].slug : "",
          statusHistory: [{ status: "new", at: new Date() }],
          possibleDuplicate: !!duplicate,
          tracking: { ...data.tracking, clientIp: client.ip, userAgent: client.userAgent.slice(0, 500) },
        }],
        { session },
      );
      orderId = String(created._id);
      return [...touched];
    });
    return { ok: true, orderId, publicId, changedSlugs };
  } catch (error) {
    if (error instanceof Rejected) return error.result;
    // Two requests with the same key raced: the other one won, so return its order.
    const winner = await existingOrder(data.idempotencyKey);
    if (winner) return winner;
    throw error;
  } finally {
    await session.endSession();
  }
}
