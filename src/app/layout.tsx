import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { SITE } from "@/lib/site";
import { getGeneralSettings } from "@/lib/settings";
import "./globals.css";
import "./blocks.css";

// Warm, friendly consumer pairing: Bricolage Grotesque for headings, Figtree for text.
const display = Bricolage_Grotesque({ variable: "--font-display-face", subsets: ["latin"], weight: ["600"] });
const text = Figtree({ variable: "--font-text", subsets: ["latin"], weight: ["400", "500", "600"] });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: SITE.themeColor,
};

export async function generateMetadata(): Promise<Metadata> {
  const g = await getGeneralSettings();
  return {
    metadataBase: new URL(SITE.url),
    title: { default: `${g.siteTitle} | ${g.tagline}`, template: `%s | ${g.siteTitle}` },
    description:
      "Easy vegan and plant-based recipes, soups, salads, smoothies and beginner guides to eating more plants.",
    applicationName: g.siteTitle,
    appleWebApp: { title: g.siteTitle, statusBarStyle: "default" },
    openGraph: { siteName: g.siteTitle, type: "website", locale: "en_US", images: [SITE.ogImage] },
    twitter: { card: "summary_large_image", images: [SITE.ogImage] },
    ...(g.discourageSearch ? { robots: { index: false, follow: false } } : {}),
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${text.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
