import { describe, expect, it } from "vitest";
import { fieldErrors, productSchema, type ProductInput } from "@/lib/validation";

const image = { publicId: "saree-store/123e4567-e89b-42d3-a456-426614174000", width: 800, height: 1000, alt: "", color: "#aabbcc" };
const variant = { id: "123e4567-e89b-42d3-a456-426614174001", label: "Red", imageIndex: null, stock: null };
const valid: ProductInput = {
  name: "Jamdani", slug: "jamdani-red", categorySlug: "", price: 2500, compareAtPrice: null,
  images: [image], shortDescription: "", variants: [], trackStock: false,
  delivery: { mode: "default", insideDhaka: null, outsideDhaka: null },
  status: "published", showInStore: true, featured: false,
  seo: { title: "", description: "", ogImageIndex: 0, noindex: false },
};
const errors = (patch: object) => {
  const r = productSchema.safeParse({ ...valid, ...patch });
  return r.success ? {} : fieldErrors(r.error);
};

describe("productSchema", () => {
  it("accepts a valid product", () => expect(errors({})).toEqual({}));
  it.each([99.5, -1, 0, NaN])("rejects price %s", (price) => expect(errors({ price })).toHaveProperty("price"));
  it.each(["Red Saree", "লাল", "a--b", "-a", ""])("rejects slug %j", (slug) => expect(errors({ slug })).toHaveProperty("slug"));
  it("requires compare-at to beat the price", () => expect(errors({ compareAtPrice: 2500 })).toHaveProperty("compareAtPrice"));
  it("requires both custom delivery amounts", () => {
    expect(Object.keys(errors({ delivery: { mode: "custom", insideDhaka: null, outsideDhaka: null } }))).toEqual(["delivery.insideDhaka", "delivery.outsideDhaka"]);
  });
  it("allows a custom charge of 0", () => expect(errors({ delivery: { mode: "custom", insideDhaka: 0, outsideDhaka: 0 } })).toEqual({}));
  it("requires an image to publish, but not to draft", () => {
    expect(errors({ images: [] })).toHaveProperty("images");
    expect(errors({ images: [], status: "draft" })).toEqual({});
  });
  it("requires a variant to track stock", () => expect(errors({ trackStock: true })).toHaveProperty("variants"));
  it("requires stock on each variant when tracking", () => expect(errors({ trackStock: true, variants: [variant] })).toHaveProperty(["variants.0.stock"]));
  it("rejects duplicate variant names", () => {
    expect(errors({ variants: [variant, { ...variant, id: "123e4567-e89b-42d3-a456-426614174002", label: "red" }] })).toHaveProperty(["variants.1.label"]);
  });
  it("rejects a variant pointing at a missing image", () => expect(errors({ variants: [{ ...variant, imageIndex: 3 }] })).toHaveProperty(["variants.0.imageIndex"]));
  it("rejects an image from outside our upload folder", () => expect(errors({ images: [{ ...image, publicId: "../other" }] })).toHaveProperty(["images.0.publicId"]));
});
