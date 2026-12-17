import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_PREFIX, isAdminHost, isAdminPath } from "./lib/hosts";

export function proxy(request: NextRequest) {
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/).*)"],
};
