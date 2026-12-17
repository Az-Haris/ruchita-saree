import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Public pages use classic static rendering with on-demand revalidation.
  cacheComponents: false,
  poweredByHeader: false,
  images: { loader: "custom", loaderFile: "./lib/image-loader.ts" },
  allowedDevOrigins: ["admin.localhost"],
  turbopack: { root: __dirname },
};

export default nextConfig;
