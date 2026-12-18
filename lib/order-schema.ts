import * as z from "zod/mini";
import { normalizePhone } from "./phone";
import { bn } from "./i18n/bn";

// zod/mini, because this schema also ships to the browser with the checkout form.
const e = bn.errors;
const text = (max: number) => z.string().check(z.trim(), z.maxLength(max));

export const customerFields = {
  name: z.string({ error: e.name }).check(z.trim(), z.minLength(2, e.name), z.maxLength(120, e.name)),
  phone: z.string({ error: e.phone }).check(z.refine((v) => normalizePhone(v) !== null, e.phone)),
  address: z.string({ error: e.address }).check(z.trim(), z.minLength(8, e.address), z.maxLength(600, e.address)),
  zone: z.enum(["inside_dhaka", "outside_dhaka"], { error: e.zone }),
  note: text(600),
};

export const orderRequestSchema = z.object({
  ...customerFields,
  items: z
    .array(
      z.object({
        productId: z.string().check(z.regex(/^[a-f0-9]{24}$/)),
        variantId: z.nullable(z.string().check(z.maxLength(64))),
        qty: z.int().check(z.gte(1), z.lte(99)),
      }),
    )
    .check(z.minLength(1), z.maxLength(50)),
  source: z.enum(["landing", "store"]),
  idempotencyKey: z.uuid(),
  /** The total the customer was shown. A mismatch is reported instead of charged. */
  expectedTotal: z.int(),
  website: z.string(), // honeypot
  elapsedMs: z.int().check(z.gte(0)),
  tracking: z.object({
    fbp: text(300), fbc: text(600), eventSourceUrl: text(2000),
    utm: z.object({ source: text(300), medium: text(300), campaign: text(300), content: text(300), term: text(300) }),
  }),
});
export type OrderRequest = z.infer<typeof orderRequestSchema>;
