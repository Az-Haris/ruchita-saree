import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Cloudinary is not reachable in CI and tests should not depend on it.
  await page.route("https://res.cloudinary.com/**", (r) =>
    r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="100"><rect width="80" height="100" fill="#8A2C3F"/></svg>' }));
});

async function fillCustomer(page: Page, phone: string) {
  await page.getByLabel("আপনার নাম").fill("করিম");
  await page.getByLabel("মোবাইল নম্বর").fill(phone);
  await page.getByLabel("পূর্ণ ঠিকানা").fill("বাসা ১২, রোড ৫, ধানমন্ডি, ঢাকা");
  await page.waitForTimeout(2700); // the form rejects submissions faster than a person could fill it
}
const card = (page: Page, name: string) => page.getByTestId("product-card").filter({ hasText: name });

test("store pages are static HTML with the full content", async ({ request }) => {
  for (const path of ["/", "/products"]) {
    const html = await (await request.get(path)).text();
    expect(html).toContain("Red Jamdani");
    expect(html).toContain("Gold Katan");
    expect(html).not.toContain("Hidden Draft");
    expect(html).not.toMatch(/animate-pulse|skeleton/i);
  }
  const home = await (await request.get("/")).text();
  expect(home).toContain("Woven with care");
  expect(home).toContain("Our story");
});

test("store flow: browse, popup, mixed cart pays the highest delivery once", async ({ page }) => {
  await page.goto("/products");
  await expect(page.getByTestId("product-card")).toHaveCount(3);

  // Category chips filter the list already on the page, with no new requests.
  const requests: string[] = [];
  page.on("request", (r) => { if ((r.resourceType() === "fetch" || r.resourceType() === "document") && !r.url().includes("_rsc=")) requests.push(r.url()); });
  // (_rsc requests are Next prefetching links, not filtering)
  await page.getByRole("button", { name: "Katan", exact: true }).click();
  await expect(page.getByTestId("product-card")).toHaveCount(1);
  await page.getByRole("button", { name: "সব", exact: true }).click();
  await expect(page.getByTestId("product-card")).toHaveCount(3);
  expect(requests).toEqual([]);

  await page.getByLabel("সাজান").selectOption("high");
  await expect(page.getByTestId("product-card").first()).toContainText("Gold Katan");

  // Popup: needs a variant, and the back button closes it without leaving the page.
  await card(page, "Red Jamdani").click();
  const dialog = page.getByRole("dialog", { name: "Red Jamdani" });
  await expect(dialog).toBeVisible();
  await dialog.getByTestId("add-to-cart").click();
  await expect(dialog.getByText("আগে একটি অপশন বেছে নিন")).toBeVisible();
  await expect(dialog.getByLabel("Green")).toBeDisabled();
  await page.goBack();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/products$/);

  await card(page, "Red Jamdani").click();
  await dialog.getByText("Maroon", { exact: true }).click();
  await dialog.getByTestId("add-to-cart").click();
  await expect(dialog.getByTestId("add-to-cart")).toContainText("কার্টে যোগ হয়েছে");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("cart-count")).toHaveText("1");

  await card(page, "Gold Katan").click();
  await page.getByRole("dialog", { name: "Gold Katan" }).getByTestId("add-to-cart").click();
  await page.keyboard.press("Escape");
  await card(page, "Free Cotton").click();
  await page.getByRole("dialog", { name: "Free Cotton" }).getByTestId("add-to-cart").click();
  await page.getByRole("dialog", { name: "Free Cotton" }).getByLabel("পরিমাণ বাড়ান").click();
  await page.getByRole("dialog", { name: "Free Cotton" }).getByTestId("add-to-cart").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("cart-count")).toHaveText("5");

  await page.getByRole("button", { name: /কার্ট/ }).click();
  await expect(page.getByTestId("cart-line")).toHaveCount(3);
  // 4500 + 6000 + 1500 x3 (added once, then twice more)
  await expect(page.getByTestId("drawer-subtotal")).toHaveText("৳15,000");
  await page.getByTestId("go-checkout").click();
  await expect(page).toHaveURL(/\/checkout$/);

  // Cart items: Red Jamdani (default 120/150), Gold Katan (custom 200/250), Free Cotton (free).
  // The highest charge applies once: 200 inside Dhaka, 250 outside. Not their sum.
  await expect(page.locator("[data-zone=inside_dhaka]")).toContainText("৳200");
  await expect(page.locator("[data-zone=outside_dhaka]")).toContainText("৳250");
  await fillCustomer(page, "০১৭১২৩৪৫৬৭১");
  await page.locator("[data-zone=inside_dhaka]").click();
  await expect(page.getByTestId("total")).toHaveText("৳15,200");
  await page.getByRole("button", { name: /অর্ডার কনফার্ম করুন/ }).click();

  await expect(page).toHaveURL(/\/order\//);
  await expect(page.getByText("৳15,200").first()).toBeVisible();
  await expect(page.getByText("Gold Katan")).toBeVisible();
  await expect(page.getByRole("link", { name: "শপে ফিরে যান" })).toBeVisible(); // store orders keep navigation
  await page.getByRole("link", { name: "শপে ফিরে যান" }).click();
  await expect(page.getByTestId("cart-count")).toHaveCount(0); // the cart was cleared
});

test("a free-delivery-only cart shows ফ্রি ডেলিভারি", async ({ page }) => {
  await page.goto("/products");
  await card(page, "Free Cotton").click();
  await page.getByRole("dialog", { name: "Free Cotton" }).getByTestId("add-to-cart").click();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !history.state?.popup); // let the popup's history.back() finish before a hard navigation
  await page.goto("/checkout");
  await expect(page.locator("[data-zone=inside_dhaka]")).toContainText("ফ্রি ডেলিভারি");
  await expect(page.locator("[data-zone=outside_dhaka]")).toContainText("ফ্রি ডেলিভারি");
});

test("a stale price in the cart is corrected by the server, not charged", async ({ page }) => {
  await page.goto("/products");
  // Plant a cart line with a wrong price, as an old browser session could have.
  await page.evaluate(() => {
    localStorage.setItem("saree-cart-v1", JSON.stringify([{
      productId: "000000000000000000000000", variantId: null, qty: 1,
      snap: { name: "Ghost", slug: "ghost", variantLabel: "", unitPrice: 10, delivery: { mode: "default", insideDhaka: null, outsideDhaka: null }, image: null },
    }]));
  });
  await page.goto("/checkout");
  await fillCustomer(page, "01712345672");
  await page.locator("[data-zone=inside_dhaka]").click();
  await page.getByRole("button", { name: /অর্ডার কনফার্ম করুন/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "পাওয়া যাচ্ছে না" })).toBeVisible();
  await expect(page.getByTestId("checkout-line").getByRole("alert")).toBeVisible(); // the bad line is flagged
  await page.getByTestId("checkout-line").getByRole("button", { name: "সরান" }).click();
  await expect(page.getByText("চেকআউট করতে আগে কার্টে")).toBeVisible();
});

test("landing flow: one product, no navigation, straight to checkout", async ({ page }) => {
  await page.goto("/products/red-jamdani");
  await expect(page.locator("header, nav")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Red Jamdani");
  await page.getByLabel("Maroon").check({ force: true });
  await fillCustomer(page, "01712345673");
  await page.locator("[data-zone=outside_dhaka]").click();
  await expect(page.getByTestId("total")).toHaveText("৳4,650");
  await page.getByRole("button", { name: /অর্ডার কনফার্ম করুন/ }).click();
  await expect(page).toHaveURL(/\/order\//);
  await expect(page.getByText("৳4,650").first()).toBeVisible();
  await expect(page.locator("header, nav")).toHaveCount(0); // landing orders get no navigation
  await expect(page.getByRole("link", { name: "শপে ফিরে যান" })).toHaveCount(0);
});
