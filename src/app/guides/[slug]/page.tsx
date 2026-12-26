import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InfoPage, LinkRow } from "@/components/site/InfoPage";
import { guides } from "@/lib/data/guides";
import { servicePages } from "@/lib/data/service-pages";
import { settings } from "@/lib/data/settings";
import { faqJsonLd, jsonLdHtml, guideJsonLd } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map((page) => ({ slug: page.slug }));
}

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = guides.find((item) => item.slug === slug);
  if (!page) return {};
  const title = `${page.title} | ${settings.company.name}`;
  const { description } = page;
  return {
    title,
    description,
    alternates: { canonical: "./" },
    openGraph: { type: "article", siteName: settings.company.name, title, description, url: "./", images: ["/og-image.png"] },
    twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] },
  };
}

export default async function GuidePage({ params }: PageProps) {
  const { slug } = await params;
  const page = guides.find((item) => item.slug === slug);
  if (!page) notFound();

  const checked = new Date(`${page.checked}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(guideJsonLd(page, settings.company.name))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(faqJsonLd(page.faq))} />
      <InfoPage
        page={page}
        quote={`Guide: ${page.name}`}
        note={
          page.source && (
            <p className="text-sm text-slate-400">
              Source:{" "}
              <a href={page.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline underline-offset-4">
                {page.source.name}
              </a>
              , checked {checked}.
            </p>
          )
        }
      >
        <div className="space-y-6">
          <LinkRow label="More guides" links={guides.filter((item) => item.slug !== slug).map((item) => ({ name: item.name, href: `/guides/${item.slug}/` }))} />
          <LinkRow label="What we do" links={servicePages.map((item) => ({ name: item.name, href: `/services/${item.slug}/` }))} />
        </div>
      </InfoPage>
    </>
  );
}
