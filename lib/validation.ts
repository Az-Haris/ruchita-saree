import { z } from "zod";

// Shared by admin forms and server actions.

const taka = z
  .number({ error: "Enter a whole number of taka" })
  .int("Use whole taka, no decimals")
  .min(0, "Cannot be negative")
  .max(10_000_000, "That amount is too large");

export const slugSchema = z
  .string()
  .trim()
  .min(1, "Enter a URL slug")
  .max(100)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase English letters, numbers and hyphens");

export const imageSchema = z.object({
  publicId: z.string().regex(/^saree-store\/[0-9a-f-]{36}$/, "Invalid image"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().trim().max(200),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export type ImageInput = z.infer<typeof imageSchema>;

const variantSchema = z.object({
  id: z.uuid(),
  label: z.string().trim().min(1, "Give the variant a name").max(100),
  imageIndex: z.number().int().min(0).nullable(),
  stock: z.number({ error: "Enter a whole number" }).int("Enter a whole number").min(0, "Cannot be negative").nullable(),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(1, "Enter the product name").max(200),
    slug: slugSchema,
    categorySlug: z.string().max(100),
    price: taka.min(1, "Enter a price"),
    compareAtPrice: taka.nullable(),
    images: z.array(imageSchema).max(30),
    shortDescription: z.string().trim().max(2000),
    variants: z.array(variantSchema).max(100),
    trackStock: z.boolean(),
    delivery: z.object({
      mode: z.enum(["default", "free", "custom"]),
      insideDhaka: taka.nullable(),
      outsideDhaka: taka.nullable(),
    }),
    status: z.enum(["draft", "published"]),
    showInStore: z.boolean(),
    featured: z.boolean(),
    seo: z.object({
      title: z.string().trim().max(200),
      description: z.string().trim().max(500),
      ogImageIndex: z.number().int().min(0),
      noindex: z.boolean(),
    }),
  })
  .superRefine((p, ctx) => {
    const fail = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    if (p.compareAtPrice !== null && p.compareAtPrice <= p.price)
      fail(["compareAtPrice"], "Must be higher than the price, or left empty");
    if (p.delivery.mode === "custom") {
      if (p.delivery.insideDhaka === null) fail(["delivery", "insideDhaka"], "Enter the inside Dhaka charge");
      if (p.delivery.outsideDhaka === null) fail(["delivery", "outsideDhaka"], "Enter the outside Dhaka charge");
    }
    if (p.status === "published" && p.images.length === 0) fail(["images"], "Add at least one image before publishing");
    if (p.trackStock && p.variants.length === 0)
      fail(["variants"], "Stock is counted per variant. Add at least one (for example “Default”).");
    const labels = new Set<string>();
    const ids = new Set<string>();
    p.variants.forEach((v, i) => {
      const key = v.label.toLocaleLowerCase();
      if (labels.has(key)) fail(["variants", i, "label"], "Two variants have the same name");
      labels.add(key);
      if (ids.has(v.id)) fail(["variants", i, "label"], "Duplicate variant id");
      ids.add(v.id);
      if (p.trackStock && v.stock === null) fail(["variants", i, "stock"], "Enter the stock");
      if (v.imageIndex !== null && v.imageIndex >= p.images.length) fail(["variants", i, "imageIndex"], "That image no longer exists");
    });
    if (p.seo.ogImageIndex >= Math.max(p.images.length, 1)) fail(["seo", "ogImageIndex"], "That image no longer exists");
  });
export type ProductInput = z.infer<typeof productSchema>;

const link = z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Enter a full link starting with https://" }).max(500)]);

export const generalSettingsSchema = z.object({
  siteName: z.string().trim().max(100),
  logo: imageSchema.nullable(),
  phone: z.string().trim().max(40),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  social: z.object({ facebook: link, instagram: link, youtube: link, tiktok: link }),
  announcement: z.string().trim().max(300),
});
export type GeneralSettingsInput = z.infer<typeof generalSettingsSchema>;

export const deliverySettingsSchema = z.object({ insideDhaka: taka, outsideDhaka: taka });

export const homeSettingsSchema = z.object({
  homeHero: z.object({
    image: imageSchema.nullable(),
    heading: z.string().trim().max(150),
    subheading: z.string().trim().max(400),
    buttonLabel: z.string().trim().max(50),
  }),
  brandStory: z.object({ title: z.string().trim().max(150), text: z.string().trim().max(2000) }),
});
export type HomeSettingsInput = z.infer<typeof homeSettingsSchema>;

export const landingFooterSchema = z.object({
  show: z.boolean(),
  links: z
    .array(z.object({
      label: z.string().trim().min(1, "Enter the link text").max(100),
      url: z.string().trim().max(500).regex(/^(https?:\/\/|\/(?!\/))/, "Start with https:// or /"),
    }))
    .max(10),
});
export type LandingFooterInput = z.infer<typeof landingFooterSchema>;

const perHour = z.number({ error: "Enter a whole number" }).int("Enter a whole number").min(1, "At least 1").max(100_000);
export const orderLimitsSchema = z.object({ perPhonePerHour: perHour, perIpPerHour: perHour });

const mailbox = z.string().trim().max(200).regex(/^[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+$|^[^<>]+<[^<>@\s]+@[^<>@\s]+\.[^<>@\s]+>$/, "Enter an email like shop@example.com, or Name <shop@example.com>");
const secret = z.string().max(500); // empty means keep the saved value

export const telegramSettingsSchema = z.object({
  enabled: z.boolean(),
  botToken: secret.regex(/^$|^\d{5,}:[\w-]{20,}$/, "That does not look like a bot token. It looks like 123456789:AAH…"),
  chatId: z.string().trim().max(100).regex(/^$|^-?\d+$|^@\w{4,}$/, "Use the numeric chat ID (like -1001234567890) or @channelname"),
});

export const emailSettingsSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(["resend", "smtp"]),
  from: mailbox.or(z.literal("")),
  recipients: z.array(z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"))).max(10),
  resendApiKey: secret,
  smtp: z.object({
    host: z.string().trim().max(200),
    port: z.number({ error: "Enter a port number" }).int().min(1).max(65535),
    secure: z.boolean(),
    user: z.string().trim().max(200),
    pass: secret,
  }),
});

export const categoriesSchema = z
  .array(
    z.object({
      id: z.uuid(),
      name: z.string().trim().min(1, "Enter a name").max(100),
      slug: slugSchema,
    }),
  )
  .max(100)
  .superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.forEach((c, i) => {
      if (seen.has(c.slug)) ctx.addIssue({ code: "custom", path: [i, "slug"], message: "Two categories have the same slug" });
      seen.add(c.slug);
    });
  });
export type CategoryInput = z.infer<typeof categoriesSchema>[number];

export type FieldErrors = Record<string, string>;
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
}

export const pixelSettingsSchema = z.object({
  enabled: z.boolean(),
  pixelId: z.string().trim().regex(/^$|^\d{8,20}$/, "The Pixel ID is a number with 8 to 20 digits"),
  capiToken: secret, // empty means keep the saved token
  testEventCode: z.string().trim().max(40).regex(/^$|^[A-Za-z0-9_-]+$/, "Use only letters and numbers, like TEST12345"),
});
