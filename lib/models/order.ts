import { model, models, Schema, type Model, type Types } from "mongoose";
import type { Zone } from "../pricing";

export const ORDER_STATUSES = ["new", "confirmed", "shipped", "delivered", "cancelled", "returned"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderItem = {
  productId: Types.ObjectId;
  variantId: string | null;
  name: string;
  slug: string;
  image: string;
  variantLabel: string;
  unitPrice: number;
  qty: number;
  lineTotal: number;
  /** True if this line decremented stock, so a later cancellation knows what to restore. */
  stockTaken: boolean;
};
type ChannelResult = { status: string; at: Date | null; error: string };
export type OrderDoc = {
  orderNo: number;
  publicId: string;
  idempotencyKey: string;
  items: OrderItem[];
  customer: { name: string; phone: string; address: string; note: string };
  zone: Zone;
  subtotal: number;
  deliveryCharge: number;
  total: number;
  source: "landing" | "store";
  landingSlug: string;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: Date }[];
  adminNote: string;
  possibleDuplicate: boolean;
  stockRestored: boolean;
  /** Set when the order is marked returned: did the admin say the items can be sold again? */
  returnResellable: boolean | null;
  notifications: { telegram: ChannelResult; email: ChannelResult; capi: ChannelResult };
  tracking: {
    fbp: string; fbc: string; clientIp: string; userAgent: string; eventSourceUrl: string;
    utm: { source: string; medium: string; campaign: string; content: string; term: string };
  };
  createdAt: Date;
  updatedAt: Date;
};

const str = { type: String, default: "" };
const channel = { status: str, at: { type: Date, default: null }, error: str };

const schema = new Schema<OrderDoc>(
  {
    orderNo: { type: Number, required: true, unique: true },
    publicId: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true },
    items: [{
      _id: false, productId: Schema.Types.ObjectId, variantId: { type: String, default: null },
      name: String, slug: String, image: str, variantLabel: str,
      unitPrice: Number, qty: Number, lineTotal: Number, stockTaken: Boolean,
    }],
    customer: { name: String, phone: { type: String, index: true }, address: String, note: str },
    zone: { type: String, enum: ["inside_dhaka", "outside_dhaka"], required: true },
    subtotal: Number,
    deliveryCharge: Number,
    total: Number,
    source: { type: String, enum: ["landing", "store"], required: true },
    landingSlug: str,
    status: { type: String, enum: ORDER_STATUSES, default: "new", index: true },
    statusHistory: [{ _id: false, status: String, at: Date }],
    adminNote: str,
    possibleDuplicate: { type: Boolean, default: false },
    stockRestored: { type: Boolean, default: false },
    returnResellable: { type: Boolean, default: null },
    notifications: { telegram: channel, email: channel, capi: channel },
    tracking: {
      fbp: str, fbc: str, clientIp: str, userAgent: str, eventSourceUrl: str,
      utm: { source: str, medium: str, campaign: str, content: str, term: str },
    },
  },
  { timestamps: true },
);
schema.index({ createdAt: -1 });

export const Order: Model<OrderDoc> = (models.Order as Model<OrderDoc>) ?? model("Order", schema);
