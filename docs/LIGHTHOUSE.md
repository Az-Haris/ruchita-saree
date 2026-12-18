# Lighthouse (mobile) report

Lighthouse 12, mobile profile (Moto G Power, simulated slow 4G: 1.6 Mbps, 150 ms round trip, 4x slower CPU). Production build (`next build` + `next start`), 3 runs per page, median shown. Demo data from `pnpm seed`.

| Page | Performance | LCP | CLS | TBT | FCP | Accessibility | Best practices | SEO | Page weight | JS (transferred) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home `/` | 90 | 3.6 s | 0 | 81 ms | 0.76 s | 96 | 96 | 100 | 466 KB | 155 KB |
| `/products` | 91 | 3.5 s | 0 | 71 ms | 0.76 s | 96 | 96 | 92 | 417 KB | 155 KB |
| Landing page | 91 | 3.5 s | 0 | 70 ms | 0.76 s | 100 | 96 | 100 | 499 KB | 169 KB |

Run to run, Performance moves by about 2 to 4 points (home: 89 to 90, landing: 87 to 91).

## Against the targets

- **Performance 90 or higher: met on all three, with little margin** (the lowest single runs were 87 to 89).
- **CLS under 0.1: met** (0 everywhere).
- **LCP under 2.5 s: NOT met in this lab test.** The simulated LCP is 3.5 to 3.6 s. First paint is fast (0.76 s); the delay is the main image waiting behind about 155 to 170 KB of framework JavaScript and the font files, on a 1.6 Mbps link.

## How it was measured, and what it does not show

- The test machine could not reach Cloudinary, so the photos came from a local stand-in that resizes and serves WebP like Cloudinary does (about 56 KB for the 828 px hero, 15 KB for a 384 px card). Real photos may weigh more or less. The Facebook Pixel was off.
- Lighthouse's "simulated" throttling is deliberately pessimistic; a real phone on 4G close to Vercel's Mumbai or Singapore edge and Cloudinary's CDN usually does better. **Please run PageSpeed Insights (pagespeed.web.dev) on your real domain after deploying** and treat that as the true number.

## What was changed because of it

- Hero and landing images are preloaded with `fetchpriority="high"`.
- Fonts: the semibold (600) weights of Hind Siliguri were dropped (88 KB less font data, +3 to 4 Performance points). Bold text now uses the browser's synthesised bold, which looks fine in Bangla. To bring the real weight back, restore the two `600` lines in `lib/fonts.ts` (the files are still in `assets/fonts`).
- Tried and reverted: inlining the CSS (no measurable gain), and not preloading fonts (first paint got much worse, 2.6 s).

## What would lower LCP further (not done, each has a cost)

- Drop Tiro Bangla (80 KB), the heading font. This changes the look.
- Less client JavaScript. Most of the 155 to 170 KB is React and the Next.js runtime; our own code is small (about 20 KB before compression).
