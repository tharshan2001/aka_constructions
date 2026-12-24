import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { QuoteButton } from "@/components/site/QuoteButton";
import { SiteProvider } from "@/components/site/SiteProvider";
import { projects } from "@/lib/data/projects";
import { settings } from "@/lib/data/settings";

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) return {};
  return {
    title: `${project.title} | ${settings.company.name}`,
    description: project.description,
    alternates: { canonical: "./" },
    openGraph: { type: "article", title: project.title, description: project.description, url: "./", images: [project.image] },
    twitter: { card: "summary_large_image", title: project.title, description: project.description, images: [project.image] },
  };
}

export default async function ProjectPage({ params }: PageProps) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) notFound();

  const facts: [string, string][] = (
    [
      ["Built-Up Area", project.area],
      ["Timeline", project.timeline],
      ["Completion", project.year],
      ["Client", project.client],
      ["Contract", project.contractType],
      ["Team", project.teamSize],
    ] as [string, string | undefined][]
  ).filter((fact): fact is [string, string] => !!fact[1]);
  const others = projects.filter((item) => item.slug !== project.slug).slice(0, 3);
  const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;

  return (
    <div className="site-root min-h-screen bg-white">
      <SiteProvider>
        <header className="border-b border-charcoal-border bg-charcoal-deep">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <Link href="/" aria-label={`${settings.company.name} home`}>
              <Logo />
            </Link>
            <Link
              href="/projects/"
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
            <dl className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm sm:grid-cols-3 lg:grid-cols-6">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs uppercase tracking-wider text-slate-500">{label}</dt>
                  <dd className="mt-1 font-semibold text-charcoal">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-10 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
              <div>
                <h2 className="font-display text-xl font-extrabold text-charcoal">Overview</h2>
                <p className="mt-3 text-base leading-relaxed text-slate-700">{project.description}</p>
                {project.overview && <p className="mt-4 text-base leading-relaxed text-slate-700">{project.overview}</p>}
              </div>
              {project.scope && project.scope.length > 0 && (
                <div>
                  <h2 className="font-display text-xl font-extrabold text-charcoal">Scope of work</h2>
                  <ul className="mt-3 space-y-2.5 text-sm text-slate-700">
                    {project.scope.map((item) => (
                      <li key={item} className="flex gap-3">
                        <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {(project.challenge || project.result) && (
              <div className="mt-12 grid gap-6 md:grid-cols-2">
                {project.challenge && (
                  <div className="rounded-xl border border-slate-200 p-6">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">The challenge</p>
                    <p className="mt-3 text-base leading-relaxed text-slate-700">{project.challenge}</p>
                  </div>
                )}
                {project.result && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-6">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">The result</p>
                    <p className="mt-3 text-base leading-relaxed text-slate-700">{project.result}</p>
                  </div>
                )}
              </div>
            )}

            {project.milestones && project.milestones.length > 0 && (
              <div className="mt-14">
                <h2 className="font-display text-xl font-extrabold text-charcoal">Build timeline</h2>
                <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
                  {project.milestones.map((step, index) => (
                    <li key={`${step.title}-${index}`} className="border-t-2 border-brand pt-3">
                      {step.date && <p className="font-mono text-xs uppercase tracking-wider text-slate-500">{step.date}</p>}
                      <p className="mt-1 font-semibold text-charcoal">{step.title}</p>
                      {step.detail && <p className="mt-1 text-sm text-slate-600">{step.detail}</p>}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {project.quote && (
              <figure className="mt-14 rounded-xl bg-charcoal-deep p-8 sm:p-10">
                <blockquote className="font-display text-xl font-semibold leading-snug text-white sm:text-2xl">
                  “{project.quote}”
                </blockquote>
                {project.quoteBy && (
                  <figcaption className="mt-4 text-sm font-bold uppercase tracking-wider text-brand">{project.quoteBy}</figcaption>
                )}
              </figure>
            )}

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
