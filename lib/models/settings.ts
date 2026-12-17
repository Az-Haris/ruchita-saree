import { model, models, Schema, type Model } from "mongoose";

export type Category = { id: string; name: string; slug: string; order: number };
export type Logo = { publicId: string; width: number; height: number; alt: string; color: string };

// Later phases add home hero, pixel, notifications and landing footer.
export type SettingsDoc = {
  _id: string;
  siteName: string;
  logo: Logo | null;
  phone: string;
  email: string;
  social: { facebook: string; instagram: string; youtube: string; tiktok: string };
  announcement: string;
  categories: Category[];
  delivery: { insideDhaka: number; outsideDhaka: number };
};

const str = { type: String, default: "" };
const schema = new Schema<SettingsDoc>(
  {
    _id: { type: String, default: "settings" },
    siteName: str,
    logo: {
      type: new Schema<Logo>(
        { publicId: String, width: Number, height: Number, alt: String, color: String },
        { _id: false },
      ),
      default: null,
    },
    phone: str,
    email: str,
    social: { facebook: str, instagram: str, youtube: str, tiktok: str },
    announcement: str,
    categories: [{ _id: false, id: String, name: String, slug: String, order: Number }],
    delivery: {
      insideDhaka: { type: Number, default: 120 },
      outsideDhaka: { type: Number, default: 150 },
    },
  },
  { timestamps: true },
);

export const Settings: Model<SettingsDoc> =
  (models.Settings as Model<SettingsDoc>) ?? model("Settings", schema);
