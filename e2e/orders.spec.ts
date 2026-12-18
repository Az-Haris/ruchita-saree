import { randomUUID } from "node:crypto";
import http from "node:http";
import { expect, test, type Page } from "@playwright/test";
import mongoose from "mongoose";
import { SMTPServer } from "smtp-server";
import { simpleParser } from "mailparser";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_PORT, E2E_URI, MOCK_HTTP_PORT, MOCK_SMTP_PORT } from "./env";

const ADMIN = `http://admin.localhost:${E2E_PORT}`;
const TOKEN = "123456:AAH-e2e-secret-bot-token";
const RESEND_KEY = "re_e2e_secret_key_value";
const SMTP_PASS = "smtp-e2e-secret-pass";
test.describe.configure({ mode: "serial" });

type Hit = { path: string; auth: string; body: Record<string, unknown> };
const hits: Hit[] = [];
const mails: { subject: string; text: string }[] = [];
let mockMode: "ok" | "fail" = "ok";
let httpServer: http.Server;
let smtpServer: SMTPServer;
let productId = "";

test.beforeAll(async () => {
  httpServer = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      hits.push({ path: req.url ?? "", auth: req.headers.authorization ?? "", body: raw ? JSON.parse(raw) : {} });
      res.setHeader("content-type", "application/json");
      if (mockMode === "fail") { res.statusCode = 500; return res.end(JSON.stringify({ description: "mock failure", message: "mock failure" })); }
      res.end(JSON.stringify({ ok: true }));
    });
  }).listen(MOCK_HTTP_PORT, "127.0.0.1");
  smtpServer = new SMTPServer({
    authOptional: true, disabledCommands: ["STARTTLS"],
    onAuth(auth, _s, cb) { cb(auth.password === SMTP_PASS ? null : new Error("bad login"), auth.password === SMTP_PASS ? { user: 1 } : undefined); },
    onData(stream, _s, cb) {
      simpleParser(stream).then((m) => { mails.push({ subject: m.subject ?? "", text: m.text ?? "" }); cb(); }, cb);
    },
  });
  await new Promise<void>((r) => smtpServer.listen(MOCK_SMTP_PORT, "127.0.0.1", r));
  await mongoose.connect(E2E_URI);
  productId = String((await mongoose.connection.db!.collection("products").findOne({ slug: "red-jamdani" }))!._id);
});

test.afterAll(async () => {
  // Leave the shared database as the seed had it, for the other specs.
  const db = mongoose.connection.db!;
  await db.collection("orders").deleteMany({});
  await db.collection("settings").updateOne({ _id: "settings" as never }, { $unset: { notifications: "" } });
  await db.collection("products").updateOne({ slug: "red-jamdani" }, { $set: { "variants.0.stock": 10, "variants.1.stock": 4, "variants.2.stock": 0 } });
  await mongoose.disconnect();
  httpServer.close(); smtpServer.close();
});

async function login(page: Page) {
  await page.goto(`${ADMIN}/login`);
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

let phoneSeq = 0;
async function placeOrder(page: Page, o: { qty?: number; variantId?: string } = {}) {
  const phone = `0171000${String(1000 + ++phoneSeq)}`;
  const res = await page.request.post(`http://localhost:${E2E_PORT}/api/orders`, {
    data: {
      name: "করিম", phone, address: "বাসা ১২, রোড ৫, ধানমন্ডি, ঢাকা", zone: "inside_dhaka", note: "",
      items: [{ productId, variantId: o.variantId ?? "v-maroon", qty: o.qty ?? 1 }],
      source: "store", idempotencyKey: randomUUID(), expectedTotal: 4500 * (o.qty ?? 1) + 120, website: "", elapsedMs: 5000,
      tracking: { fbp: "", fbc: "", eventSourceUrl: "", utm: { source: "", medium: "", campaign: "", content: "", term: "" } },
    },
  });
  expect(res.status()).toBe(200);
  const { publicId } = await res.json();
  const order = (await mongoose.connection.db!.collection("orders").findOne({ publicId }))!;
  return { id: String(order._id), phone, orderNo: order.orderNo as number };
}
const getOrder = async (id: string) => (await mongoose.connection.db!.collection("orders").findOne({ _id: new mongoose.Types.ObjectId(id) }))!;
const maroonStock = async () => (await mongoose.connection.db!.collection("products").findOne({ slug: "red-jamdani" }))!.variants[0].stock as number;
const channelStatus = (id: string, ch: "telegram" | "email") => async () => (await getOrder(id)).notifications[ch].status as string;
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });

test("notification settings: save, test, and no plaintext secret anywhere", async ({ page }) => {
  await login(page);
  await page.goto(`${ADMIN}/settings/notifications`);

  await page.getByLabel("Send new orders to Telegram").check();
  await field(page, "Bot token").fill(TOKEN);
  await field(page, "Chat ID").fill("-100123");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByTestId("secret-saved")).toBeVisible();
  await page.getByRole("button", { name: "Send test" }).first().click();
  await expect(page.getByText("Test sent")).toBeVisible();
  expect(hits.at(-1)!.path).toBe(`/bot${TOKEN}/sendMessage`);
  expect(hits.at(-1)!.body.chat_id).toBe("-100123");

  // Email over SMTP, with a wrong password first.
  await page.getByLabel("Email new orders").check();
  await page.getByLabel("Send with").selectOption("smtp");
  await field(page, "From address").fill("Shop <orders@example.com>");
  await page.getByLabel("Recipients (one per line)").fill("owner@example.com");
  await field(page, "SMTP host").fill("127.0.0.1");
  await field(page, "Port").fill(String(MOCK_SMTP_PORT));
  await field(page, "Username").fill("mailer");
  await field(page, "Password").fill("wrong-password");
  await page.getByRole("button", { name: "Save" }).nth(1).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByRole("button", { name: "Send test" }).nth(1).click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(mails).toHaveLength(0);

  await page.getByRole("button", { name: "Replace" }).nth(1).click();
  await field(page, "Password").fill(SMTP_PASS);
  await page.getByRole("button", { name: "Save" }).nth(1).click();
  await page.getByRole("button", { name: "Send test" }).nth(1).click();
  await expect(page.getByText("Test sent").last()).toBeVisible();
  await expect.poll(() => mails.length).toBe(1);
  expect(mails[0].subject).toContain("Test");

  // Resend over HTTP uses the bearer key.
  await page.getByLabel("Send with").selectOption("resend");
  await field(page, "Resend API key").fill(RESEND_KEY);
  await page.getByRole("button", { name: "Save" }).nth(1).click();
  await expect(page.getByText("Saved.").last()).toBeVisible();
  await page.getByRole("button", { name: "Send test" }).nth(1).click();
  await expect.poll(() => hits.some((h) => h.path === "/emails")).toBe(true);
  expect(hits.find((h) => h.path === "/emails")!.auth).toBe(`Bearer ${RESEND_KEY}`);
  await page.getByLabel("Send with").selectOption("smtp"); // the rest of the run uses SMTP
  await page.getByRole("button", { name: "Save" }).nth(1).click();
  await expect(page.getByText("Saved.").last()).toBeVisible();

  // Secrets are encrypted at rest and never sent back to the browser.
  const stored = JSON.stringify(await mongoose.connection.db!.collection("settings").findOne({ _id: "settings" as never }));
  for (const s of [TOKEN, RESEND_KEY, SMTP_PASS]) expect(stored).not.toContain(s);
  expect(stored).toContain("v1:");
  await page.reload();
  const html = await page.content();
  for (const s of [TOKEN, RESEND_KEY, SMTP_PASS, "v1:"]) expect(html).not.toContain(s);
  await expect(page.getByTestId("secret-saved").first()).toBeVisible();
});

test("a new order reaches both channels; a failing channel never blocks the order", async ({ page }) => {
  const before = hits.length;
  const a = await placeOrder(page);
  await expect.poll(channelStatus(a.id, "telegram")).toBe("sent");
  await expect.poll(channelStatus(a.id, "email")).toBe("sent");
  const tgHit = hits.slice(before).find((h) => h.path.endsWith("/sendMessage"))!;
  expect(String(tgHit.body.text)).toContain(`#${a.orderNo}`);
  expect(mails.at(-1)!.subject).toContain(`#${a.orderNo}`);

  // Telegram is down: the order still exists, the failure is recorded and visible.
  mockMode = "fail";
  const b = await placeOrder(page);
  await expect.poll(channelStatus(b.id, "telegram")).toBe("failed");
  expect((await getOrder(b.id)).notifications.telegram.error).not.toContain(TOKEN);
  expect((await getOrder(b.id)).status).toBe("new");
  await expect.poll(channelStatus(b.id, "email")).toBe("sent");

  await login(page);
  await page.goto(`${ADMIN}/orders`);
  await expect(page.getByTestId("badge-telegram")).toHaveCount(1);
  await expect(page.getByTestId("badge-email")).toHaveCount(0);

  // Back up: Resend works from the order page, and the badge goes away.
  mockMode = "ok";
  await page.goto(`${ADMIN}/orders/${b.id}`);
  await expect(page.getByTestId("notify-telegram-status")).toHaveText("Failed");
  await page.getByTestId("notify-telegram").getByRole("button", { name: "Resend" }).click();
  await expect(page.getByTestId("notify-telegram-status")).toHaveText("Sent");
  await page.goto(`${ADMIN}/orders`);
  await expect(page.getByTestId("badge-telegram")).toHaveCount(0);
});

test("a disabled channel is skipped and sends nothing", async ({ page }) => {
  await mongoose.connection.db!.collection("settings").updateOne({ _id: "settings" as never }, { $set: { "notifications.telegram.enabled": false } });
  const before = hits.length;
  const o = await placeOrder(page);
  await expect.poll(channelStatus(o.id, "telegram")).toBe("skipped");
  await expect.poll(channelStatus(o.id, "email")).toBe("sent");
  expect(hits.slice(before).filter((h) => h.path.endsWith("/sendMessage"))).toHaveLength(0);
  await mongoose.connection.db!.collection("settings").updateOne({ _id: "settings" as never }, { $set: { "notifications.telegram.enabled": true } });
});

test("orders list: search, status tabs with counts, date filter", async ({ page }) => {
  const o = await placeOrder(page);
  await login(page);
  await page.goto(`${ADMIN}/orders`);
  const total = await page.getByTestId("order-row").count();
  expect(total).toBeGreaterThan(2);

  await page.getByLabel("Search orders").fill(o.phone);
  await page.getByLabel("Search orders").press("Enter");
  await expect(page.getByTestId("order-row")).toHaveCount(1);
  await page.getByLabel("Search orders").fill(String(o.orderNo));
  await page.getByLabel("Search orders").press("Enter");
  await expect(page.getByTestId("order-row")).toHaveCount(1);
  await page.getByLabel("Search orders").fill("করিম");
  await page.getByLabel("Search orders").press("Enter");
  await expect(page.getByTestId("order-row")).toHaveCount(total);

  await page.goto(`${ADMIN}/orders?status=confirmed`);
  await expect(page.getByTestId("order-row")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Status" })).toContainText(String(total));

  const future = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  await page.goto(`${ADMIN}/orders?from=${future}`);
  await expect(page.getByTestId("order-row")).toHaveCount(0);
  const today = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10); // Dhaka date
  await page.goto(`${ADMIN}/orders?from=${today}&to=${today}`);
  await expect(page.getByTestId("order-row")).toHaveCount(total);
});

test("cancel restores stock once, even from a stale second tab", async ({ page, context }) => {
  const start = await maroonStock();
  const o = await placeOrder(page, { qty: 2 });
  expect(await maroonStock()).toBe(start - 2);
  await login(page);
  await page.goto(`${ADMIN}/orders/${o.id}`);
  const second = await context.newPage();
  await second.goto(`${ADMIN}/orders/${o.id}`); // loaded while the order is still "new"

  await page.getByLabel("Change status").selectOption("cancelled");
  await expect(page.getByText("go back automatically")).toBeVisible();
  await page.getByRole("button", { name: "Update status" }).click();
  await expect(page.getByTestId("order-status")).toHaveText("cancelled");
  expect(await maroonStock()).toBe(start);
  await expect(page.getByText("final and cannot be changed")).toBeVisible();

  await second.getByLabel("Change status").selectOption("cancelled");
  await second.getByRole("button", { name: "Update status" }).click();
  await expect(second.locator("p[role=alert]")).toBeVisible(); // not Next's own route announcer
  expect(await maroonStock()).toBe(start); // not restored twice
});

test("return asks if the items are resellable; no restocks nothing, yes restocks once", async ({ page }) => {
  const start = await maroonStock();
  await login(page);
  for (const resellable of [false, true]) {
    const o = await placeOrder(page);
    await page.goto(`${ADMIN}/orders/${o.id}`);
    for (const to of ["confirmed", "shipped", "delivered"]) {
      await page.getByLabel("Change status").selectOption(to);
      await page.getByRole("button", { name: "Update status" }).click();
      await expect(page.getByTestId("order-status")).toHaveText(to);
    }
    await page.getByLabel("Change status").selectOption("returned");
    await expect(page.getByRole("button", { name: "Update status" })).toBeDisabled();
    await page.getByLabel(resellable ? "Yes, put them back in stock" : /^No \(damaged/).check();
    await page.getByRole("button", { name: "Update status" }).click();
    await expect(page.getByTestId("order-status")).toHaveText("returned");
    expect(await maroonStock()).toBe(resellable ? start : start - 1);
    expect((await getOrder(o.id)).returnResellable).toBe(resellable);
    await expect(page.getByText("final and cannot be changed")).toBeVisible();
    if (!resellable) { // the next round starts one lower
      expect(await maroonStock()).toBe(start - 1);
      await mongoose.connection.db!.collection("products").updateOne({ slug: "red-jamdani" }, { $set: { "variants.0.stock": start } });
    }
  }
  expect(await maroonStock()).toBe(start);
});

test("notes save, address copies, print view hides the chrome", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: ADMIN });
  const o = await placeOrder(page);
  await login(page);
  await page.goto(`${ADMIN}/orders/${o.id}`);

  await page.getByLabel("Internal note").fill("Call before delivery");
  await page.getByRole("button", { name: "Save note" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  expect((await getOrder(o.id)).adminNote).toBe("Call before delivery");

  await page.getByRole("button", { name: "Copy address" }).click();
  await expect(page.getByRole("button", { name: "Copied ✓" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("ধানমন্ডি");

  await page.reload(); // the print copy of the note comes from the saved order
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Update status" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "Note" })).toBeVisible();
  await expect(page.locator("p", { hasText: "Call before delivery" })).toBeVisible();
  await page.emulateMedia({ media: "screen" });
});
