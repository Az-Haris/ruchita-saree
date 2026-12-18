/**
 * Security headers, set in proxy.ts so they depend on the host at request time.
 *
 * The full Content-Security-Policy is REPORT-ONLY. Violations show in the browser console and go to
 * /api/csp-report, but nothing is blocked. Once a week of real traffic shows no reports, send it as
 * `Content-Security-Policy` instead (change one line below). `frame-ancestors` is enforced now:
 * the admin may only be framed by itself (the page builder's preview), the public site by nobody.
 *
 * 'unsafe-inline' for scripts is deliberate: public pages are static HTML (no per-request nonce is
 * possible) and Next.js and the Meta Pixel both use inline scripts.
 */
const META = ["https://connect.facebook.net", "https://www.facebook.com", "https://*.facebook.com"];

export function contentSecurityPolicy({ admin, dev = false }: { admin: boolean; dev?: boolean }): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : []), "https://connect.facebook.net"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com", "https://i.ytimg.com", "https://www.facebook.com"],
    "font-src": ["'self'", "data:"],
    "media-src": ["'self'", "https://res.cloudinary.com"],
    "connect-src": ["'self'", ...META, ...(admin ? ["https://api.cloudinary.com"] : []), ...(dev ? ["ws:", "wss:"] : [])],
    "frame-src": ["'self'", "https://www.youtube-nocookie.com", "https://www.youtube.com", "https://www.facebook.com", "https://web.facebook.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": [admin ? "'self'" : "'none'"],
    "report-uri": ["/api/csp-report"],
  };
  return Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`).join("; ");
}

export function securityHeaders({ admin, dev = false }: { admin: boolean; dev?: boolean }): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    // Enforced: clickjacking protection.
    "Content-Security-Policy": `frame-ancestors ${admin ? "'self'" : "'none'"}`,
    // Report-only until a week of traffic is clean.
    "Content-Security-Policy-Report-Only": contentSecurityPolicy({ admin, dev }),
  };
  if (!dev) headers["Strict-Transport-Security"] = "max-age=31536000";
  if (admin) headers["X-Robots-Tag"] = "noindex, nofollow";
  return headers;
}
