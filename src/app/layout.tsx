import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { services } from "@/lib/data/services";
import { settings } from "@/lib/data/settings";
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

const profiles = Object.values(settings.footer.social).filter(Boolean);

/** What Google reads to understand the business. Only facts that are also on the site. */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "GeneralContractor",
  "@id": `${SITE_URL}/#business`,
  name: settings.company.name,
  description: settings.seo.description,
  url: SITE_URL,
  logo: `${SITE_URL}/logo-full.png`,
  image: `${SITE_URL}/og-image.png`,
  telephone: settings.company.phoneHref.replace("tel:", ""),
  email: settings.company.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: settings.company.address[0].replace(/,$/, ""),
    addressLocality: "Colombo",
    postalCode: "01100",
    addressCountry: "LK",
  },
  openingHours: "Mo-Sa 09:00-18:00",
  areaServed: { "@type": "Country", name: "Sri Lanka" },
  ...(settings.googleReviews.profileUrl && { hasMap: settings.googleReviews.profileUrl }),
  ...(profiles.length > 0 && { sameAs: profiles }),
  makesOffer: services.map((service) => ({
    "@type": "Offer",
    itemOffered: { "@type": "Service", name: service.title, description: service.description },
  })),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-screen bg-white text-slate-800 antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        {children}
      </body>
    </html>
  );
}
