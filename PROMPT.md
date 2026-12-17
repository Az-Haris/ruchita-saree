# Saree Store: Final Plan and Claude Code Build Prompt

Final plan, December 2026. Part 1 locks the decisions. Part 2 is the complete prompt to paste into Claude Code (or save in the project root as PROMPT.md and tell Claude Code to follow it).

## Part 1: Final decisions

- Stack: Next.js (App Router, TypeScript), MongoDB Atlas, Tailwind, Cloudinary images, deployed on Vercel.
- Two experiences, one order system. Landing page: one product, no navigation, no cart, straight to checkout. Store: home, products grid, product popup, cart, checkout.
- Payment: cash on delivery only.
- Delivery: 120 tk inside Dhaka, 150 tk outside, editable globally. Each product can use the default, free delivery, or custom amounts. A mixed cart pays the highest charge among its items, once per order.
- Admin panel on its own subdomain. Scope: products, landing page builder, orders, settings.
- Order alerts: Telegram and email, each switched on or off and configured in admin.
- Tracking: Facebook Pixel plus the server-side Conversions API, deduplicated.
- Speed: public pages are prerendered static HTML, regenerated when admin saves. No loading skeletons.
- Hosting: Vercel Pro (the free Hobby plan is for non-commercial use only). Put the database and functions in a region near Bangladesh (Mumbai or Singapore).
- Look and feel: “Woven Ivory”, a quiet boutique feel with ivory, maroon and antique gold, photo-first and very smooth. Full direction is in section 13 of the prompt.

## Part 2: Claude Code prompt

You are building a production e-commerce site for a Bangladeshi saree brand. Read this whole prompt first, then build in the phases listed in section 17. Ask me only if something truly blocks you; otherwise make the sensible choice and note it in your summary.

### 1. The product

One codebase, two experiences.

- Landing pages: one per product, built from blocks the admin chooses. No site navigation, no cart, direct checkout for that one product. Made for Facebook ad traffic.
- Store: home page, /products grid, a product popup, a cart, and checkout for several products.

Cash on delivery only. An admin panel on a subdomain manages products, landing pages, orders and settings. Customers are in Bangladesh, mostly on mid-range Android phones over 4G, and the customer UI is Bangla-first. Keep scope tight. Do not build customer accounts, online payments, coupons, courier integration, a reviews system or a blog.

### 2. Working agreement

- Work phase by phase. After each phase run typecheck, lint, tests and a production build, commit with a clear message, give me a short summary and what to check, then stop and wait for me to say continue.
- First create CLAUDE.md in the repo root containing the rules from sections 3, 4, 5 and 15 so they persist across sessions.
- Before using any Next.js, React, Tailwind or library API you are not certain about, read the official docs for the installed version. Do not rely on memory. Next.js 16 changed several things (for example proxy.ts replaces middleware.ts).
- No lorem ipsum and no TODO stubs in finished phases. No features outside the scope. Do not copy text, images or branding from the reference site (https://ruchitasaree.com/). It is structural inspiration only.
- Brand name, logo, phone, email and social links come from Settings. Never hardcode them.
- Money is stored as integer taka. Never use floats for money.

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

### 6. Data model (Mongoose plus Zod)

Product:

- slug (unique, lowercase ASCII, editable with a warning), name, categorySlug
- previousSlugs: old slugs permanently redirect to the current slug, preserving query parameters. Never reassign an old slug to another product.
- price, compareAtPrice (optional)
- images: publicId, width, height, alt, dominant colour
- shortDescription (used in the popup)
- variants: id, label, optional imageIndex, optional stock. Also trackStock.
- delivery: mode (default, free or custom), and insideDhaka and outsideDhaka amounts for custom
- status (draft or published), showInStore, featured
- seo: title, description, ogImageIndex, noindex
- landing: blocks (published) and draftBlocks
- timestamps

Settings (single document):

- siteName, logo, phone, email, social links, announcement text
- home hero: image, heading, subheading, button label
- categories: id, name, slug, order
- delivery: insideDhaka 120, outsideDhaka 150
- landing footer: show or hide, links
- pixel: enabled, pixelId, capiToken (encrypted), testEventCode
- notifications: telegram (enabled, botToken encrypted, chatId) and email (enabled, provider, recipients, credentials encrypted)

Order:

- orderNo (human friendly, from an atomic counter), publicId (random, used in the thank-you URL), idempotencyKey (unique)
- items: productId, name, slug, image, variantLabel, unitPrice, qty, lineTotal (a snapshot at order time)
- customer: name, phone (normalized), address, note. Zone: inside\_dhaka or outside\_dhaka.
- subtotal, deliveryCharge, total
- source (landing or store) and landingSlug
- status: new, confirmed, shipped, delivered, cancelled, returned, with statusHistory and an internal adminNote
- possibleDuplicate flag
- notifications: telegram and email, each with status, time and error
- tracking: fbp, fbc, clientIp, userAgent, eventSourceUrl, utm fields
- timestamps

Also: Admin (email, passwordHash), Counter, and RateLimit with a TTL index. Add indexes for slug, orderNo, publicId, idempotencyKey, phone, status and createdAt.

### 7. Landing page blocks

Each product has published blocks and draft blocks. Build a block registry in lib/blocks. Each block type has a Zod schema, default props, a server-rendered component, an admin editor form and at least two visual variants.

Block types:

- hero: split (image and text) or full-bleed
- gallery: swipe carousel, grid or lookbook. Use CSS scroll-snap, no library. Tap to zoom through a lightbox loaded on demand.
- offer: price, compare-at price, savings badge, short line, optional countdown
- highlights: 3 to 6 points with icons
- details: fabric, length, blouse piece, care, shown as a table or cards
- story: image and text, left or right
- video: YouTube or Facebook URL, click-to-load facade
- proof: customer review screenshots or quotes
- faq: accordion using native details and summary
- trust: badges for cash on delivery, delivery time, support, returns
- order: the checkout form. Exactly one per page. It cannot be deleted but it can be moved.

A sticky mobile order bar appears automatically and scrolls to the order block. It has an admin on/off switch.

Admin editor: a list of blocks with add, edit, duplicate, hide, move up and down, delete, and copy blocks from another product. A live preview iframe at mobile width. Save draft, and Publish (copies draft to blocks and revalidates). The preview route renders the draft, is dynamic, and is noindex. Publishing requires exactly one order block.

### 8. Store

- Header: logo, navigation (Home, Products, categories) and a cart icon with a count. Announcement bar from settings.
- Home: hero from settings, category tiles, featured products, new arrivals, a brand story strip, a trust row, and a footer with social and policy links.
- /products: category chips that filter the already-loaded static list (no refetch) and sorting by newest or price. Product card: 4:5 image (second image on hover on desktop), name, price, compare-at price, sold-out badge. A card opens the popup.
- Popup: a native dialog. Bottom sheet on mobile (swipe down or tap outside to close), centred on desktop. Swipeable gallery, variant picker, quantity, price, short description and Add to cart. It uses data already on the page, with no fetch. The browser back button closes it. Focus is trapped and Esc closes it.
- Cart: a drawer. Saved in localStorage under a versioned key with productId, variantId, qty and a display snapshot. Never trust the snapshot. Checkout and order creation re-read prices and stock from the database and show a clear notice if anything changed.
- /checkout: item list with quantity edit, the shared checkout form and live totals.

### 9. Checkout and order logic

One shared CheckoutForm component for landing and store.

Fields: name, phone, address, and delivery zone as two large selectable cards, “ঢাকার ভিতরে ৳120” and “ঢাকার বাইরে ৳150”, with nothing preselected. Compute both zone card amounts from the current items using the same function as createOrder, and show ফ্রি ডেলিভারি when the amount is 0. Optional note. Landing pages also show variant and quantity.

UX: convert Bangla digits to English, phone with type tel and numeric keypad, correct autocomplete attributes, inline validation messages in Bangla, a submit button that shows the total and a spinner, and never alert().

Server-side createOrder:

1. Validate with Zod. Check a honeypot field and a minimum fill time. Rate limit by IP and by phone using the Mongo TTL collection. Keep the per-phone limit strict and the per-IP limit loose, since mobile users share IPs through carrier NAT. Make both configurable.
2. Normalize the phone to 01XXXXXXXXX. Strip +88 or 88, then require the pattern 01\[3-9\] followed by 8 digits.
3. Load products from the database. Reject unpublished or sold-out items. Recompute all prices.
4. Delivery: for each item the charge for the chosen zone is the global default, 0 if free, or the custom value. The order pays the highest of these, once.
5. Stock: if trackStock is on, decrement atomically inside a MongoDB transaction. Restore stock automatically on cancellation. On return, ask the admin whether the item is resellable and restore only if yes. Never restore twice for the same order.
6. The client-generated idempotencyKey prevents double orders.
7. If the same phone ordered the same product in the last 24 hours, set possibleDuplicate and still accept.
8. Save the order and redirect to /order/\[publicId\]. Use after() from next/server to send notifications and the Conversions API event without blocking the response.

Thank-you page: order number, items, total, a line saying we will call to confirm, and the cash on delivery note. Store orders get a link back to the shop. Landing orders get no navigation.

### 10. Notifications

Settings has a Notifications page with a card for Telegram and a card for Email. Each has an enable switch, its fields and a Send test button.

- Telegram: Bot API sendMessage with HTML parse mode and escaped values. The message has order number, source, items with quantity, name, phone (plain text, Telegram makes it tappable), address, zone, delivery charge, total, and an inline button “Open order” linking to the admin order page.
- Email: Resend (API key and from address) or SMTP. A recipients list. A clean HTML version and a text version.
- Secrets are encrypted with AES-256-GCM using SETTINGS\_ENCRYPTION\_KEY and are never sent back to the browser. Show a “saved, replace” state instead.
- Both channels send independently inside after(). Store the result on the order. A failure never affects the order. The order detail page shows each channel status and a Resend button, and the Orders list shows a badge when a channel failed.

### 11. Facebook Pixel and Conversions API

Pixel ID, CAPI token and test event code are set in Settings. If no pixel ID is set, nothing loads.

Events: PageView. ViewContent on landing page load and when a store popup opens. AddToCart. InitiateCheckout on the first focus in the form or on arriving at /checkout. Purchase on the thank-you page. Include value, currency BDT, content\_ids, contents and num\_items.

Purchase uses the order publicId as eventID. Also send the same Purchase from the server through the Conversions API with the same event\_id, so Meta deduplicates. Hash (SHA-256, lowercase) the phone with the 880 country code and the first name. Include client IP, user agent, fbp, fbc (captured in the browser and sent with the order), event\_source\_url and action\_source website. Check the current Graph API version in Meta docs and keep it in one constant. Do not refire Purchase when the thank-you page is reloaded.

### 12. Admin panel (English UI, mobile friendly, simple)

- Login with email and password (argon2 or bcrypt), a signed httpOnly secure cookie valid for 7 days, and login rate limiting. Provide a script: pnpm create-admin.
- Products: list with search and status filter. Create and edit form with image upload (reorder, alt text, first image is main), variants, price, delivery override, store visibility, SEO and status. A Landing page tab holds the builder.
- Orders: list with search (order number, phone, name), filters (status, source, date) and counts per status. Detail page: items, customer, totals, status change with history, internal note, notification status, copy-address button, click-to-call link and a print-friendly view.
- Settings: General, Home hero, Categories, Delivery charges, Pixel, Notifications, Landing footer.
- Every mutation validates with Zod and revalidates the right paths.

### 13. Design system: “Woven Ivory”

Feel: a quiet boutique, not a marketplace. Warm, unhurried, photo-first. A saree lover should feel the fabric.

- Palette (Tailwind v4 theme tokens as CSS variables in one globals.css): ivory #FAF6EF background, cream #F1E9DC surfaces, ink #1E1A17 text, maroon #5C1A2B primary, antique gold #B08D4A for hairlines and small details, soft rose #E8D5D0 for gentle highlights. Gold is for lines and icons only, never small text, because the contrast is too low. Text on maroon is ivory. Check contrast on all text.
- Type: Cormorant Garamond for Latin headings, Tiro Bangla for Bangla headings, Hind Siliguri for body and UI. Generous line height for Bangla. Two or three weights at most.
- Motif: a thin woven-border divider (like a saree paar) made from a tiny repeating inline SVG or CSS pattern, and a very faint jamdani-style pattern on the hero and footer. Nothing heavy.
- Photography: 4:5 portrait cards, lots of whitespace, a fabric close-up as the second image. The image is the star of every card and text stays small and quiet.
- Motion (the butter feel): only opacity and transform, 200 to 350 ms, one easing curve cubic-bezier(0.22, 1, 0.36, 1). Popups rise as a bottom sheet on mobile and fade-scale on desktop. Add to cart gives instant feedback (button morph and a cart badge bump). Honor prefers-reduced-motion. No scroll hijacking and no heavy animation library.
- Touch: 48 px targets, a thumb-reachable sticky order bar on mobile, and zero layout shift (reserved image ratios, dominant-colour placeholders).
- Components: Button (primary maroon, secondary with gold hairline outline, ghost), Input, RadioCard, Sheet and Dialog, Badge, Price, WovenDivider, ProductCard, SectionHeading.
- Copy: short, warm Bangla in lib/i18n/bn.ts (a plain dictionary, no i18n library). Examples: অর্ডার করুন, কার্টে যোগ করুন, অর্ডার কনফার্ম করুন, ক্যাশ অন ডেলিভারি, ঢাকার ভিতরে, ঢাকার বাইরে. Set html lang to bn. Prices render as ৳ with English digits through one formatPrice helper, so it can be switched later.

### 14. SEO

- generateMetadata on every public page. Each landing page has its own canonical URL.
- Open Graph image 1200x630 made from the main image through Cloudinary, so Facebook shares look good.
- JSON-LD: Product (name, image, price in BDT, availability, brand) on landing pages, Organization and WebSite on home.
- sitemap.ts (home, products, published landing pages that are not noindex) and robots.ts (block /checkout, /order and admin).
- The admin host sends X-Robots-Tag noindex.
- Semantic HTML with one h1 per page.

### 15. Security

- Admin cookie is host-only on the admin subdomain. All admin checks happen on the server.
- Zod on every input. No raw HTML from admin input anywhere. Block text is plain text with line breaks.
- Rate limits on login and order creation, plus the honeypot.
- Secrets live in environment variables or encrypted in the database. Never log secrets, and keep customer phone numbers out of logs.
- Security headers in next.config (nosniff, referrer policy, frame protection for admin as `frame-ancestors 'self'`, so the landing page builder's preview iframe still loads). Add a Content-Security-Policy that allows Meta, Cloudinary, YouTube and Facebook video. Start in report-only mode and test it before enforcing.

### 16. Environment variables

Provide .env.example with: MONGODB\_URI, ROOT\_DOMAIN, ADMIN\_HOST, NEXT\_PUBLIC\_SITE\_URL, SESSION\_SECRET, SETTINGS\_ENCRYPTION\_KEY, CLOUDINARY\_CLOUD\_NAME, CLOUDINARY\_API\_KEY, CLOUDINARY\_API\_SECRET. Everything else (pixel, Telegram, email) is configured in the admin panel.

### 17. Phases and acceptance

- Phase 1, Foundation: repo setup, CLAUDE.md, config, database helper, admin auth, host routing with proxy.ts, design tokens and layouts. Accept: admin login works on admin.localhost and the public host returns 404 for admin paths.
- Phase 2, Products: Cloudinary upload, product CRUD, settings for general info, delivery and categories. Accept: create a product with images, variants and a delivery override.
- Phase 3, Landing and order engine: block registry, builder, preview and publish, landing page, CheckoutForm, createOrder, thank-you page and a basic admin order list. Accept: an order from a landing page works end to end, the page has no skeleton or loading state, and unit tests for pricing, delivery rules and phone normalization pass.
- Phase 4, Store: home, /products, popup, cart, checkout. Accept: a mixed cart pays the highest delivery charge once, and a Playwright test covers both order flows.
- Phase 5, Orders and notifications: full orders admin, Telegram, email, test buttons, resend. Accept: switching each channel on or off works and a failed channel does not break the order.
- Phase 6, Tracking, SEO and polish: Pixel and Conversions API, SEO, speed pass with a Lighthouse report, security headers, a seed script (pnpm seed creates default settings, categories and three demo products with generated placeholder images) and a README with deploy steps.

README deploy steps: create a Vercel project on the Pro plan, add both the root domain and the admin subdomain to the same project, set the environment variables and the function region, allow Vercel in the Atlas network access list, and set the DNS records.

### 18. Out of scope

Customer accounts, online payments (bKash, Nagad, cards), coupons, courier APIs, a reviews system, a blog, multi-language switching, and sending Purchase only after an order is confirmed. Do not build these unless I ask.

Begin with Phase 1.
