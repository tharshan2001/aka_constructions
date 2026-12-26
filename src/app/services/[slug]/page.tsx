import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InfoPage, LinkRow } from "@/components/site/InfoPage";
import { guides } from "@/lib/data/guides";
import { servicePages } from "@/lib/data/service-pages";
import { settings } from "@/lib/data/settings";
import { faqJsonLd, jsonLdHtml, servicePageJsonLd } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return servicePages.map((page) => ({ slug: page.slug }));
}

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = servicePages.find((item) => item.slug === slug);
  if (!page) return {};
  const title = `${page.title} | ${settings.company.name}`;
  const { description } = page;
  return {
    title,
    description,
    alternates: { canonical: "./" },
    openGraph: { type: "website", siteName: settings.company.name, title, description, url: "./", images: ["/og-image.png"] },
    twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] },
  };
}

export default async function ServicePageRoute({ params }: PageProps) {
  const { slug } = await params;
  const page = servicePages.find((item) => item.slug === slug);
  if (!page) notFound();

  const others = servicePages.filter((item) => item.slug !== slug);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(servicePageJsonLd(page, settings.company.name))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(faqJsonLd(page.faq))} />
      <InfoPage page={page} quote={page.quote}>
        <div className="space-y-6">
          <LinkRow label="Guides" links={guides.map((guide) => ({ name: guide.name, href: `/guides/${guide.slug}/` }))} />
          <LinkRow label="We also do" links={[...others.map((item) => ({ name: item.name, href: `/services/${item.slug}/` })), { name: "See our projects", href: "/projects/" }]} />
        </div>
      </InfoPage>
    </>
  );
}
