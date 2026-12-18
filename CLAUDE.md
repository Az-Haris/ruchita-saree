# Project rules

The full spec is in PROMPT.md. These sections apply in every session.

### 3. Stack

- Node 20.9 or newer, pnpm, latest stable Next.js 16.x (App Router), React 19, TypeScript strict, Tailwind CSS v4.
- MongoDB Atlas with Mongoose and one cached connection helper that is safe for serverless. Zod for all input validation, shared by forms, server actions and route handlers.
- Cloudinary for images with signed direct browser uploads. Vercel functions limit request bodies to about 4.5 MB, so never upload images through the server. Use a custom next/image loader that builds Cloudinary URLs (f\_auto, q\_auto, width) so Vercel image optimization is not used.
- Telegram Bot API and email (Resend over HTTPS, or SMTP with nodemailer) for notifications.
- Fonts through next/font (self-hosted): Cormorant Garamond, Tiro Bangla and Hind Siliguri, latin and bengali subsets, display swap, as few weights as possible.
- Tests: Vitest for logic, Playwright for one end-to-end run of each order flow.
- Keep dependencies few. No UI kit, no animation library, no state library. The cart is a small custom store using useSyncExternalStore.

### 4. Routing and hosts

One Next.js app serves two hosts.

Public host (ROOT\_DOMAIN), using route groups:

- (store) layout with header, footer and cart: /, /products, /checkout. The cart is a drawer, not a page.
- (landing) bare layout with no header, cart or popup code: /products/\[slug\].
- /order/\[publicId\] is the thank-you page. Landing orders use the bare layout, store orders use the store layout. Mark it noindex.
- /privacy, /terms and /delivery-returns are static pages with placeholder text I will replace.
- /products is a store page and /products/\[slug\] is a landing page. Confirm this works with route groups. If it does not, use /p/\[slug\] for landing pages and tell me.

Admin host (admin.ROOT\_DOMAIN):

- proxy.ts rewrites every request on this host to /admin-app/... . On the public host, /admin-app returns 404. In development, admin.localhost:3000 must work.
- Enforce admin auth in the admin layout, in every server action and in every route handler. Never rely on proxy.ts alone.

### 5. Rendering and speed rules (non-negotiable)

- Public pages are statically prerendered HTML with the full content in it. Use classic static rendering with on-demand revalidation. Do not enable cacheComponents. New Next.js 16.4 apps may have it on, so turn it off in next.config.ts. This keeps public pages free of Suspense fallbacks and skeletons.
- Never read cookies(), headers() or searchParams in public pages, because that makes them dynamic. Read UTM parameters, fbclid, fbp and fbc in client code only.
- generateStaticParams returns the published slugs. Keep dynamicParams true, so a product published after the build renders its full HTML on the first visit and is cached afterwards. No loading.tsx and no Suspense fallbacks in public routes. No skeletons anywhere on public pages.
- Admin saves call revalidatePath for the affected pages: the product landing page, /products, / and the sitemap. Settings changes (delivery charges, pixel, footer, brand) revalidate the whole public layout. Add a 24-hour revalidate as a safety net.
- When an order or status change alters stock, revalidate that product's landing page, /products and /.
- Images: the LCP image is preloaded with correct sizes. Every image has width and height or a fixed aspect ratio. Below-the-fold images are lazy. Each image has a dominant-colour background (store a small hex colour at upload time) instead of a skeleton.
- On landing pages only the form, gallery, countdown and pixel are client code. Everything else is Server Components. Report first-load JS per route from the build output and keep landing pages as small as practical (aim for roughly 150 KB gzipped or less).
- Load the Meta Pixel with next/script afterInteractive. Video embeds are click-to-load facades.
- Targets on mobile Lighthouse for home, /products and one landing page: Performance 90 or higher, CLS under 0.1, LCP under 2.5 s. Run Lighthouse, report the real numbers, and fix regressions.
- Set the Vercel function region to bom1 or sin1 and tell me to create the Atlas cluster in the matching region.

### 15. Security

- Admin cookie is host-only on the admin subdomain. All admin checks happen on the server.
- Zod on every input. No raw HTML from admin input anywhere. Block text is plain text with line breaks.
- Rate limits on login and order creation, plus the honeypot.
- Secrets live in environment variables or encrypted in the database. Never log secrets, and keep customer phone numbers out of logs.
- Security headers in next.config (nosniff, referrer policy, frame protection for admin as `frame-ancestors 'self'`, so the landing page builder's preview iframe still loads). Add a Content-Security-Policy that allows Meta, Cloudinary, YouTube and Facebook video. Start in report-only mode and test it before enforcing.

## Notes learned while building

- Admin server actions must not call `redirect()` with a relative path. Next resolves it against its own origin (the public host) and renders the store page under the admin URL. Return a result and navigate on the client with a full navigation. This includes `requireAdmin()` when an expired session hits an action.
- Local MongoDB must run as a replica set (`?replicaSet=rs0`), because order creation uses transactions.
- Product edits use optimistic locking on `revision`. Any write to a product outside the admin form (such as a stock decrement or restore) must also `$inc: { revision: 1 }`, or a stale admin form will overwrite it.
- Orders are created by `POST /api/orders` (a route handler, not a server action), so a landing page left open across a deploy can still order. Stock is decremented inside a MongoDB transaction; any stock restore must be guarded by `Order.stockRestored`.
- Public pages must never receive exact stock counts. Use `toLandingProduct()`, which exposes only `soldOut`.
- Store pages are static. The chosen category lives in the URL hash (`/products#slug`) and is read in client code, never via searchParams. The cart is client-only (`lib/cart.ts`, key `saree-cart-v1`); its prices are display snapshots and the server re-prices every order.
- The product popup pushes one history entry (spreading `history.state` so Next keeps its own keys) and calls `history.back()` on close. Hard navigations right after closing it must wait for `!history.state?.popup`.
- `pnpm test:e2e` seeds and builds against a separate database (`saree-store-e2e`), so it overwrites `.next`. Run `pnpm build` again before `pnpm start` against your normal database.
- Notification secrets (Telegram bot token, Resend key, SMTP password) are encrypted with `lib/crypto.ts` (AES-256-GCM, `SETTINGS_ENCRYPTION_KEY`) and are never returned by `getSettings()` or sent to the browser. The admin form shows "Saved / Replace"; an empty secret on save means keep the saved one. `getNotificationConfig()` is the only decrypting reader, for sending only. Never log them; sender errors go through `redact()`.
- `notifyOrder()` runs from `after()` in `POST /api/orders` and never throws. Each channel is claimed atomically on the order (`notifications.<ch>.status`: `''` → `sending` → `sent`/`failed`/`skipped`). An automatic send only claims `''`, so a retried request cannot alert twice; admin Resend may take any state except a fresh `sending`. A failed channel never affects the order.
- Test-only env vars `NOTIFY_TELEGRAM_BASE_URL` and `NOTIFY_RESEND_BASE_URL` point the senders at mock servers (used by `e2e/orders.spec.ts`). Leave them unset in production.
- Order status moves are defined in `lib/order-status.ts` (cancelled and returned are final). Cancel restores stock automatically; return restores only if the admin says the items are resellable. Both happen in one transaction guarded by `stockRestored:false` plus the `from` status, so a stale tab cannot restore twice.
- Pixel (`components/tracking/pixel.tsx`, `lib/pixel.ts`): a tiny queue stub is plain HTML in the page, so events fired during hydration are not lost; `fbevents.js` loads afterInteractive. The pixel ID reaches pages through `getSettings().pixelId` (empty when off), so saving Pixel settings calls `revalidatePublicSite()`. Purchase uses `publicId` as the event ID and the order `total` as value, identical to the server event in `lib/tracking`, and is guarded by localStorage so a reload does not recount.
- Conversions API is the third channel (`"capi"`) of `notifyOrder`, with the same claim and Resend logic. Identifiers are SHA-256 hashed (`lib/tracking/events.ts`), the token goes in the request body, and the Graph version is the constant `GRAPH_API_VERSION`.
- Security headers come from `lib/security-headers.ts` via `proxy.ts`. `frame-ancestors` is enforced; the full CSP is report-only until a week of clean reports. Any new third-party host (script, image, frame) must be added there, and `e2e/tracking.spec.ts` fails if a page triggers a CSP violation.
- `pnpm seed` is idempotent and only fills blanks. `docs/LIGHTHOUSE.md` records the measured speed and the font trade-off (Hind Siliguri 600 dropped).
