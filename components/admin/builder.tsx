"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { copyLandingBlocks, saveLanding } from "@/lib/admin/landing-actions";
import { blockDefs, blockTypes, newBlock, type Block, type BlockType, type FieldDef } from "@/lib/blocks/schema";
import { imageUrl } from "@/lib/image-url";
import type { ImageInput } from "@/lib/validation";
import { Card, Check, control, Field } from "./fields";
import { uploadImage } from "./upload";

type Draft = { blocks: Block[]; stickyBar: boolean };
type Media = { cloudName: string | null; productImages: ImageInput[] };

function Thumb({ image, cloudName }: { image: ImageInput; cloudName: string | null }) {
  return (
    <span className="relative block aspect-[4/5] w-16 shrink-0 overflow-hidden rounded" style={{ backgroundColor: image.color }}>
      {cloudName && <Image src={imageUrl(cloudName, image.publicId)} alt="" fill sizes="64px" className="object-cover" />}
    </span>
  );
}

function ImagePicker({ value, multiple, onChange, media, onError }: {
  value: ImageInput[]; multiple: boolean; onChange: (v: ImageInput[]) => void; media: Media; onError: (m: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const add = (images: ImageInput[]) => onChange(multiple ? [...value, ...images] : images.slice(0, 1));
  async function upload(files: File[]) {
    setUploading(true);
    const done: ImageInput[] = [];
    for (const file of files) {
      try { done.push(await uploadImage(file)); } catch (e) { onError(e instanceof Error ? e.message : "Upload failed."); }
    }
    if (done.length) add(done);
    setUploading(false);
  }
  return (
    <div className="flex flex-col gap-2 font-normal">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((image, i) => (
            <div key={`${image.publicId}-${i}`} className="flex flex-col items-center">
              <Thumb image={image} cloudName={media.cloudName} />
              <button type="button" className="min-h-12 text-xs text-maroon" onClick={() => onChange(value.filter((_, n) => n !== i))}>Remove</button>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {media.cloudName && (
          <label className="flex min-h-12 cursor-pointer items-center rounded-md border border-dashed border-gold px-4 text-maroon">
            {uploading ? "Uploading…" : "Upload"}
            <input type="file" className="sr-only" multiple={multiple} disabled={uploading} accept="image/jpeg,image/png,image/webp,image/heic"
              onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void upload(files); }} />
          </label>
        )}
        {media.productImages.length > 0 && (
          <select className={`${control} w-auto`} value="" aria-label="Add one of the product’s photos"
            onChange={(e) => { const img = media.productImages.find((p) => p.publicId === e.target.value); if (img) add([img]); }}>
            <option value="">From product photos…</option>
            {media.productImages.map((p, i) => <option key={p.publicId} value={p.publicId}>Photo {i + 1}{p.alt ? `: ${p.alt}` : ""}</option>)}
          </select>
        )}
      </div>
    </div>
  );
}

function Fields({ defs, values, onChange, media, onError }: {
  defs: FieldDef[]; values: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void; media: Media; onError: (m: string) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {defs.map((f) => {
        const value = values[f.key];
        const set = (v: unknown) => onChange({ ...values, [f.key]: v });
        if (f.kind === "image" || f.kind === "images") {
          const list = f.kind === "images" ? (value as ImageInput[]) : value ? [value as ImageInput] : [];
          return (
            <div key={f.key} className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">{f.label}</span>
              <ImagePicker value={list} multiple={f.kind === "images"} media={media} onError={onError}
                onChange={(v) => set(f.kind === "images" ? v : (v[0] ?? null))} />
              {f.hint && <p className="text-xs">{f.hint}</p>}
            </div>
          );
        }
        if (f.kind === "list") {
          const items = value as Record<string, unknown>[];
          return (
            <div key={f.key} className="flex flex-col gap-2">
              <span className="text-sm font-semibold">{f.label}</span>
              {items.map((item, i) => (
                <div key={i} className="rounded-md border border-gold/40 p-3">
                  <Fields defs={f.fields} values={item} media={media} onError={onError}
                    onChange={(v) => set(items.map((x, n) => (n === i ? v : x)))} />
                  <button type="button" className="min-h-12 text-sm text-maroon" onClick={() => set(items.filter((_, n) => n !== i))}>Remove {f.itemLabel}</button>
                </div>
              ))}
              <div><Button type="button" variant="secondary" onClick={() => set([...items, structuredClone(f.empty)])}>Add {f.itemLabel}</Button></div>
            </div>
          );
        }
        if (f.kind === "select")
          return (
            <Field key={f.key} label={f.label}>
              <select className={control} value={value as string} onChange={(e) => set(e.target.value)}>
                {f.options.map((o) => <option key={o}>{o}</option>)}
              </select>
            </Field>
          );
        return (
          <Field key={f.key} label={f.label} hint={f.hint}>
            {f.kind === "textarea"
              ? <textarea className={`${control} min-h-20 py-2`} value={value as string} onChange={(e) => set(e.target.value)} />
              : <input className={control} type={f.kind === "datetime" ? "datetime-local" : "text"} value={value as string} onChange={(e) => set(e.target.value)} />}
          </Field>
        );
      })}
    </div>
  );
}

export function Builder({ id, initial, initialRevision, published, publicUrl, others, media }: {
  id: string; initial: Draft; initialRevision: number; published: boolean; publicUrl: string;
  others: { id: string; name: string }[]; media: Media;
}) {
  const [draft, setDraft] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<BlockType>("highlights");
  const [status, setStatus] = useState<{ kind: "idle" | "ok" | "error"; text: string }>({ kind: "idle", text: "" });
  const [previewKey, setPreviewKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const revision = useRef(initialRevision);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(initial);
  const saved = useRef(initial);

  // Saves run one at a time, so each one sends the revision returned by the previous one.
  function save(publish: boolean) {
    const run = async () => {
      const snapshot = latest.current;
      if (!publish && snapshot === saved.current) return;
      setStatus({ kind: "idle", text: publish ? "Publishing…" : "Saving draft…" });
      try {
        const result = await saveLanding(id, revision.current, snapshot, publish);
        if (!result.ok) return setStatus({ kind: "error", text: result.error });
        revision.current = result.revision;
        saved.current = snapshot;
        setPreviewKey((k) => k + 1);
        setStatus({ kind: "ok", text: publish ? (published ? "Published. The page is live." : "Published. It goes live once the product’s status is Published.") : "Draft saved." });
      } catch {
        setStatus({ kind: "error", text: "Could not save. Check your connection and try again." });
      }
    };
    return (queue.current = queue.current.then(run));
  }

  useEffect(() => {
    latest.current = draft;
    if (draft === saved.current) return;
    const timer = setTimeout(() => void save(false), 900);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save only reads refs and stable props
  }, [draft]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (latest.current !== saved.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const change = (blocks: Block[]) => setDraft((d) => ({ ...d, blocks }));
  const patch = (blockId: string, value: object) => change(draft.blocks.map((b) => (b.id === blockId ? ({ ...b, ...value } as Block) : b)));
  const move = (from: number, to: number) => {
    const next = [...draft.blocks];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
  };
  const onError = (text: string) => setStatus({ kind: "error", text });

  async function copyFrom(fromId: string) {
    if (!fromId || !window.confirm("Replace all blocks on this page with the blocks from that product? Nothing goes live until you press Publish.")) return;
    const result = await copyLandingBlocks(fromId);
    if (!result.ok) return onError(result.error);
    change(result.blocks);
    setOpen(null);
  }

  async function publish() {
    setPublishing(true);
    latest.current = draft;
    await save(true);
    setPublishing(false);
  }

  const btn = "px-3 text-sm";
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
      <div className="flex min-w-0 flex-col gap-4">
        <ul className="flex flex-col gap-2">
          {draft.blocks.map((block, i) => {
            const d = blockDefs[block.type];
            const orderCount = draft.blocks.filter((b) => b.type === "order").length;
            const protectedOrder = block.type === "order" && orderCount === 1;
            return (
              <li key={block.id} data-testid="block-row" data-type={block.type} className={`rounded-lg border border-gold/50 bg-cream/50 p-2 ${block.hidden ? "opacity-60" : ""}`}>
                <div className="flex items-center justify-between gap-2 px-2">
                  <span className="font-semibold">{d.label}{block.hidden && " (hidden)"}</span>
                  <Button type="button" variant="ghost" className={btn} aria-expanded={open === block.id} onClick={() => setOpen(open === block.id ? null : block.id)}>{open === block.id ? "Close" : "Edit"}</Button>
                </div>
                <div className="flex flex-wrap">
                  <Button type="button" variant="ghost" className={btn} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${d.label} up`}>↑</Button>
                  <Button type="button" variant="ghost" className={btn} disabled={i === draft.blocks.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${d.label} down`}>↓</Button>
                  {block.type !== "order" && <Button type="button" variant="ghost" className={btn} onClick={() => change(draft.blocks.toSpliced(i + 1, 0, { ...structuredClone(block), id: crypto.randomUUID() }))}>Duplicate</Button>}
                  {!(protectedOrder && !block.hidden) && <Button type="button" variant="ghost" className={btn} onClick={() => patch(block.id, { hidden: !block.hidden })}>{block.hidden ? "Show" : "Hide"}</Button>}
                  {!protectedOrder && <Button type="button" variant="ghost" className={btn} onClick={() => change(draft.blocks.filter((b) => b.id !== block.id))}>Delete</Button>}
                </div>
                {open === block.id && (
                  <div className="flex flex-col gap-4 border-t border-gold/40 p-2 pt-4">
                    <Field label="Style">
                      <select className={control} value={block.variant} onChange={(e) => patch(block.id, { variant: e.target.value })}>
                        {d.variants.map((v) => <option key={v}>{v}</option>)}
                      </select>
                    </Field>
                    <Fields defs={d.fields} values={block.props} media={media} onError={onError} onChange={(props) => patch(block.id, { props })} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <Card title="Add">
          <div className="flex flex-wrap gap-2">
            <select className={`${control} flex-1`} value={adding} aria-label="Block type" onChange={(e) => setAdding(e.target.value as BlockType)}>
              {blockTypes.filter((t) => t !== "order" || !draft.blocks.some((b) => b.type === "order")).map((t) => <option key={t} value={t}>{blockDefs[t].label}</option>)}
            </select>
            <Button type="button" variant="secondary" onClick={() => { const b = newBlock(adding); change([...draft.blocks, b]); setOpen(b.id); }}>Add block</Button>
          </div>
          {others.length > 0 && (
            <select className={control} value="" aria-label="Copy blocks from another product" onChange={(e) => void copyFrom(e.target.value)}>
              <option value="">Copy blocks from another product…</option>
              {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          )}
          <Check label="Show a sticky order button on phones" checked={draft.stickyBar} onChange={(stickyBar) => setDraft((d) => ({ ...d, stickyBar }))} />
        </Card>
        {status.text && (
          <p role={status.kind === "error" ? "alert" : "status"} className={`rounded-md p-3 text-sm ${status.kind === "error" ? "bg-rose text-maroon" : "bg-cream"}`}>{status.text}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={publishing} onClick={() => void save(false)}>Save draft</Button>
          <Button type="button" disabled={publishing} onClick={() => void publish()}>Publish</Button>
          {published && <a className="flex min-h-12 items-center px-3 font-semibold text-maroon underline" href={publicUrl} target="_blank" rel="noreferrer">View live page</a>}
        </div>
      </div>
      <div>
        <h2 className="mb-2 text-2xl text-maroon">Preview</h2>
        <iframe key={previewKey} data-testid="preview" src={`/preview/${id}`} title="Landing page preview"
          className="h-[700px] w-full max-w-[390px] rounded-xl border border-gold bg-ivory" />
      </div>
    </div>
  );
}
