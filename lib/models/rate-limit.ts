import { model, models, Schema, type Model } from "mongoose";

export type RateLimitDoc = { _id: string; count: number; expiresAt: Date };

const schema = new Schema<RateLimitDoc>({
  _id: String,
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

export const RateLimit: Model<RateLimitDoc> =
  (models.RateLimit as Model<RateLimitDoc>) ?? model("RateLimit", schema);
