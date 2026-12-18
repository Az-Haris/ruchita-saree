import http from "node:http";
import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import mongoose from "mongoose";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_PORT, E2E_URI, MOCK_HTTP_PORT } from "./env";

const ADMIN = `http://admin.localhost:${E2E_PORT}`;
const PUBLIC = `http://localhost:${E2E_PORT}`;
const PIXEL_ID = "123456789012345";
const CAPI_TOKEN = "EAAB-e2e-secret-capi-token";
test.describe.configure({ mode: "serial" });

type Hit = { path: string; body: { data?: Record<string, unknown>[]; access_token?: string; test_event_code?: string } };
const hits: Hit[] = [];
let metaMode: "ok" | "fail" = "ok";
let server: http.Server;
let productId = "";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

test.beforeAll(async () => {
  server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      hits.push({ path: req.url ?? "", body: raw ? JSON.parse(raw) : {} });
      res.setHeader("content-type", "application/json");
      if (metaMode === "fail") { res.statusCode = 400; return res.end(JSON.stringify({ error: { message: "Invalid OAuth access token." } })); }
      res.end(JSON.stringify({ events_received: 1 }));
    });
  }).listen(MOCK_HTTP_PORT, "127.0.0.1");
  await mongoose.connect(E2E_URI);
  productId = String((await mongoose.connection.db!.collection("products").findOne({ slug: "red-jamdani" }))!._id);
});
test.afterAll(async () => {
  const db = mongoose.connection.db!;
  await db.collection("orders").deleteMany({});
  await db.collection("settings").updateOne({ _id: "settings" as never }, { $unset: { pixel: "" } });
  await db.collection("products").updateOne({ slug: "red-jamdani" }, { $set: { "variants.0.stock": 10, "variants.1.stock": 4 } });
  await mongoose.disconnect();
  server.close();
});

/** Collects Content-Security-Policy violations the browser reports in the console. */
function watchCsp(page: Page) {
  const found: string[] = [];
  page.on("console", (m) => { if (/content security policy/i.test(m.text())) found.push(m.text().slice(0, 200)); });
  return found;
}
/** Meta's script is blocked in tests. The page's own stub queues every call, which is what we read. */
async function fbqCalls(page: Page): Promise<unknown[][]> {
  return page.evaluate(() => {
    const q = (window.fbq as unknown as { queue?: ArrayLike<unknown>[] } | undefined)?.queue ?? [];
    return Array.from(q).map((a) => Array.from(a));
  });
}
const names = (calls: unknown[][]) => calls.filter((c) => c[0] === "track").map((c) => c[1] as string);
const byName = (calls: unknown[][], n: string) => calls.filter((c) => c[0] === "track" && c[1] === n);

test.beforeEach(async ({ page }) => {
  await page.route("https://res.cloudinary.com/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="100"><rect width="80" height="100" fill="#8A2C3F"/></svg>' }));
  await page.route("https://connect.facebook.net/**", (r) => r.fulfill({ contentType: "application/javascript", body: "/* blocked in tests */" }));
});

async function login(page: Page) {
  await page.goto(`${ADMIN}/login`);
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

test("with no pixel set, nothing loads and no event is sent", async ({ page, request }) => {
  const html = await (await request.get("/products/red-jamdani")).text();
  expect(html).not.toContain("fbevents");
  expect(html).not.toContain("fbq(");
  await page.goto("/products/red-jamdani");
  expect(await page.evaluate(() => typeof window.fbq)).toBe("undefined");
});

test("saving the pixel in settings puts it on the static pages, and never leaks the token", async ({ page, request }) => {
  await login(page);
  await page.goto(`${ADMIN}/settings/pixel`);
  await page.getByLabel("Track visitors and orders with the Facebook Pixel").check();
  await page.getByLabel("Pixel ID").fill("abc");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The Pixel ID is a number")).toBeVisible();
  await page.getByLabel("Pixel ID").fill(PIXEL_ID);
  await page.getByLabel("Conversions API access token").fill(CAPI_TOKEN);
  await page.getByLabel("Test event code").fill("TEST123");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await expect(page.getByTestId("secret-saved")).toBeVisible();

  await page.getByRole("button", { name: "Send test event" }).click();
  await expect(page.getByText("Test event sent")).toBeVisible();
  const test = hits.at(-1)!;
  expect(test.path).toBe(`/v26.0/${PIXEL_ID}/events`);
  expect(test.body.access_token).toBe(CAPI_TOKEN);
  expect(test.body.test_event_code).toBe("TEST123");

  // Settings changes refresh the cached public pages.
  for (const path of ["/", "/products", "/products/red-jamdani"]) {
    const html = await (await request.get(path)).text();
    expect(html).toContain("fbevents.js");
    expect(html).toContain(PIXEL_ID);
    expect(html).not.toContain(CAPI_TOKEN);
  }
  const stored = JSON.stringify(await mongoose.connection.db!.collection("settings").findOne({ _id: "settings" as never }));
  expect(stored).not.toContain(CAPI_TOKEN);
  expect(stored).toContain("v1:");
  await page.reload();
  expect(await page.content()).not.toContain(CAPI_TOKEN);
});

test("landing page: PageView, ViewContent, then InitiateCheckout once; Purchase once with the publicId", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/products/red-jamdani");
  await expect.poll(async () => names(await fbqCalls(page))).toEqual(["PageView", "ViewContent"]); // ViewContent fires on hydration
  let calls = await fbqCalls(page);
  expect(calls.find((c) => c[0] === "init")?.[1]).toBe(PIXEL_ID);
  expect(byName(calls, "ViewContent")[0][2]).toMatchObject({ content_ids: [productId], value: 4500, currency: "BDT", num_items: 1, content_type: "product" });

  await page.getByLabel("Maroon").check({ force: true });
  await page.getByLabel("আপনার নাম").fill("করিম উদ্দিন");
  await page.getByLabel("মোবাইল নম্বর").fill("01712345601");
  await page.getByLabel("পূর্ণ ঠিকানা").fill("বাসা ১২, রোড ৫, ধানমন্ডি, ঢাকা");
  calls = await fbqCalls(page);
  expect(byName(calls, "InitiateCheckout")).toHaveLength(1); // many focus events, one report
  expect(byName(calls, "InitiateCheckout")[0][2]).toMatchObject({ content_ids: [productId], currency: "BDT" });

  await page.waitForTimeout(2700);
  await page.locator("[data-zone=inside_dhaka]").click();
  await page.getByRole("button", { name: /অর্ডার কনফার্ম করুন/ }).click();
  await expect(page).toHaveURL(/\/order\//);
  const publicId = page.url().split("/order/")[1];
  await expect(page.getByTestId("order-no")).toBeVisible();

  await expect.poll(async () => byName(await fbqCalls(page), "Purchase").length).toBe(1);
  const purchase = byName(await fbqCalls(page), "Purchase");
  expect(purchase[0][2]).toMatchObject({ value: 4620, currency: "BDT", content_ids: [productId], num_items: 1, contents: [{ id: productId, quantity: 1, item_price: 4500 }] });
  expect(purchase[0][3]).toEqual({ eventID: publicId });

  // A reload of the thank-you page must not count the sale again.
  await page.reload();
  await expect(page.getByTestId("order-no")).toBeVisible();
  await page.waitForTimeout(800); // hydration has run by now
  expect(names(await fbqCalls(page))).toEqual(["PageView"]);

  // The server sends the same Purchase with the same event_id and hashed identifiers.
  const order = (await mongoose.connection.db!.collection("orders").findOne({ publicId }))!;
  await expect.poll(async () => (await mongoose.connection.db!.collection("orders").findOne({ publicId }))!.notifications.capi.status).toBe("sent");
  const hit = hits.filter((h) => h.path === `/v26.0/${PIXEL_ID}/events` && h.body.data?.[0]?.event_name === "Purchase").at(-1)!;
  const e = hit.body.data![0] as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(e.event_id).toBe(publicId);
  expect(e.action_source).toBe("website");
  expect(e.custom_data).toMatchObject({ value: 4620, currency: "BDT", num_items: 1, content_ids: [productId] });
  expect(e.user_data.ph).toEqual([sha("8801712345601")]);
  expect(e.user_data.fn).toEqual([sha("করিম")]);
  expect(e.user_data.client_user_agent).toBeTruthy();
  expect(e.event_source_url).toContain("/products/red-jamdani");
  expect(hit.body.access_token).toBe(CAPI_TOKEN);
  expect(hit.body.test_event_code).toBe("TEST123");
  expect(JSON.stringify(e)).not.toContain("01712345601");
  expect(order.tracking.eventSourceUrl).toContain("/products/red-jamdani");
  expect(csp).toEqual([]);
});

test("store: popup ViewContent, AddToCart, one InitiateCheckout, PageView on client navigation", async ({ page }) => {
  const csp = watchCsp(page);
  await page.goto("/products");
  expect(names(await fbqCalls(page))).toEqual(["PageView"]);
  await page.getByTestId("product-card").filter({ hasText: "Gold Katan" }).click();
  await expect(page.getByTestId("add-to-cart")).toBeVisible();
  const gold = String((await mongoose.connection.db!.collection("products").findOne({ slug: "gold-katan" }))!._id);
  let calls = await fbqCalls(page);
  expect(byName(calls, "ViewContent").at(-1)![2]).toMatchObject({ content_ids: [gold], value: 6000 });
  await page.getByTestId("add-to-cart").click();
  calls = await fbqCalls(page);
  expect(byName(calls, "AddToCart")[0][2]).toMatchObject({ content_ids: [gold], value: 6000, currency: "BDT", num_items: 1 });

  await page.goto("/checkout");
  await expect(page.getByTestId("checkout-line")).toHaveCount(1);
  calls = await fbqCalls(page);
  expect(byName(calls, "InitiateCheckout")).toHaveLength(1);
  await page.getByLabel("আপনার নাম").focus();
  expect(byName(await fbqCalls(page), "InitiateCheckout")).toHaveLength(1);

  // Moving between store pages without a reload still reports a PageView.
  await page.getByRole("link", { name: "হোম" }).first().click();
  await expect(page).toHaveURL(`${PUBLIC}/`);
  expect(names(await fbqCalls(page)).filter((n) => n === "PageView").length).toBeGreaterThanOrEqual(2);
  expect(csp).toEqual([]);
});

test("a failing Conversions API never blocks the order, and Resend fixes it", async ({ page, request }) => {
  metaMode = "fail";
  const res = await request.post("/api/orders", { data: {
    name: "করিম", phone: "01712345602", address: "বাসা ১২, রোড ৫, ধানমন্ডি, ঢাকা", zone: "inside_dhaka", note: "",
    items: [{ productId, variantId: "v-maroon", qty: 1 }], source: "store", idempotencyKey: crypto.randomUUID(), expectedTotal: 4620,
    website: "", elapsedMs: 5000, tracking: { fbp: "", fbc: "", eventSourceUrl: "", utm: { source: "", medium: "", campaign: "", content: "", term: "" } },
  } });
  expect(res.status()).toBe(200);
  const { publicId } = await res.json();
  const get = async () => (await mongoose.connection.db!.collection("orders").findOne({ publicId }))!;
  await expect.poll(async () => (await get()).notifications.capi.status).toBe("failed");
  expect((await get()).notifications.capi.error).toContain("Invalid OAuth access token");
  expect((await get()).notifications.capi.error).not.toContain(CAPI_TOKEN);
  expect((await get()).status).toBe("new");

  await login(page);
  await page.goto(`${ADMIN}/orders`);
  await expect(page.getByTestId("badge-capi")).toHaveCount(1);
  metaMode = "ok";
  await page.goto(`${ADMIN}/orders/${String((await get())._id)}`);
  await page.getByTestId("notify-capi").getByRole("button", { name: "Resend" }).click();
  await expect(page.getByTestId("notify-capi-status")).toHaveText("Sent");
});

test("turning the pixel off removes it from the pages and skips the server event", async ({ page, request }) => {
  await login(page);
  await page.goto(`${ADMIN}/settings/pixel`);
  await page.getByLabel("Track visitors and orders with the Facebook Pixel").uncheck();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  const html = await (await request.get("/products/red-jamdani")).text();
  expect(html).not.toContain("fbevents");
  const before = hits.length;
  const res = await request.post("/api/orders", { data: {
    name: "করিম", phone: "01712345603", address: "বাসা ১২, রোড ৫, ধানমন্ডি, ঢাকা", zone: "inside_dhaka", note: "",
    items: [{ productId, variantId: "v-maroon", qty: 1 }], source: "store", idempotencyKey: crypto.randomUUID(), expectedTotal: 4620,
    website: "", elapsedMs: 5000, tracking: { fbp: "", fbc: "", eventSourceUrl: "", utm: { source: "", medium: "", campaign: "", content: "", term: "" } },
  } });
  const { publicId } = await res.json();
  await expect.poll(async () => (await mongoose.connection.db!.collection("orders").findOne({ publicId }))!.notifications.capi.status).toBe("skipped");
  expect(hits.slice(before).filter((h) => h.path.includes("/events"))).toHaveLength(0);
});

test("SEO: canonical, share preview, structured data, sitemap, robots, one h1", async ({ page, request }) => {
  await page.goto("/products/red-jamdani?utm_source=facebook&fbclid=abc");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${PUBLIC}/products/red-jamdani`);
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toContain("c_fill,g_auto,w_1200,h_630");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "Red Jamdani");
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  const product = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!);
  expect(product).toMatchObject({ "@type": "Product", name: "Red Jamdani", offers: { priceCurrency: "BDT", price: 4500, availability: "https://schema.org/InStock" } });
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  for (const path of ["/", "/products"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  }
  await page.goto("/");
  const types = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((t) => [JSON.parse(t)].flat().map((o: { "@type": string }) => o["@type"]));
  expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite"]));

  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const s of [`${PUBLIC}/products/red-jamdani`, `${PUBLIC}/products/gold-katan`, `${PUBLIC}/products`]) expect(sitemap).toContain(s);
  expect(sitemap).not.toContain("hidden-draft");
  expect(sitemap).not.toContain("/checkout");
  const robots = await (await request.get("/robots.txt")).text();
  for (const s of ["Disallow: /checkout", "Disallow: /order/", "Disallow: /admin-app", `Sitemap: ${PUBLIC}/sitemap.xml`]) expect(robots).toContain(s);
  expect(await (await request.get("/order/AAAAAAAAAAAAAAAAAAAAAA")).text()).toContain("noindex");
});

test("security headers: framing rules, nosniff, report-only policy; the preview iframe still works", async ({ page, request }) => {
  const pub = (await request.get("/")).headers();
  expect(pub["content-security-policy"]).toBe("frame-ancestors 'none'");
  expect(pub["content-security-policy-report-only"]).toContain("default-src 'self'");
  expect(pub["x-content-type-options"]).toBe("nosniff");
  expect(pub["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect((await request.get("/admin-app")).headers()["content-security-policy"]).toBe("frame-ancestors 'none'"); // the 404 has them too

  // Node cannot resolve *.localhost, so address the admin host by its Host header.
  const admin = (await request.get(`${PUBLIC}/login`, { headers: { Host: `admin.localhost:${E2E_PORT}` } })).headers();
  expect(admin["content-security-policy"]).toBe("frame-ancestors 'self'");
  expect(admin["x-robots-tag"]).toContain("noindex");

  const csp = watchCsp(page);
  await login(page);
  const id = productId;
  await page.evaluate((src) => {
    const same = document.createElement("iframe"); same.id = "same"; same.src = `/preview/${src}`;
    const other = document.createElement("iframe"); other.id = "other"; other.src = `http://localhost:${location.port}/`;
    document.body.append(same, other);
  }, id);
  const same = page.frameLocator("#same");
  await expect(same.getByRole("heading", { level: 1 })).toHaveText("Red Jamdani"); // the builder preview is allowed
  await expect.poll(() => page.locator("#other").evaluate((f: HTMLIFrameElement) => { try { return f.contentDocument?.body?.children.length ?? -1; } catch { return -2; } })).not.toBeGreaterThan(0);
  expect(csp.some((m) => /frame-ancestors|refused to frame/i.test(m))).toBe(true); // the public site refuses to be framed
  // Nothing else in the admin is flagged. (The test's own deliberate foreign iframe is excluded.)
  expect(csp.filter((m) => !/frame-ancestors|refused to frame|Framing .http:\/\/localhost/i.test(m))).toEqual([]);
});

test("the CSP report endpoint accepts reports and rejects nothing", async ({ request }) => {
  const ok = await request.post("/api/csp-report", { data: JSON.stringify({ "csp-report": { "effective-directive": "script-src", "blocked-uri": "https://evil.example/x.js?phone=01712345678" } }), headers: { "content-type": "application/csp-report" } });
  expect(ok.status()).toBe(204);
  expect((await request.post("/api/csp-report", { data: "not json" })).status()).toBe(204);
});
