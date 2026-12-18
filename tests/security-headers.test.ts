import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security-headers";
import { jsonLd, ogFromUrl, productJsonLd } from "@/lib/seo";

describe("security headers", () => {
  it("lets only the admin frame itself, and nobody frame the public site", () => {
    expect(securityHeaders({ admin: true })["Content-Security-Policy"]).toBe("frame-ancestors 'self'");
    expect(securityHeaders({ admin: false })["Content-Security-Policy"]).toBe("frame-ancestors 'none'");
  });
  it("keeps the full policy report-only", () => {
    const h = securityHeaders({ admin: false });
    expect(h["Content-Security-Policy-Report-Only"]).toContain("default-src 'self'");
    expect(h["Content-Security-Policy"]).not.toContain("default-src");
  });
  it("allows Meta, Cloudinary and YouTube, and Cloudinary uploads only in the admin", () => {
    const pub = contentSecurityPolicy({ admin: false });
    for (const s of ["https://connect.facebook.net", "https://res.cloudinary.com", "https://www.youtube-nocookie.com", "https://www.facebook.com"]) expect(pub).toContain(s);
    expect(pub).not.toContain("api.cloudinary.com");
    expect(contentSecurityPolicy({ admin: true })).toContain("https://api.cloudinary.com");
  });
  it("never allows eval or websockets in production", () => {
    const p = contentSecurityPolicy({ admin: false, dev: false });
    expect(p).not.toContain("unsafe-eval");
    expect(p).not.toContain("ws:");
    expect(securityHeaders({ admin: false, dev: false })["Strict-Transport-Security"]).toBeTruthy();
    expect(securityHeaders({ admin: false, dev: true })["Strict-Transport-Security"]).toBeUndefined();
  });
  it("marks the admin noindex", () => expect(securityHeaders({ admin: true })["X-Robots-Tag"]).toContain("noindex"));
});

describe("seo helpers", () => {
  it("escapes < so JSON-LD cannot close its script tag", () => {
    expect(jsonLd({ name: "</script><script>alert(1)" })).not.toContain("</script>");
    expect(JSON.parse(jsonLd({ name: "a<b" })).name).toBe("a<b");
  });
  it("builds a 1200x630 crop for share previews", () => {
    expect(ogFromUrl("https://res.cloudinary.com/c/image/upload/x/y")).toContain("c_fill,g_auto,w_1200,h_630");
    expect(ogFromUrl("")).toBeNull();
  });
  it("describes a product in BDT with availability", () => {
    const ld = productJsonLd({ name: "Red", slug: "red", price: 4500, description: "", imageIds: [], inStock: false, brand: "B" }) as { offers: { priceCurrency: string; price: number; availability: string } };
    expect(ld.offers).toMatchObject({ priceCurrency: "BDT", price: 4500, availability: "https://schema.org/OutOfStock" });
  });
});
