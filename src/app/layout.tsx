import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { services } from "@/lib/data/services";
import { settings } from "@/lib/data/settings";
import { businessJsonLd, jsonLdHtml } from "@/lib/seo";
import { SITE_URL } from "@/lib/site-url";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: settings.seo.title,
  description: settings.seo.description,
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    siteName: settings.company.name,
    title: settings.seo.title,
    description: settings.seo.description,
    url: "./",
    locale: "en_LK",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: `${settings.company.name} logo` }],
  },
  twitter: {
    card: "summary_large_image",
    title: settings.seo.title,
    description: settings.seo.description,
    images: ["/og-image.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-screen bg-white text-slate-800 antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(businessJsonLd(settings, services))} />
        {children}
      </body>
    </html>
  );
}
