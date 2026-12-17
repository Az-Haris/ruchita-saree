import localFont from "next/font/local";

// next/font only accepts literal options, so the unicode ranges are repeated inline.

export const cormorant = localFont({
  src: "../assets/fonts/cormorant-garamond-latin-600-normal.woff2",
  weight: "600",
  display: "swap",
  variable: "--font-cormorant",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});
export const tiro = localFont({
  src: "../assets/fonts/tiro-bangla-bengali-400-normal.woff2",
  weight: "400",
  display: "swap",
  variable: "--font-tiro",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0951-0952,U+0964-0965,U+0980-09FE,U+1CD0,U+1CD2,U+1CD5-1CD6,U+1CD8,U+1CE1,U+1CEA,U+1CED,U+1CF2,U+1CF5-1CF7,U+200C-200D,U+20B9,U+25CC,U+A8F1" }],
});
export const hindLatin = localFont({
  src: [
    { path: "../assets/fonts/hind-siliguri-latin-400-normal.woff2", weight: "400" },
    { path: "../assets/fonts/hind-siliguri-latin-600-normal.woff2", weight: "600" },
  ],
  display: "swap",
  variable: "--font-hind-latin",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});
export const hindBengali = localFont({
  src: [
    { path: "../assets/fonts/hind-siliguri-bengali-400-normal.woff2", weight: "400" },
    { path: "../assets/fonts/hind-siliguri-bengali-600-normal.woff2", weight: "600" },
  ],
  display: "swap",
  variable: "--font-hind-bengali",
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0951-0952,U+0964-0965,U+0980-09FE,U+1CD0,U+1CD2,U+1CD5-1CD6,U+1CD8,U+1CE1,U+1CEA,U+1CED,U+1CF2,U+1CF5-1CF7,U+200C-200D,U+20B9,U+25CC,U+A8F1" }],
});

export const fontVariables = [cormorant, tiro, hindLatin, hindBengali].map((f) => f.variable).join(" ");
