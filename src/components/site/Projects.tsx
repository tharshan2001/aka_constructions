"use client";

import { useRef } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { useSite } from "@/components/site/SiteProvider";
import { useContent } from "@/components/site/ContentProvider";
import { imageSet } from "@/lib/image-set";
import { useParallax } from "@/hooks/use-parallax";
import { projects as builtProjects } from "@/lib/data/projects";

/** Projects that have their own page. A project added in the dashboard after the last build has none yet, so it opens the pop-up instead. */
const PAGE_SLUGS = new Set(builtProjects.map((item) => item.slug));

/** How far each card drifts per pixel of scroll. Mixed signs and sizes so neighbours move against each other. */
const SPEEDS = [0.06, -0.08, 0.05, -0.06];

export function Projects() {
  const { projects } = useContent();
  const { openProject } = useSite();
  const grid = useRef<HTMLDivElement>(null);
  useParallax(grid);

  return (
    <section
      id="projects"
      className="overflow-x-clip bg-charcoal py-16 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">
              Featured Projects
            </p>
            <h2 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-4xl">
              Building Landmarks.
              <br />
              Creating Legacies.
            </h2>
          </div>
          <Link
            href="/projects/"
            className="group inline-flex min-h-[24px] items-center gap-2 py-1 text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors hover:text-brand"
          >
            View all projects
            <Icon
              name="arrow-right"
              className="h-4 w-4 transition-transform group-hover:translate-x-1"
            />
          </Link>
        </div>

        {/* Two big columns. Every second card sits lower, and each card drifts at its own speed as you scroll (useParallax). */}
        <div
          ref={grid}
          className="grid grid-cols-1 items-start gap-10 md:grid-cols-2 lg:gap-16"
        >
          {projects.map((project, index) => (
            <div
              key={project.id}
              data-parallax
              data-speed={SPEEDS[index % SPEEDS.length]}
              className={index % 2 === 1 ? "md:mt-20" : undefined}
            >
              <Wrapper
                project={project}
                onOpen={() => openProject(project)}
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-charcoal-border bg-charcoal-deep transition-colors duration-300 group-hover:border-brand/70">
                  <img
                    loading="lazy"
                    decoding="async"
                    {...imageSet(project.image)}
                    sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw"
                    alt={project.title}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute left-4 top-4 rounded border border-brand/40 bg-charcoal-deep/85 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-brand backdrop-blur-md">
                    {project.category}
                  </span>
                </div>
                <div className="mt-5 flex items-baseline justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl font-semibold text-white transition-colors group-hover:text-brand sm:text-3xl">
                      {project.title}
                    </h3>
                    <p className="mt-1 font-mono text-xs uppercase text-slate-400">
                      {[project.area, project.timeline, project.location]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs uppercase tracking-[0.16em] text-brand">
                    View →
                  </span>
                </div>
              </Wrapper>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

type Item = ReturnType<typeof useContent>["projects"][number];

/** A link to the project's page when it has one, otherwise a button that opens the pop-up. */
function Wrapper({ project, onOpen, children }: { project: Item; onOpen: () => void; children: React.ReactNode }) {
  const cls = "group block w-full text-left";
  if (project.slug && PAGE_SLUGS.has(project.slug)) {
    return (
      <Link href={`/projects/${project.slug}/`} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onOpen} className={cls}>
      {children}
    </button>
  );
}
