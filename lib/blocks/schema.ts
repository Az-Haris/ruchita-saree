import { z } from "zod";
import { imageSchema } from "../validation";

const line = z.string().max(300);
const para = z.string().max(5000);
const image = imageSchema.nullable();

export const ICONS = ["star", "heart", "gift", "truck", "shield", "check", "phone", "return"] as const;

/** How the admin editor draws a prop. */
export type FieldDef =
  | { key: string; label: string; kind: "text" | "textarea" | "image" | "images" | "datetime"; hint?: string }
  | { key: string; label: string; kind: "select"; options: readonly string[] }
  | { key: string; label: string; kind: "list"; itemLabel: string; fields: FieldDef[]; empty: Record<string, unknown> };

function def<S extends z.ZodType>(d: {
  label: string; variants: readonly [string, string, ...string[]]; props: S; defaults: z.infer<S>; fields: FieldDef[];
}) {
  return d;
}

export const blockDefs = {
  hero: def({
    label: "Hero", variants: ["split", "full-bleed"],
    props: z.object({ heading: line, subheading: para, buttonLabel: line, image }),
    defaults: { heading: "", subheading: "", buttonLabel: "অর্ডার করুন", image: null },
    fields: [
      { key: "heading", label: "Heading", kind: "text", hint: "Empty uses the product name." },
      { key: "subheading", label: "Subheading", kind: "textarea" },
      { key: "buttonLabel", label: "Button label", kind: "text" },
      { key: "image", label: "Image", kind: "image", hint: "Empty uses the product’s main photo." },
    ],
  }),
  gallery: def({
    label: "Gallery", variants: ["carousel", "grid", "lookbook"],
    props: z.object({ title: line, images: z.array(imageSchema).max(30) }),
    defaults: { title: "", images: [] },
    fields: [
      { key: "title", label: "Title", kind: "text" },
      { key: "images", label: "Photos", kind: "images", hint: "Empty uses all of the product’s photos." },
    ],
  }),
  offer: def({
    label: "Offer", variants: ["card", "banner"],
    props: z.object({ line, endsAt: z.string().max(40) }),
    defaults: { line: "", endsAt: "" },
    fields: [
      { key: "line", label: "Short line", kind: "text", hint: "Price and savings come from the product." },
      { key: "endsAt", label: "Countdown ends (Bangladesh time, optional)", kind: "datetime" },
    ],
  }),
  highlights: def({
    label: "Highlights", variants: ["grid", "list"],
    props: z.object({ title: line, items: z.array(z.object({ icon: z.enum(ICONS), text: line })).max(6) }),
    defaults: { title: "কেন এই শাড়ি", items: [] },
    fields: [
      { key: "title", label: "Title", kind: "text" },
      { key: "items", label: "Points (3 to 6 works best)", kind: "list", itemLabel: "point", empty: { icon: "star", text: "" }, fields: [
        { key: "icon", label: "Icon", kind: "select", options: ICONS },
        { key: "text", label: "Text", kind: "text" },
      ] },
    ],
  }),
  details: def({
    label: "Details", variants: ["table", "cards"],
    props: z.object({ title: line, rows: z.array(z.object({ label: line, value: para })).max(20) }),
    defaults: { title: "বিস্তারিত", rows: [
      { label: "ফেব্রিক", value: "" }, { label: "দৈর্ঘ্য", value: "" }, { label: "ব্লাউজ পিস", value: "" }, { label: "যত্ন", value: "" },
    ] },
    fields: [
      { key: "title", label: "Title", kind: "text" },
      { key: "rows", label: "Rows (rows with an empty value are not shown)", kind: "list", itemLabel: "row", empty: { label: "", value: "" }, fields: [
        { key: "label", label: "Label", kind: "text" },
        { key: "value", label: "Value", kind: "textarea" },
      ] },
    ],
  }),
  story: def({
    label: "Story", variants: ["image-left", "image-right"],
    props: z.object({ title: line, text: para, image }),
    defaults: { title: "", text: "", image: null },
    fields: [
      { key: "title", label: "Title", kind: "text" },
      { key: "text", label: "Text", kind: "textarea" },
      { key: "image", label: "Image", kind: "image" },
    ],
  }),
  video: def({
    label: "Video", variants: ["portrait", "landscape"],
    props: z.object({ title: line, url: z.string().max(500) }),
    defaults: { title: "", url: "" },
    fields: [
      { key: "title", label: "Title", kind: "text" },
      { key: "url", label: "YouTube or Facebook video link", kind: "text" },
    ],
  }),
  proof: def({
    label: "Customer proof", variants: ["screenshots", "quotes"],
    props: z.object({ title: line, images: z.array(imageSchema).max(20), quotes: z.array(z.object({ text: para, name: line })).max(20) }),
    defaults: { title: "ক্রেতারা যা বলছেন", images: [], quotes: [] },
    fields: [
      { key: "title", label: "Title", kind: "text" },
      { key: "images", label: "Screenshots (shown in the “screenshots” style)", kind: "images" },
      { key: "quotes", label: "Quotes (shown in the “quotes” style)", kind: "list", itemLabel: "quote", empty: { text: "", name: "" }, fields: [
        { key: "text", label: "Quote", kind: "textarea" },
        { key: "name", label: "Customer name", kind: "text" },
      ] },
    ],
  }),
  faq: def({
    label: "FAQ", variants: ["lines", "cards"],
    props: z.object({ title: line, items: z.array(z.object({ q: line, a: para })).max(30) }),
    defaults: { title: "সাধারণ প্রশ্ন", items: [] },
    fields: [
      { key: "title", label: "Title", kind: "text" },
      { key: "items", label: "Questions", kind: "list", itemLabel: "question", empty: { q: "", a: "" }, fields: [
        { key: "q", label: "Question", kind: "text" },
        { key: "a", label: "Answer", kind: "textarea" },
      ] },
    ],
  }),
  trust: def({
    label: "Trust badges", variants: ["row", "cards"],
    props: z.object({ items: z.array(z.object({ icon: z.enum(ICONS), text: line })).max(8) }),
    defaults: { items: [{ icon: "check", text: "ক্যাশ অন ডেলিভারি" }] },
    fields: [
      { key: "items", label: "Badges", kind: "list", itemLabel: "badge", empty: { icon: "check", text: "" }, fields: [
        { key: "icon", label: "Icon", kind: "select", options: ICONS },
        { key: "text", label: "Text", kind: "text" },
      ] },
    ],
  }),
  order: def({
    label: "Order form", variants: ["card", "plain"],
    props: z.object({ title: line }),
    defaults: { title: "অর্ডার করতে ফর্মটি পূরণ করুন" },
    fields: [{ key: "title", label: "Title", kind: "text" }],
  }),
};

export type BlockType = keyof typeof blockDefs;
export const blockTypes = Object.keys(blockDefs) as BlockType[];
export type PropsOf<T extends BlockType> = z.infer<(typeof blockDefs)[T]["props"]>;
export type Block = { [T in BlockType]: { id: string; type: T; variant: string; hidden: boolean; props: PropsOf<T> } }[BlockType];

const one = <T extends BlockType>(type: T) =>
  z.object({
    id: z.uuid(), type: z.literal(type), variant: z.enum(blockDefs[type].variants), hidden: z.boolean(),
    props: blockDefs[type].props,
  });

export const blockSchema = z.discriminatedUnion("type", [
  one("hero"), one("gallery"), one("offer"), one("highlights"), one("details"), one("story"),
  one("video"), one("proof"), one("faq"), one("trust"), one("order"),
]);
export const draftSchema = z.object({ blocks: z.array(blockSchema).max(60), stickyBar: z.boolean() });

export function newBlock(type: BlockType): Block {
  const d = blockDefs[type];
  return { id: crypto.randomUUID(), type, variant: d.variants[0], hidden: false, props: structuredClone(d.defaults) } as Block;
}

export const starterBlocks = (): Block[] => (["hero", "gallery", "offer", "trust", "order"] as const).map(newBlock);

export function publishProblem(blocks: Block[]): string | null {
  const orders = blocks.filter((b) => b.type === "order");
  if (orders.length !== 1) return "A landing page needs exactly one order form.";
  if (orders[0].hidden) return "The order form is hidden. Unhide it before publishing.";
  return null;
}
