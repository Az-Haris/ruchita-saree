// Not imported from lib/store, which is server-only and drags the database in.
const baseUrl = (publicId: string) => {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  return cloud ? `https://res.cloudinary.com/${cloud}/image/upload/${publicId}` : "";
};

/** The canonical public origin, without a trailing slash. */
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** 1200x630 crop of the main image, which is what Facebook and WhatsApp previews want. */
export const ogFromUrl = (base: string): string | null =>
  base ? base.replace("/image/upload/", "/image/upload/c_fill,g_auto,w_1200,h_630,f_jpg,q_auto/") : null;
export const ogImageUrl = (publicId: string): string | null => ogFromUrl(baseUrl(publicId));

/** JSON for a <script type="application/ld+json">. "<" is escaped so nothing can close the tag early. */
export const jsonLd = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");

export function productJsonLd(p: {
  name: string; slug: string; price: number; description: string; imageIds: string[]; inStock: boolean; brand: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    ...(p.description && { description: p.description }),
    image: p.imageIds.map((id) => baseUrl(id)).filter(Boolean),
    ...(p.brand && { brand: { "@type": "Brand", name: p.brand } }),
    offers: {
      "@type": "Offer",
      url: `${siteUrl()}/products/${p.slug}`,
      priceCurrency: "BDT",
      price: p.price,
      availability: `https://schema.org/${p.inStock ? "InStock" : "OutOfStock"}`,
      itemCondition: "https://schema.org/NewCondition",
    },
  };
}

export function siteJsonLd(s: { siteName: string; logoId: string | null; phone: string; social: string[] }) {
  const url = siteUrl();
  return [
    {
      "@context": "https://schema.org", "@type": "Organization", name: s.siteName, url,
      ...(s.logoId && baseUrl(s.logoId) && { logo: baseUrl(s.logoId) }),
      ...(s.phone && { telephone: s.phone }),
      ...(s.social.length > 0 && { sameAs: s.social }),
    },
    { "@context": "https://schema.org", "@type": "WebSite", name: s.siteName, url },
  ];
}
