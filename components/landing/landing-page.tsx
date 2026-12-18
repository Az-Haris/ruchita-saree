import { CheckoutForm } from "@/components/checkout/checkout-form";
import { WovenDivider } from "@/components/ui/woven-divider";
import type { Block, PropsOf } from "@/lib/blocks/schema";
import { videoEmbed } from "@/lib/blocks/video";
import { formatPrice } from "@/lib/format";
import { imageUrl } from "@/lib/image-url";
import { bn } from "@/lib/i18n/bn";
import type { LandingProduct } from "@/lib/landing";
import type { getSettings } from "@/lib/settings";
import { Countdown } from "./countdown";
import { GalleryZoom } from "./gallery";
import { Icon } from "./icon";
import { Img } from "./img";

type Ctx = { product: LandingProduct; settings: Awaited<ReturnType<typeof getSettings>>; preview: boolean; first: boolean; h1: boolean };
type View<T extends Block["type"]> = (p: { props: PropsOf<T>; variant: string; ctx: Ctx }) => React.ReactNode;

const section = "mx-auto w-full max-w-3xl px-4 py-10";
const Title = ({ children }: { children: string }) =>
  children ? <h2 className="mb-6 text-center text-3xl text-maroon">{children}</h2> : null;

const Hero: View<"hero"> = ({ props, variant, ctx }) => {
  const image = props.image ?? ctx.product.images[0];
  const Heading = ctx.h1 ? "h1" : "h2";
  const text = (
    <>
      <Heading className={`text-4xl sm:text-5xl ${variant === "split" ? "text-maroon" : "text-ivory"}`}>{props.heading || ctx.product.name}</Heading>
      {props.subheading && <p className="mt-3 whitespace-pre-line text-lg">{props.subheading}</p>}
      {props.buttonLabel && (
        <a href="#order" className={`mt-6 inline-flex min-h-12 items-center rounded-md px-7 font-semibold ${variant === "split" ? "bg-maroon text-ivory" : "bg-ivory text-maroon"}`}>{props.buttonLabel}</a>
      )}
    </>
  );
  if (variant === "full-bleed")
    return (
      <section className="relative flex min-h-[75svh] items-end overflow-hidden bg-ink">
        {image && <Img image={image} sizes="100vw" eager={ctx.first} className="absolute inset-0 size-full object-cover" />}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/30 to-transparent" />
        <div className="relative mx-auto w-full max-w-3xl px-4 py-10 text-center text-ivory">{text}</div>
      </section>
    );
  return (
    <section className="mx-auto grid w-full max-w-5xl items-center gap-6 px-4 py-6 md:grid-cols-2">
      {image && <Img image={image} sizes="(min-width: 768px) 480px, 100vw" eager={ctx.first} className="aspect-[4/5] w-full rounded-lg object-cover" />}
      <div className="text-center md:text-left">{text}</div>
    </section>
  );
};

const Gallery: View<"gallery"> = ({ props, variant, ctx }) => {
  const images = props.images.length ? props.images : ctx.product.images;
  if (!images.length) return null;
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const zoom = images.map((i) => ({ src: cloud ? imageUrl(cloud, i.publicId).replace("/image/upload/", "/image/upload/c_limit,f_auto,q_auto,w_1600/") : "", alt: i.alt }));
  const layout = {
    carousel: "flex snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none] [&>*]:w-[78%] [&>*]:shrink-0 [&>*]:snap-center sm:[&>*]:w-[45%]",
    grid: "grid grid-cols-2 gap-3",
    lookbook: "flex flex-col gap-6",
  }[variant];
  return (
    <section className={section}>
      <Title>{props.title}</Title>
      <GalleryZoom items={zoom}>
        <div className={layout}>
          {images.map((image, i) => (
            <button key={`${image.publicId}-${i}`} type="button" data-zoom={i} aria-label={image.alt || `ছবি ${i + 1}`} className="block overflow-hidden rounded-lg">
              <Img image={image} sizes={variant === "lookbook" ? "(min-width: 768px) 736px, 100vw" : "(min-width: 640px) 360px, 78vw"} className="aspect-[4/5] w-full object-cover" />
            </button>
          ))}
        </div>
      </GalleryZoom>
    </section>
  );
};

const Offer: View<"offer"> = ({ props, variant, ctx }) => {
  const { price, compareAtPrice } = ctx.product;
  // The admin enters Bangladesh local time.
  const ends = props.endsAt ? Date.parse(`${props.endsAt}+06:00`) : NaN;
  return (
    <section className={section}>
      <div className={`flex flex-col items-center gap-3 text-center ${variant === "banner" ? "rounded-lg bg-maroon p-6 text-ivory" : "rounded-lg border border-gold bg-cream p-6"}`}>
        <p className="flex flex-wrap items-baseline justify-center gap-3">
          <span className="text-4xl font-semibold">{formatPrice(price)}</span>
          {compareAtPrice && <s className="text-lg opacity-80">{formatPrice(compareAtPrice)}</s>}
        </p>
        {compareAtPrice && <span className="rounded-full bg-rose px-4 py-1 text-sm font-semibold text-maroon">{formatPrice(compareAtPrice - price)} সাশ্রয়</span>}
        {props.line && <p>{props.line}</p>}
        {!Number.isNaN(ends) && <Countdown endsAt={ends} />}
      </div>
    </section>
  );
};

const Highlights: View<"highlights"> = ({ props, variant }) => {
  const items = props.items.filter((i) => i.text);
  if (!items.length) return null;
  return (
    <section className={section}>
      <Title>{props.title}</Title>
      <ul className={variant === "grid" ? "grid grid-cols-2 gap-3 sm:grid-cols-3" : "flex flex-col gap-3"}>
        {items.map((item, i) => (
          <li key={i} className={`flex gap-3 rounded-lg bg-cream p-4 ${variant === "grid" ? "flex-col items-center text-center" : "items-center"}`}>
            <Icon name={item.icon} /><span>{item.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

const Details: View<"details"> = ({ props, variant }) => {
  const rows = props.rows.filter((r) => r.value);
  if (!rows.length) return null;
  return (
    <section className={section}>
      <Title>{props.title}</Title>
      {variant === "table" ? (
        <table className="w-full border-collapse"><tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-gold/40">
              <th scope="row" className="w-2/5 py-3 pr-3 text-left align-top font-semibold">{r.label}</th>
              <td className="whitespace-pre-line py-3 align-top">{r.value}</td>
            </tr>
          ))}
        </tbody></table>
      ) : (
        <dl className="grid gap-3 sm:grid-cols-2">
          {rows.map((r, i) => (
            <div key={i} className="rounded-lg border border-gold/50 p-4">
              <dt className="text-sm font-semibold text-maroon">{r.label}</dt>
              <dd className="whitespace-pre-line">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
};

const Story: View<"story"> = ({ props, variant }) => {
  if (!props.title && !props.text && !props.image) return null;
  return (
    <section className={`${section} grid items-center gap-6 md:grid-cols-2`}>
      {props.image && <Img image={props.image} sizes="(min-width: 768px) 360px, 100vw" className={`aspect-[4/5] w-full rounded-lg object-cover ${variant === "image-right" ? "md:order-2" : ""}`} />}
      <div>
        {props.title && <h2 className="mb-3 text-3xl text-maroon">{props.title}</h2>}
        {props.text && <p className="whitespace-pre-line">{props.text}</p>}
      </div>
    </section>
  );
};

const escapeAttr = (s: string) => s.replace(/[&"'<>]/g, (c) => `&#${c.charCodeAt(0)};`);

const Video: View<"video"> = ({ props, variant }) => {
  const embed = videoEmbed(props.url);
  if (!embed) return null;
  // Click-to-load without any JavaScript: the iframe shows a local poster that links to the player.
  const poster = `<!doctype html><style>*{margin:0}a{display:grid;place-items:center;height:100vh;background:#1E1A17 center/cover;${embed.thumbnail ? `background-image:url(${embed.thumbnail});` : ""}}span{width:64px;height:64px;border-radius:50%;background:#FAF6EF;display:grid;place-items:center;color:#5C1A2B;font:24px sans-serif}</style><a href="${escapeAttr(embed.src)}" aria-label="Play"><span>&#9654;</span></a>`;
  return (
    <section className={section}>
      <Title>{props.title}</Title>
      <iframe title={props.title || "ভিডিও"} srcDoc={poster} loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
        className={`w-full rounded-lg border-0 bg-ink ${variant === "portrait" ? "mx-auto aspect-[9/16] max-w-xs" : "aspect-video"}`} />
    </section>
  );
};

const Proof: View<"proof"> = ({ props, variant }) => {
  if (variant === "screenshots") {
    if (!props.images.length) return null;
    return (
      <section className={section}>
        <Title>{props.title}</Title>
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none]">
          {props.images.map((image, i) => (
            <div key={i} className="w-[65%] shrink-0 snap-center sm:w-[40%]">
              <Img image={image} sizes="(min-width: 640px) 300px, 65vw" className="h-auto w-full rounded-lg" />
            </div>
          ))}
        </div>
      </section>
    );
  }
  const quotes = props.quotes.filter((q) => q.text);
  if (!quotes.length) return null;
  return (
    <section className={section}>
      <Title>{props.title}</Title>
      <div className="flex flex-col gap-3">
        {quotes.map((q, i) => (
          <figure key={i} className="rounded-lg bg-cream p-5">
            <blockquote className="whitespace-pre-line">{q.text}</blockquote>
            {q.name && <figcaption className="mt-2 text-sm font-semibold text-maroon">{q.name}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
};

const Faq: View<"faq"> = ({ props, variant }) => {
  const items = props.items.filter((i) => i.q);
  if (!items.length) return null;
  return (
    <section className={section}>
      <Title>{props.title}</Title>
      <div className={variant === "cards" ? "flex flex-col gap-3" : "divide-y divide-gold/40"}>
        {items.map((item, i) => (
          <details key={i} className={variant === "cards" ? "rounded-lg bg-cream px-4" : ""}>
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold">{item.q}</summary>
            <p className="whitespace-pre-line pb-4">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
};

const Trust: View<"trust"> = ({ props, variant }) => {
  const items = props.items.filter((i) => i.text);
  if (!items.length) return null;
  return (
    <section className={section}>
      <ul className={variant === "cards" ? "grid grid-cols-2 gap-3" : "flex flex-wrap justify-center gap-x-6 gap-y-3"}>
        {items.map((item, i) => (
          <li key={i} className={variant === "cards" ? "flex flex-col items-center gap-2 rounded-lg border border-gold/50 p-4 text-center text-sm" : "flex items-center gap-2 text-sm"}>
            <Icon name={item.icon} /><span>{item.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

const OrderBlock: View<"order"> = ({ props, variant, ctx }) => (
  <section id="order" className={`${section} scroll-mt-4`}>
    <div className={variant === "card" ? "mx-auto max-w-lg rounded-xl border border-gold bg-cream/60 p-5" : "mx-auto max-w-lg"}>
      <Title>{props.title}</Title>
      <CheckoutForm source="landing" preview={ctx.preview} defaults={ctx.settings.delivery}
        product={{ id: ctx.product.id, price: ctx.product.price, delivery: ctx.product.delivery, variants: ctx.product.variants }} />
    </div>
  </section>
);

const views: { [T in Block["type"]]: View<T> } = {
  hero: Hero, gallery: Gallery, offer: Offer, highlights: Highlights, details: Details, story: Story,
  video: Video, proof: Proof, faq: Faq, trust: Trust, order: OrderBlock,
};

export function LandingPage({ product, blocks, stickyBar, settings, preview = false }: {
  product: LandingProduct; blocks: Block[]; stickyBar: boolean; settings: Ctx["settings"]; preview?: boolean;
}) {
  const visible = blocks.filter((b) => !b.hidden);
  const firstHero = visible.find((b) => b.type === "hero");
  const { landingFooter } = settings;
  return (
    <div className={`min-h-dvh overflow-x-clip ${stickyBar ? "pb-20 md:pb-0" : ""}`}>
      <main>
        {!firstHero && <h1 className="sr-only">{product.name}</h1>}
        {visible.map((block, i) => {
          const View = views[block.type] as View<Block["type"]>;
          return <View key={block.id} props={block.props} variant={block.variant}
            ctx={{ product, settings, preview, first: i === 0, h1: block === firstHero }} />;
        })}
      </main>
      {landingFooter.show && (
        <footer className="bg-cream">
          <WovenDivider />
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm">
            {settings.siteName && <p>{settings.siteName}</p>}
            {settings.phone && <a className="flex min-h-12 items-center" href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`}>{settings.phone}</a>}
            {landingFooter.links.length > 0 && (
              <div className="flex flex-wrap justify-center gap-x-5">
                {landingFooter.links.map((l, i) => <a key={i} className="flex min-h-12 items-center underline" href={l.url}>{l.label}</a>)}
              </div>
            )}
          </div>
        </footer>
      )}
      {stickyBar && (
        <div className="fixed inset-x-0 bottom-0 z-10 flex items-center gap-3 border-t border-gold/60 bg-ivory px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] md:hidden">
          <span className="text-lg font-semibold text-maroon">{formatPrice(product.price)}</span>
          <a href="#order" data-testid="sticky-order" className="flex min-h-12 flex-1 items-center justify-center rounded-md bg-maroon font-semibold text-ivory">{bn.order}</a>
        </div>
      )}
    </div>
  );
}
