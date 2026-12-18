import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_PREFIX, isAdminHost, isAdminPath } from "./lib/hosts";
import { securityHeaders } from "./lib/security-headers";
import { currentSlugFor } from "./lib/slug-redirect";

const dev = process.env.NODE_ENV !== "production";
function secure(response: NextResponse, admin: boolean) {
  for (const [name, value] of Object.entries(securityHeaders({ admin, dev }))) response.headers.set(name, value);
  return response;
}

export async function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();

  if (isAdminHost(request.headers.get("host"))) {
    url.pathname = url.pathname === "/" ? ADMIN_PREFIX : `${ADMIN_PREFIX}${url.pathname}`;
    const response = NextResponse.rewrite(url);
    return secure(response, true);
  }

  if (isAdminPath(url.pathname)) {
    url.pathname = "/__not-found";
    return secure(NextResponse.rewrite(url, { status: 404 }), false);
  }

  // Old product links (for example in running ads) go to the current URL, query string included.
  const slug = url.pathname.match(/^\/products\/([a-z0-9-]+)$/)?.[1];
  if (slug) {
    const current = await currentSlugFor(slug);
    if (current) {
      url.pathname = `/products/${current}`;
      // no-cache: browsers cache a 308 forever otherwise, which breaks if a slug is changed back.
      return secure(NextResponse.redirect(url, { status: 308, headers: { "Cache-Control": "no-cache" } }), false);
    }
  }

  return secure(NextResponse.next(), false);
}

export const config = {
  matcher: ["/((?!_next/).*)"],
};
