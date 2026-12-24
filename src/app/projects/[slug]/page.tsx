import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentProvider } from "@/components/site/ContentProvider";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { ProjectDetail } from "@/components/site/ProjectDetail";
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

  const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;

  return (
    <div className="site-root min-h-screen bg-white">
      <ContentProvider>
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
            <ProjectDetail id={project.id} />
          </main>
          <Footer base={base} />
        </SiteProvider>
      </ContentProvider>
    </div>
  );
}
