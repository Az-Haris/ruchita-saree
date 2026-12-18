"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { resendNotification, saveOrderNote, updateOrderStatus } from "@/lib/admin/order-actions";
import type { OrderStatus } from "@/lib/models/order";
import type { Channel } from "@/lib/notify";
import { control } from "./fields";

type Msg = { kind: "ok" | "error"; text: string } | null;
const Note = ({ msg }: { msg: Msg }) =>
  msg && <p role={msg.kind === "error" ? "alert" : "status"} className={`rounded-md p-3 text-sm ${msg.kind === "error" ? "bg-rose text-maroon" : "bg-cream"}`}>{msg.text}</p>;

export function StatusPanel({ id, status, next, hasStock }: { id: string; status: OrderStatus; next: OrderStatus[]; hasStock: boolean }) {
  const router = useRouter();
  const [to, setTo] = useState<OrderStatus | "">("");
  const [resellable, setResellable] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, start] = useTransition();
  if (next.length === 0) return <p className="text-sm">This order is {status}. It is final and cannot be changed.</p>;
  function apply() {
    if (!to) return;
    setMsg(null);
    start(async () => {
      try {
        const r = await updateOrderStatus(id, status, to, to === "returned" ? resellable : null);
        if (r.ok) { setTo(""); setResellable(null); return router.refresh(); }
        setMsg({ kind: "error", text: r.expired ? "Your session has ended. Sign in again in another tab." : r.error });
      } catch { setMsg({ kind: "error", text: "Could not save. Check your connection and try again." }); }
    });
  }
  const radio = "flex min-h-12 items-center gap-3";
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Change status
        <select className={`${control} capitalize`} value={to} onChange={(e) => { setTo(e.target.value as OrderStatus); setResellable(null); setMsg(null); }}>
          <option value="">Choose…</option>
          {next.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      {to === "cancelled" && hasStock && <p className="text-sm">Stock taken by this order will go back automatically.</p>}
      {to === "returned" && (
        <fieldset className="rounded-md border border-gold/50 p-3">
          <legend className="px-1 text-sm font-semibold">Can the returned items be sold again?</legend>
          <label className={radio}><input type="radio" name="resellable" className="size-5 accent-maroon" checked={resellable === true} onChange={() => setResellable(true)} />Yes, put them back in stock</label>
          <label className={radio}><input type="radio" name="resellable" className="size-5 accent-maroon" checked={resellable === false} onChange={() => setResellable(false)} />No (damaged or unusable), do not restock</label>
        </fieldset>
      )}
      <Note msg={msg} />
      <div><Button type="button" disabled={busy || !to || (to === "returned" && resellable === null)} onClick={apply}>{busy ? "Saving…" : "Update status"}</Button></div>
    </div>
  );
}

export function NotePanel({ id, initial }: { id: string; initial: string }) {
  const [note, setNote] = useState(initial);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, start] = useTransition();
  function save() {
    setMsg(null);
    start(async () => {
      try {
        const r = await saveOrderNote(id, note);
        setMsg(r.ok ? { kind: "ok", text: "Saved." } : { kind: "error", text: r.error });
      } catch { setMsg({ kind: "error", text: "Could not save. Check your connection and try again." }); }
    });
  }
  return (
    <div className="flex flex-col gap-3">
      <textarea className={`${control} min-h-24 py-2`} aria-label="Internal note" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="Only you can see this" />
      <Note msg={msg} />
      <div><Button type="button" variant="secondary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save note"}</Button></div>
    </div>
  );
}

export type ChannelInfo = { channel: Channel; label: string; status: string; at: string | null; error: string };
export function NotificationPanel({ id, channels }: { id: string; channels: ChannelInfo[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, start] = useTransition();
  const words: Record<string, string> = { sent: "Sent", failed: "Failed", skipped: "Not sent (channel is off)", sending: "Sending…", "": "Waiting" };
  function resend(channel: Channel) {
    setMsg(null);
    start(async () => {
      try {
        const r = await resendNotification(id, channel);
        if (!r.ok) setMsg({ kind: "error", text: r.error });
        router.refresh();
      } catch { setMsg({ kind: "error", text: "Could not resend. Check your connection and try again." }); }
    });
  }
  return (
    <div className="flex flex-col gap-3">
      {channels.map((c) => (
        <div key={c.channel} data-testid={`notify-${c.channel}`} className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold">{c.label}: <span data-testid={`notify-${c.channel}-status`} className={c.status === "failed" ? "text-maroon" : ""}>{words[c.status] ?? c.status}</span></p>
            {c.at && <p className="text-xs">{c.at}</p>}
            {c.error && <p className="break-words text-sm text-maroon">{c.error}</p>}
          </div>
          <Button type="button" variant="secondary" className="px-4 text-sm" disabled={busy} onClick={() => resend(c.channel)}>Resend</Button>
        </div>
      ))}
      <Note msg={msg} />
    </div>
  );
}

export function CopyAddress({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" variant="secondary" className="px-4 text-sm print:hidden" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1800); } catch { /* clipboard blocked */ }
    }}>{done ? "Copied ✓" : "Copy address"}</Button>
  );
}

export function PrintButton() {
  return <Button type="button" variant="secondary" className="px-4 text-sm print:hidden" onClick={() => window.print()}>Print</Button>;
}
