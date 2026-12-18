import { NextResponse } from "next/server";

/**
 * Receives Content-Security-Policy violation reports (the policy is report-only for now).
 * Logs the directive and the blocked ORIGIN only: report URLs can carry query strings, and
 * those can hold phone numbers or tracking IDs.
 */
export async function POST(request: Request) {
  const raw = await request.text().catch(() => "");
  if (raw.length > 0 && raw.length <= 8_000) {
    try {
      const json = JSON.parse(raw) as unknown;
      const first = Array.isArray(json) ? json[0]?.body : (json as { "csp-report"?: unknown })["csp-report"];
      const r = (first ?? {}) as Record<string, unknown>;
      const directive = String(r["effective-directive"] ?? r["effectiveDirective"] ?? r["violated-directive"] ?? "").slice(0, 60);
      const blocked = String(r["blocked-uri"] ?? r["blockedURL"] ?? "").replace(/[?#].*$/, "").slice(0, 120);
      const origin = /^https?:\/\//.test(blocked) ? new URL(blocked).origin : blocked;
      if (directive) console.warn(`csp violation: ${directive} blocked ${origin || "(inline)"}`);
    } catch {
      // Not JSON. Ignore.
    }
  }
  return new NextResponse(null, { status: 204 });
}
