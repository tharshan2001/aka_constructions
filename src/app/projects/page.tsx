import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { QuoteButton } from "@/components/site/QuoteButton";
import { SiteProvider } from "@/components/site/SiteProvider";
import { projects } from "@/lib/data/projects";
import { settings } from "@/lib/data/settings";

export const metadata: Metadata = {
  title: `Projects | ${settings.company.name}`,
  description: `Residential, commercial and industrial projects delivered by ${settings.company.name}.`,
  alternates: { canonical: "./" },
};

export default function ProjectsPage() {
  const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;

  return (
    <div className="site-root min-h-screen bg-charcoal">
      <SiteProvider>
        <header className="border-b border-charcoal-border bg-charcoal-deep">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <Link href="/" aria-label={`${settings.company.name} home`}>
              <Logo />
            </Link>
            <Link href="/" className="text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors hover:text-brand">
              ← Home
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
          <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">Our work</p>
          <h1 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-5xl">All projects</h1>

          <ul className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <li key={project.slug}>
                <Link href={`/projects/${project.slug}/`} className="group block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-charcoal-border bg-charcoal-deep transition-colors group-hover:border-brand/70">
                    <img src={project.image} alt={project.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <span className="absolute left-4 top-4 rounded border border-brand/40 bg-charcoal-deep/85 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-brand">
                      {project.category}
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-xl font-semibold text-white transition-colors group-hover:text-brand">{project.title}</h2>
                  <p className="mt-1 font-mono text-xs uppercase text-slate-400">
                    {[project.area, project.timeline, project.location].filter(Boolean).join(" • ")}
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-14">
            <QuoteButton prefill="Project Portfolio Inquiry">Discuss your project</QuoteButton>
          </div>
        </main>
        <Footer base={base} />
      </SiteProvider>
    </div>
  );
}
