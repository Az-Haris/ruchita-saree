export const ADMIN_PREFIX = "/admin-app";

export function hostnameOf(host: string | null | undefined): string {
  if (!host) return "";
  try {
    return new URL(`http://${host}`).hostname.replace(/\.$/, "");
  } catch {
    return "";
  }
}

export function isAdminHost(host: string | null | undefined, adminHost = process.env.ADMIN_HOST): boolean {
  const expected = hostnameOf(adminHost);
  return expected !== "" && hostnameOf(host) === expected;
}

/** True for /admin-app and anything under it, including encoded or differently cased forms. */
export function isAdminPath(pathname: string): boolean {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // malformed escape: check the raw path
  }
  path = path.replace(/[/\\]+/g, "/").toLowerCase();
  return path === ADMIN_PREFIX || path.startsWith(`${ADMIN_PREFIX}/`);
}
