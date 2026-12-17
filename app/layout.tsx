import type { Viewport } from "next";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

export const viewport: Viewport = { themeColor: "#FAF6EF" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
