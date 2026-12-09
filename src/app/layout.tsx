import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
  axes: ["opsz", "SOFT", "WONK"],
});

const inter = Inter({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Find what to plant in your zone`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Find what to plant in your zone`,
    description: SITE_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — Find what to plant in your zone`,
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#070d09",
  colorScheme: "dark",
};

/** Glowing grid intersections on the atmosphere floor: [x cell, y cell, pulse delay s]. */
const NODES: ReadonlyArray<readonly [number, number, number]> = [
  [-3, 1, 0],
  [2, 1, 1.6],
  [0, 2, 3.1],
  [-1, 3, 0.8],
  [4, 2, 2.4],
  [-5, 3, 3.8],
  [3, 4, 1.2],
];

/**
 * Site-wide backdrop (inspo 01: a seedling in glowing soil). Fixed and
 * pointer-events-none behind all content; all styling is in globals.css
 * (.gg-atmos*). Pure CSS, server-rendered, no JS.
 */
function Atmosphere() {
  return (
    <div className="gg-atmos" aria-hidden="true">
      <div className="gg-atmos-floor">
        {NODES.map(([x, y, d]) => (
          <span
            key={`${x}:${y}`}
            className="gg-atmos-node"
            style={
              { "--x": x, "--y": y, "--d": `${d}s` } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans text-text">
        <Atmosphere />
        <Nav />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
