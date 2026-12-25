import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentProvider } from "@/components/site/ContentProvider";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { QuoteButton } from "@/components/site/QuoteButton";
import { SiteProvider } from "@/components/site/SiteProvider";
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

  const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;
  const others = servicePages.filter((item) => item.slug !== slug);

  return (
    <div className="site-root min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(servicePageJsonLd(page, settings.company.name))} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(faqJsonLd(page.faq))} />
      <ContentProvider>
        <SiteProvider>
          <header className="border-b border-charcoal-border bg-charcoal-deep">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
              <Link href="/" aria-label={`${settings.company.name} home`}>
                <Logo />
              </Link>
              <Link href="/" className="inline-flex min-h-11 items-center text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors hover:text-brand">
                ← Home
              </Link>
            </div>
          </header>

          <main>
            <div className="bg-charcoal">
              <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
                <h1 className="max-w-3xl text-balance font-display text-3xl font-extrabold leading-tight text-white sm:text-5xl">{page.heading}</h1>
                <div className="mt-5 max-w-[65ch] space-y-3 text-base leading-relaxed text-slate-300">
                  {page.intro.map((text) => (
                    <p key={text}>{text}</p>
                  ))}
                </div>
                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <QuoteButton prefill={page.quote}>Get a free quote</QuoteButton>
                  <a href={settings.company.phoneHref} className="inline-flex min-h-11 items-center font-bold text-white underline-offset-4 hover:underline">
                    Call {settings.company.phone}
                  </a>
                </div>
              </div>
            </div>

            <div className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6 lg:space-y-20 lg:px-8 lg:py-20">
              {page.sections.map((section) => (
                <section key={section.heading} className="grid gap-6 lg:grid-cols-12 lg:gap-12">
                  <div className="lg:col-span-4">
                    <h2 className="text-balance font-display text-2xl font-extrabold leading-tight text-charcoal sm:text-3xl">{section.heading}</h2>
                    {section.body && <p className="mt-3 leading-relaxed text-slate-600">{section.body}</p>}
                  </div>
                  <dl className="border-t border-slate-200 lg:col-span-8">
                    {section.points.map((point) => (
                      <div key={point.title} className="gap-6 border-b border-slate-200 py-4 sm:grid sm:grid-cols-5">
                        <dt className="font-display font-bold text-charcoal sm:col-span-2">{point.title}</dt>
                        <dd className="mt-1 leading-relaxed text-slate-600 sm:col-span-3 sm:mt-0">{point.text}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}

              <section className="grid gap-6 lg:grid-cols-12 lg:gap-12">
                <h2 className="font-display text-2xl font-extrabold leading-tight text-charcoal sm:text-3xl lg:col-span-4">Common questions</h2>
                <div className="space-y-7 lg:col-span-8">
                  {page.faq.map((item) => (
                    <div key={item.question}>
                      <h3 className="font-display font-bold text-charcoal">{item.question}</h3>
                      <p className="mt-1.5 max-w-[68ch] leading-relaxed text-slate-600">{item.answer}</p>
                    </div>
                  ))}
                </div>
              </section>

              <nav aria-label="Other services" className="flex flex-wrap items-center gap-x-7 gap-y-1 border-t border-slate-200 pt-6">
                <span className="text-slate-600">We also do:</span>
                {others.map((item) => (
                  <Link key={item.slug} href={`/services/${item.slug}/`} className="inline-flex min-h-11 items-center font-bold text-brand-ink underline-offset-4 hover:underline">
                    {item.name}
                  </Link>
                ))}
                <Link href="/projects/" className="inline-flex min-h-11 items-center font-bold text-brand-ink underline-offset-4 hover:underline">
                  See our projects
                </Link>
              </nav>
            </div>
          </main>
          <Footer base={base} />
        </SiteProvider>
      </ContentProvider>
    </div>
  );
}
