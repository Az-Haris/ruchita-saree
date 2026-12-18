import { model, models, Schema, type Model } from "mongoose";

export type Category = { id: string; name: string; slug: string; order: number };
export type Logo = { publicId: string; width: number; height: number; alt: string; color: string };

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
  orderLimits: { perPhonePerHour: number; perIpPerHour: number };
  /** Secrets are stored encrypted (see lib/crypto.ts) and never returned by getSettings(). */
  notifications: {
    telegram: { enabled: boolean; botToken: string; chatId: string };
    email: {
      enabled: boolean; provider: "resend" | "smtp"; recipients: string[]; from: string; resendApiKey: string;
      smtp: { host: string; port: number; secure: boolean; user: string; pass: string };
    };
  };
  pixel: { enabled: boolean; pixelId: string; capiToken: string; testEventCode: string };
  homeHero: { image: Logo | null; heading: string; subheading: string; buttonLabel: string };
  brandStory: { title: string; text: string };
  landingFooter: { show: boolean; links: { label: string; url: string }[] };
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
    notifications: {
      telegram: { enabled: { type: Boolean, default: false }, botToken: str, chatId: str },
      email: {
        enabled: { type: Boolean, default: false },
        provider: { type: String, enum: ["resend", "smtp"], default: "resend" },
        recipients: { type: [String], default: [] },
        from: str, resendApiKey: str,
        smtp: { host: str, port: { type: Number, default: 587 }, secure: { type: Boolean, default: false }, user: str, pass: str },
      },
    },
    pixel: { enabled: { type: Boolean, default: false }, pixelId: str, capiToken: str, testEventCode: str },
    homeHero: {
      image: {
        type: new Schema<Logo>({ publicId: String, width: Number, height: Number, alt: String, color: String }, { _id: false }),
        default: null,
      },
      heading: str, subheading: str, buttonLabel: str,
    },
    brandStory: { title: str, text: str },
    orderLimits: {
      perPhonePerHour: { type: Number, default: 3 },
      perIpPerHour: { type: Number, default: 60 },
    },
    landingFooter: {
      show: { type: Boolean, default: true },
      links: [{ _id: false, label: String, url: String }],
    },
  },
  { timestamps: true },
);

export const Settings: Model<SettingsDoc> =
  (models.Settings as Model<SettingsDoc>) ?? model("Settings", schema);
