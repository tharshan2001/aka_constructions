import type { Metadata } from "next";
import Link from "next/link";
import { ContentProvider } from "@/components/site/ContentProvider";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { ProjectList } from "@/components/site/ProjectList";
import { QuoteButton } from "@/components/site/QuoteButton";
import { SiteProvider } from "@/components/site/SiteProvider";
import { settings } from "@/lib/data/settings";

const title = `Projects | ${settings.company.name}`;
const description = `Residential, commercial and industrial projects by ${settings.company.name}, a construction company in Colombo, Sri Lanka.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: settings.company.name, title, description, url: "./", images: ["/og-image.png"] },
};

export default function ProjectsPage() {
  const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;

  return (
    <div className="site-root min-h-screen bg-charcoal">
      <ContentProvider>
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

            <ProjectList />

            <div className="mt-14">
              <QuoteButton prefill="Project Portfolio Inquiry">Discuss your project</QuoteButton>
            </div>
          </main>
          <Footer base={base} />
        </SiteProvider>
      </ContentProvider>
    </div>
  );
}
