import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { QuoteButton } from "@/components/site/QuoteButton";
import { SiteProvider } from "@/components/site/SiteProvider";
import { projects } from "@/lib/data/projects";
import { settings } from "@/lib/data/settings";
import { absoluteUrl, jsonLdHtml, projectJsonLd, shorten } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) return {};
  const title = `${project.title}, ${project.location}`;
  const description = shorten(project.description);
  const images = [absoluteUrl(project.image)];
  return {
    title: `${title} | ${settings.company.name}`,
    description,
    alternates: { canonical: "./" },
    openGraph: { type: "article", siteName: settings.company.name, title, description, url: "./", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function ProjectPage({ params }: PageProps) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) notFound();

  const others = projects.filter((item) => item.slug !== project.slug).slice(0, 3);
  const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;

  return (
    <div className="site-root min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(projectJsonLd(project, settings.company.name))} />
      <SiteProvider>
        <header className="border-b border-charcoal-border bg-charcoal-deep">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <Link href="/" aria-label={`${settings.company.name} home`}>
              <Logo />
            </Link>
            <Link
              href="/#projects"
              className="text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors hover:text-brand"
            >
              ← All projects
            </Link>
          </div>
        </header>

        <main>
          <section className="relative h-[320px] bg-charcoal-deep sm:h-[420px]">
            <img src={project.image} alt={project.title} className="h-full w-full object-cover opacity-80" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-charcoal-deep to-transparent px-4 pb-8 pt-24 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-7xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">
                  {project.category} · {project.location}
                </p>
                <h1 className="mt-2 font-display text-3xl font-extrabold text-white sm:text-5xl">
                  {project.title}
                </h1>
              </div>
            </div>
          </section>

          <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <dl className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-500">Built-Up Area</dt>
                <dd className="mt-1 font-semibold text-charcoal">{project.area}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-500">Timeline</dt>
                <dd className="mt-1 font-semibold text-charcoal">{project.timeline}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-500">Completion</dt>
                <dd className="mt-1 font-semibold text-charcoal">{project.year}</dd>
              </div>
            </dl>

            <p className="mt-8 max-w-3xl text-base leading-relaxed text-slate-700">{project.description}</p>

            {project.gallery.length > 0 && (
              <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {project.gallery.map((src, index) => (
                  <img
                    key={src}
                    src={src}
                    alt={`${project.title} — photo ${index + 1}`}
                    loading="lazy"
                    className="h-60 w-full rounded-xl object-cover"
                  />
                ))}
              </div>
            )}

            <div className="mt-10">
              <QuoteButton prefill={`${project.title} (Similar Project)`}>Request a Similar Project</QuoteButton>
            </div>

            {others.length > 0 && (
              <div className="mt-16 border-t border-slate-200 pt-10">
                <h2 className="font-display text-xl font-extrabold text-charcoal">More projects</h2>
                <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {others.map((item) => (
                    <li key={item.slug}>
                      <Link
                        href={`/projects/${item.slug}/`}
                        className="group block overflow-hidden rounded-xl border border-slate-200 transition-colors hover:border-brand"
                      >
                        <img src={item.image} alt="" className="h-36 w-full object-cover" />
                        <span className="block p-3 text-sm font-bold text-charcoal group-hover:text-brand-ink">
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </main>
        <Footer base={base} />
      </SiteProvider>
    </div>
  );
}
