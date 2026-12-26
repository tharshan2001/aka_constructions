import type { FaqItem } from "@/lib/data/faq";
import { COMPANY_NUMBER, LEGAL_NAME } from "@/lib/data/legal";
import type { Guide } from "@/lib/data/guides";
import type { Project } from "@/lib/data/projects";
import type { ServicePage } from "@/lib/data/service-pages";
import type { Service } from "@/lib/data/services";
import type { Settings } from "@/lib/data/settings";
import { SITE_URL } from "@/lib/site-url";

/** Puts data in a script tag safely: a "<" in saved text can never close the tag. */
export const jsonLdHtml = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });

export const absoluteUrl = (path: string) => new URL(path, `${SITE_URL}/`).href;

/** Search results cut long descriptions, so end at a whole word. */
export function shorten(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[.,;:\s]+$/, "")}…`;
}

const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];
const day = (name: string) => {
  const found = DAYS.find((item) => name.toLowerCase().startsWith(item));
  return found ? found[0].toUpperCase() + found[1] : null;
};
const clock = (hour: string, minute: string | undefined, half: string) =>
  `${String((Number(hour) % 12) + (half.toLowerCase() === "pm" ? 12 : 0)).padStart(2, "0")}:${minute ?? "00"}`;

/** "Mon - Sat: 9:00 AM - 6:00 PM" becomes "Mo-Sa 09:00-18:00". Anything else gives null, and is left out. */
export function openingHours(text: string): string | null {
  const m = /^\s*([a-z]+)\s*[-–]\s*([a-z]+)\s*:?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*[-–]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*$/i.exec(text);
  const from = m && day(m[1]);
  const to = m && day(m[2]);
  return m && from && to ? `${from}-${to} ${clock(m[3], m[4], m[5])}-${clock(m[6], m[7], m[8])}` : null;
}

/** The last address line is "City, Country". Colombo districts also give the postcode: Colombo 11 is 01100. */
export function postalAddress(lines: string[]) {
  const city = (lines.length > 1 ? lines[lines.length - 1] : "").split(",")[0].trim();
  const district = /^colombo\s+(\d{1,2})$/i.exec(city);
  return {
    "@type": "PostalAddress",
    streetAddress: (lines.length > 1 ? lines.slice(0, -1) : lines).join(" ").replace(/,\s*$/, ""),
    ...(city && { addressLocality: district ? "Colombo" : city }),
    ...(district && { postalCode: `0${district[1].padStart(2, "0")}00` }),
    addressCountry: "LK",
  };
}

/** A full Google Maps address holds the pin as "!3d<latitude>!4d<longitude>". Short share links do not, and give null. */
export function mapPin(link: string) {
  const m = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(link);
  return m && { "@type": "GeoCoordinates", latitude: Number(m[1]), longitude: Number(m[2]) };
}

/** The same business under the names on its Google Business Profile and its Instagram page. Many companies abroad are also called AKA. */
const OTHER_NAMES = ["AKA Construction (PVT LTD)", "AKA Constructions (PVT LTD)"];
const INSTAGRAM = "https://www.instagram.com/aka_constructions_group/";

/** The name Google shows above the page title in its results. */
export const websiteJsonLd = (settings: Settings) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: settings.company.name,
  alternateName: [...OTHER_NAMES, new URL(SITE_URL).hostname],
  url: `${SITE_URL}/`,
  inLanguage: "en-LK",
  publisher: { "@id": `${SITE_URL}/#business` },
});

/** What Google reads to understand the business. Only facts that are also on the site. */
export function businessJsonLd(settings: Settings, services: Service[]) {
  const profiles = Object.values(settings.footer.social).filter(Boolean);
  if (!settings.footer.social.instagram) profiles.push(INSTAGRAM);
  const address = postalAddress(settings.company.address);
  const hours = openingHours(settings.company.hours);
  const geo = mapPin(settings.googleReviews.profileUrl);
  return {
    "@context": "https://schema.org",
    "@type": "GeneralContractor",
    "@id": `${SITE_URL}/#business`,
    name: settings.company.name,
    legalName: LEGAL_NAME,
    alternateName: OTHER_NAMES,
    identifier: { "@type": "PropertyValue", name: "Sri Lanka company registration number", value: COMPANY_NUMBER },
    disambiguatingDescription: `Construction company in ${address.addressLocality ?? "Colombo"}, Sri Lanka`,
    ...(settings.company.tagline && { slogan: settings.company.tagline }),
    description: settings.seo.description,
    url: SITE_URL,
    logo: `${SITE_URL}/logo-full.png`,
    image: `${SITE_URL}/og-image.png`,
    telephone: settings.company.phoneHref.replace("tel:", ""),
    email: settings.company.email,
    address,
    ...(hours && { openingHours: hours }),
    ...(geo && { geo }),
    areaServed: { "@type": "Country", name: "Sri Lanka" },
    ...(settings.googleReviews.profileUrl && { hasMap: settings.googleReviews.profileUrl }),
    sameAs: profiles,
    makesOffer: services.map((service) => ({
      "@type": "Offer",
      itemOffered: { "@type": "Service", name: service.title, description: service.description },
    })),
  };
}

/** The same questions and answers visitors see. */
export const faqJsonLd = (items: FaqItem[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
});

export const projectJsonLd = (project: Project, companyName: string) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: companyName, item: `${SITE_URL}/` },
    { "@type": "ListItem", position: 2, name: "Projects", item: `${SITE_URL}/projects/` },
    { "@type": "ListItem", position: 3, name: project.title, item: `${SITE_URL}/projects/${project.slug}/` },
  ],
});

export const servicePageJsonLd = (page: ServicePage, companyName: string) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Service",
      name: page.heading,
      serviceType: page.name,
      description: page.description,
      url: `${SITE_URL}/services/${page.slug}/`,
      areaServed: { "@type": "City", name: "Colombo" },
      provider: { "@type": "GeneralContractor", "@id": `${SITE_URL}/#business`, name: companyName, url: `${SITE_URL}/` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: companyName, item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: page.title, item: `${SITE_URL}/services/${page.slug}/` },
      ],
    },
  ],
});

export const guideJsonLd = (guide: Guide, companyName: string) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Article",
      headline: guide.heading,
      description: guide.description,
      url: `${SITE_URL}/guides/${guide.slug}/`,
      image: `${SITE_URL}/og-image.png`,
      dateModified: guide.checked,
      inLanguage: "en-LK",
      author: { "@type": "Organization", "@id": `${SITE_URL}/#business`, name: companyName, url: `${SITE_URL}/` },
      publisher: { "@id": `${SITE_URL}/#business` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: companyName, item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: guide.name, item: `${SITE_URL}/guides/${guide.slug}/` },
      ],
    },
  ],
});
