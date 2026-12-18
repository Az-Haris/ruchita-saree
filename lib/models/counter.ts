import { model, models, Schema, type Model } from "mongoose";

type CounterDoc = { _id: string; seq: number };
const schema = new Schema<CounterDoc>({ _id: String, seq: { type: Number, default: 0 } });

export const Counter: Model<CounterDoc> =
  (models.Counter as Model<CounterDoc>) ?? model("Counter", schema);
