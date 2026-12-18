import type { Metadata, Viewport } from "next";
import { fontVariables } from "@/lib/fonts";
import { siteUrl } from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = { metadataBase: new URL(siteUrl()) };

export const viewport: Viewport = { themeColor: "#FAF6EF" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
