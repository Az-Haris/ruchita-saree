import "server-only";
import { redact } from "../notify/format";
import { buildPurchaseEvent, type PurchaseInput } from "./events";

/** Check https://developers.facebook.com/docs/graph-api/changelog/versions when upgrading. */
export const GRAPH_API_VERSION = "v26.0";
const TIMEOUT_MS = 8000;
// Testing hook only. Unset in production.
const BASE = () => process.env.NOTIFY_META_BASE_URL ?? "https://graph.facebook.com";

export type CapiConfig = { enabled: boolean; pixelId: string; token: string; testEventCode: string };
export type CapiResult = { ok: true } | { ok: false; error: string };

async function post(cfg: CapiConfig, events: object[], testCode: string): Promise<CapiResult> {
  try {
    // The token goes in the body, not the URL, so it cannot end up in a request log.
    const res = await fetch(`${BASE()}/${GRAPH_API_VERSION}/${cfg.pixelId}/events`, {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({ data: events, access_token: cfg.token, ...(testCode && { test_event_code: testCode }) }),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    return { ok: false, error: redact(`Meta: ${body?.error?.message ?? `HTTP ${res.status}`}`, [cfg.token]) };
  } catch (e) {
    return { ok: false, error: redact(e instanceof Error ? e.message : String(e), [cfg.token]) };
  }
}

export const sendCapiPurchase = (cfg: CapiConfig, order: PurchaseInput, siteUrl: string) =>
  post(cfg, [buildPurchaseEvent(order, siteUrl)], cfg.testEventCode);

/** A harmless test event. Meta only shows it in Test Events, and only if a test code is set. */
export const sendCapiTest = (cfg: CapiConfig) =>
  post(cfg, [{
    event_name: "PageView", event_time: Math.floor(Date.now() / 1000), action_source: "website",
    event_source_url: process.env.NEXT_PUBLIC_SITE_URL ?? "", user_data: { client_user_agent: "admin-test", client_ip_address: "127.0.0.1" },
  }], cfg.testEventCode);
