import { describe, expect, it } from "vitest";
import { isAdminHost, isAdminPath } from "@/lib/hosts";

describe("isAdminHost", () => {
  it.each(["admin.localhost:3000", "admin.localhost", "ADMIN.localhost:3000", "admin.localhost.:3000"])("accepts %s", (h) =>
    expect(isAdminHost(h, "admin.localhost:3000")).toBe(true),
  );
  it.each(["localhost:3000", "evil-admin.localhost", "admin.localhost.evil.com", "", null])("rejects %s", (h) =>
    expect(isAdminHost(h, "admin.localhost:3000")).toBe(false),
  );
  it("rejects everything when ADMIN_HOST is unset", () => {
    expect(isAdminHost("admin.localhost", "")).toBe(false);
  });
});

describe("isAdminPath", () => {
  it.each(["/admin-app", "/admin-app/", "/admin-app/login", "/Admin-App", "/%61dmin-app/login", "//admin-app"])("blocks %s", (p) =>
    expect(isAdminPath(p)).toBe(true),
  );
  it.each(["/", "/products", "/admin-application", "/products/admin-app"])("allows %s", (p) =>
    expect(isAdminPath(p)).toBe(false),
  );
});
