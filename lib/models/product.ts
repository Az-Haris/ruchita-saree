import { model, models, Schema, type Model } from "mongoose";

export type ProductImage = {
  publicId: string;
  width: number;
  height: number;
  alt: string;
  color: string;
};
export type ProductVariant = {
  id: string;
  label: string;
  imageIndex: number | null;
  stock: number | null;
};
export type ProductDoc = {
  slug: string;
  previousSlugs: string[];
  /** Current and previous slugs. Uniquely indexed, so no other product can take either. */
  slugKeys: string[];
  name: string;
  categorySlug: string;
  price: number;
  compareAtPrice: number | null;
  images: ProductImage[];
  shortDescription: string;
  variants: ProductVariant[];
  trackStock: boolean;
  delivery: { mode: "default" | "free" | "custom"; insideDhaka: number | null; outsideDhaka: number | null };
  status: "draft" | "published";
  showInStore: boolean;
  featured: boolean;
  seo: { title: string; description: string; ogImageIndex: number; noindex: boolean };
  landing: { blocks: unknown[]; draftBlocks: unknown[]; stickyBar: boolean; draftStickyBar: boolean; revision: number };
  revision: number;
  publishedAt: Date | null;
  /** Set instead of deleting a product that was ever published, so its URLs stay reserved. */
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const nullableInt = { type: Number, default: null };

const schema = new Schema<ProductDoc>(
  {
    slug: { type: String, required: true },
    previousSlugs: { type: [String], default: [] },
    slugKeys: { type: [String], required: true, unique: true },
    name: { type: String, required: true },
    categorySlug: { type: String, default: "" },
    price: { type: Number, required: true },
    compareAtPrice: nullableInt,
    images: [
      { _id: false, publicId: String, width: Number, height: Number, alt: { type: String, default: "" }, color: String },
    ],
    shortDescription: { type: String, default: "" },
    variants: [{ _id: false, id: String, label: String, imageIndex: nullableInt, stock: nullableInt }],
    trackStock: { type: Boolean, default: false },
    delivery: {
      mode: { type: String, enum: ["default", "free", "custom"], default: "default" },
      insideDhaka: nullableInt,
      outsideDhaka: nullableInt,
    },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    showInStore: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
    seo: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      ogImageIndex: { type: Number, default: 0 },
      noindex: { type: Boolean, default: false },
    },
    landing: {
      blocks: { type: [Schema.Types.Mixed], default: [] },
      draftBlocks: { type: [Schema.Types.Mixed], default: [] },
      stickyBar: { type: Boolean, default: true },
      draftStickyBar: { type: Boolean, default: true },
      revision: { type: Number, default: 0 },
    },
    revision: { type: Number, default: 1 },
    publishedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
schema.index({ slug: 1 });
schema.index({ createdAt: -1 });

export const Product: Model<ProductDoc> =
  (models.Product as Model<ProductDoc>) ?? model("Product", schema);
