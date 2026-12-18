# Saree store

A Bangladeshi saree shop with two ways to sell: ad landing pages (one product, no menu, no cart) and a normal store (home, products, cart, checkout). Both feed one order list. Cash on delivery only. The admin panel lives on its own subdomain.

Next.js 16 (App Router), TypeScript, MongoDB (Mongoose), Tailwind v4, Cloudinary, Vercel. The full spec is `PROMPT.md`. Rules for working on the code are in `CLAUDE.md`.

## Run it on your computer

1. Install Node 20.9 or newer and pnpm. Run `pnpm install`.
2. Start MongoDB **as a replica set** (orders use transactions). Example: `mongod --replSet rs0 --dbpath ./data`, then once, in `mongosh`: `rs.initiate()`.
3. Copy `.env.example` to `.env.local` and fill it in. Make the two secrets with `openssl rand -base64 32`.
4. `pnpm create-admin you@example.com` (it asks for a password), then `pnpm seed` (settings, categories, three demo products), then `pnpm dev`.
5. Store: http://localhost:3000. Admin: http://admin.localhost:3000 (works in Chrome and Firefox without any setup).

Checks: `pnpm typecheck`, `pnpm lint`, `pnpm test` (unit), `pnpm test:e2e` (browser run on a separate database; it rebuilds `.next`, so run `pnpm build` again before `pnpm start` on your normal database).

## Put it online (Vercel + Atlas + Cloudinary)

1. **Atlas.** Create a cluster in the region closest to Bangladesh that Vercel offers, Mumbai (`bom1`) or Singapore (`sin1`). `vercel.json` already sets the functions to `bom1`; change it to `sin1` if your cluster is there. Create a database user and allow access from anywhere (`0.0.0.0/0`), because Vercel has no fixed IP. Copy the connection string and add `/saree-store` as the database name.
2. **Cloudinary.** Copy the cloud name, API key and API secret from the dashboard.
3. **Vercel.** Import the repository and add the environment variables below. Then add **two domains** to the project: `yourdomain.com` and `admin.yourdomain.com` (both to the same project). Set DNS as Vercel tells you.
4. Deploy. Then, from your computer with the production values in `.env.local`, run `pnpm create-admin you@yourdomain.com` and `pnpm seed`. (Run these against production only once, and keep that `.env.local` private.)
5. Open `https://admin.yourdomain.com`, sign in, and fill in Settings (brand name, logo, phone, delivery charges, footer, social links), Notifications and Facebook Pixel.

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Atlas connection string |
| `ROOT_DOMAIN` | `yourdomain.com` |
| `ADMIN_HOST` | `admin.yourdomain.com` |
| `NEXT_PUBLIC_SITE_URL` | `https://yourdomain.com` |
| `SESSION_SECRET` | random, 32 bytes base64 |
| `SETTINGS_ENCRYPTION_KEY` | random, 32 bytes base64. **Keep a copy.** If you lose it, saved Telegram, email and Conversions API secrets cannot be read and must be entered again. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | from Cloudinary |

Never put the Cloudinary secret, the Telegram token, the email keys or the Conversions API token anywhere except Vercel's environment variables or the admin Settings pages.

## Order alerts (Telegram and email)

Admin > Settings > Notifications. For Telegram, make a bot with @BotFather, send your bot a message, and use its token and your chat ID. For email, either a Resend API key or any SMTP login. Press "Send test" on each. A failed alert never blocks an order; it shows as a red badge in the orders list and can be resent from the order page.

## Facebook Pixel and Conversions API

Admin > Settings > Facebook Pixel. The Pixel ID turns on browser tracking (PageView, ViewContent, AddToCart, InitiateCheckout, Purchase). The access token (Events Manager > your pixel > Settings > Conversions API) also sends every order from the server, with the same event ID so Meta counts it once.

Test it: put a code from Events Manager > Test events in "Test event code" and place an order. You should see the browser Purchase and the server Purchase marked as one deduplicated event. **Clear the test code before running ads.**

## Search and sharing

Pages publish a title, description, canonical link, share preview (Open Graph) and product data (JSON-LD). `/sitemap.xml` lists the home page, the product list and every published landing page that is not set to noindex. `/robots.txt` keeps `/checkout`, `/order/` and the admin out of search. Landing pages have a "noindex" switch in the product's SEO box.

## Security notes

- The admin cookie is host-only on the admin subdomain, and every admin page, action and route checks sign-in itself.
- Headers are set in `proxy.ts` (`lib/security-headers.ts`). Clickjacking protection is **enforced** (the admin may only be framed by itself, for the page builder preview; the public site by nobody). The full Content-Security-Policy is **report-only**: the browser reports what it would have blocked to the console and to `/api/csp-report` (shown in the Vercel logs as `csp violation: ...`) but blocks nothing. After about a week with no reports on real traffic, change the header name in `lib/security-headers.ts` from `Content-Security-Policy-Report-Only` to `Content-Security-Policy` to enforce it. If you add a new third-party script or embed, add its address to that file first.
- Rate limits: logins, and orders per phone number and per IP (adjustable in Settings).

## Speed

See `docs/LIGHTHOUSE.md` for the numbers, how they were measured and what limits them.
