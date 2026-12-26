import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContentProvider } from "@/components/site/ContentProvider";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { ProjectDetail } from "@/components/site/ProjectDetail";
import { SiteProvider } from "@/components/site/SiteProvider";
import { isSampleProject, projects } from "@/lib/data/projects";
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
    ...(isSampleProject(project) && { robots: { index: false, follow: true } }),
    openGraph: { type: "article", siteName: settings.company.name, title, description, url: "./", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function ProjectPage({ params }: PageProps) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug);
  if (!project) notFound();

  const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;

  return (
    <div className="site-root min-h-screen bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(projectJsonLd(project, settings.company.name))} />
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
