import { model, models, Schema, type Model } from "mongoose";

export type AdminDoc = {
  email: string;
  passwordHash: string;
  /** Bumped on password reset, which invalidates existing sessions. */
  sessionVersion: number;
};

const schema = new Schema<AdminDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    sessionVersion: { type: Number, required: true, default: 1 },
  },
  { timestamps: true },
);

export const Admin: Model<AdminDoc> = (models.Admin as Model<AdminDoc>) ?? model("Admin", schema);
