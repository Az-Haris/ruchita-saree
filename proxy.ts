import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_PREFIX, isAdminHost, isAdminPath } from "./lib/hosts";
import { currentSlugFor } from "./lib/slug-redirect";

export async function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();

  if (isAdminHost(request.headers.get("host"))) {
    url.pathname = url.pathname === "/" ? ADMIN_PREFIX : `${ADMIN_PREFIX}${url.pathname}`;
    const response = NextResponse.rewrite(url);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  if (isAdminPath(url.pathname)) {
    url.pathname = "/__not-found";
    return NextResponse.rewrite(url, { status: 404 });
  }

  // Old product links (for example in running ads) go to the current URL, query string included.
  const slug = url.pathname.match(/^\/products\/([a-z0-9-]+)$/)?.[1];
  if (slug) {
    const current = await currentSlugFor(slug);
    if (current) {
      url.pathname = `/products/${current}`;
      // no-cache: browsers cache a 308 forever otherwise, which breaks if a slug is changed back.
      return NextResponse.redirect(url, { status: 308, headers: { "Cache-Control": "no-cache" } });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/).*)"],
};
