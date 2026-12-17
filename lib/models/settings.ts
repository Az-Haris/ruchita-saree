import { model, models, Schema, type Model } from "mongoose";

// Phase 1 only needs the brand name. Later phases extend this schema.
export type SettingsDoc = { _id: string; siteName: string };

const schema = new Schema<SettingsDoc>(
  { _id: { type: String, default: "settings" }, siteName: { type: String, default: "" } },
  { timestamps: true },
);

export const Settings: Model<SettingsDoc> =
  (models.Settings as Model<SettingsDoc>) ?? model("Settings", schema);
