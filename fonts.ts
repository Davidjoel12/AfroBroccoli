import localFont from "next/font/local";

// Fuentes auto-hospedadas para que el build no dependa de Google Fonts.
// Los archivos están en /fonts y se descargaron de Google Fonts (subset latin).
export const caveat = localFont({
  src: "./fonts/caveat-latin.woff2",
  variable: "--font-caveat",
  weight: "400 700",
  display: "swap",
  preload: false,
});

export const dancingScript = localFont({
  src: "./fonts/dancing-script-latin.woff2",
  variable: "--font-dancing",
  weight: "400 700",
  display: "swap",
  preload: false,
});

export const pacifico = localFont({
  src: "./fonts/pacifico-latin.woff2",
  variable: "--font-pacifico",
  weight: "400",
  display: "swap",
  preload: false,
});

export const satisfy = localFont({
  src: "./fonts/satisfy-latin.woff2",
  variable: "--font-satisfy",
  weight: "400",
  display: "swap",
  preload: false,
});

export const kaushanScript = localFont({
  src: "./fonts/kaushan-script-latin.woff2",
  variable: "--font-kaushan",
  weight: "400",
  display: "swap",
  preload: false,
});

export const greatVibes = localFont({
  src: "./fonts/great-vibes-latin.woff2",
  variable: "--font-great-vibes",
  weight: "400",
  display: "swap",
  preload: false,
});

export const alexBrush = localFont({
  src: "./fonts/alex-brush-latin.woff2",
  variable: "--font-alex-brush",
  weight: "400",
  display: "swap",
  preload: false,
});

// Tipografia sans: todo el contenido (formularios, tablas, cuerpo)
export const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
  preload: true,
});
