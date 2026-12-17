"use client";

import { Button } from "@/components/ui/button";

export type Notice = { kind: "ok" | "error"; text: string } | null;

export function SaveBar({ notice, busy, disabled, label = "Save", onSave }: {
  notice: Notice; busy: boolean; disabled?: boolean; label?: string; onSave: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {notice && (
        <p role={notice.kind === "error" ? "alert" : "status"}
          className={`rounded-md p-3 text-sm ${notice.kind === "error" ? "bg-rose text-maroon" : "bg-cream"}`}>
          {notice.text}
        </p>
      )}
      <div>
        <Button type="button" disabled={busy || disabled} onClick={onSave}>{busy ? "Saving…" : label}</Button>
      </div>
    </div>
  );
}
