"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { useContent } from "@/components/site/ContentProvider";
import { imageSet } from "@/lib/image-set";
import { ProjectLink } from "@/components/site/ProjectLink";

/** What fits on one screen. The rest are one press away, on the "View all projects" page. */
const FEATURED = 4;

export function Projects() {
  const { projects } = useContent();

  return (
    <section id="projects" className="screen section-pad bg-charcoal">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-end justify-between gap-4 lg:mb-7">
          <div>
            <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">
              Featured Projects
            </p>
            <h2 className="font-display text-2xl font-extrabold leading-tight text-white sm:text-4xl">
              Building Landmarks.
              <br />
              Creating Legacies.
            </h2>
          </div>
          <Link
            href="/projects/"
            className="group inline-flex min-h-[24px] shrink-0 items-center gap-2 py-1 text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors hover:text-brand"
          >
            View all<span className="hidden sm:inline"> projects</span>
            <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        {/* --photo: two rows of photos share the height left under the heading. */}
        <div className="grid grid-cols-1 gap-3 [--photo:clamp(8.5rem,calc(44svh-8.5rem),15rem)] md:grid-cols-2 lg:gap-6">
          {projects.slice(0, FEATURED).map((project) => (
            <ProjectLink
              key={project.id}
              project={project}
              className="group flex overflow-hidden rounded-xl border border-charcoal-border bg-charcoal-card text-left transition-colors duration-300 hover:border-brand/70"
            >
              {/* The whole photo is always shown. A blurred copy fills the sides when it is taller than the frame. */}
              <div className="relative aspect-[4/3] w-[42%] shrink-0 self-center overflow-hidden bg-charcoal-deep lg:aspect-auto lg:h-[var(--photo)] lg:w-[min(58%,calc(var(--photo)*1.5))]">
                <img
                  loading="lazy"
                  decoding="async"
                  {...imageSet(project.image)}
                  sizes="(min-width: 1024px) 28vw, 42vw"
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl"
                />
                <img
                  loading="lazy"
                  decoding="async"
                  {...imageSet(project.image)}
                  sizes="(min-width: 1024px) 28vw, 42vw"
                  alt={project.title}
                  className="relative h-full w-full object-contain"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-2 lg:gap-2 lg:px-5">
                <span className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-brand">{project.category}</span>
                <h3 className="font-display text-base font-semibold leading-tight text-white transition-colors group-hover:text-brand lg:text-xl">
                  {project.title}
                </h3>
                <p className="text-xs leading-snug text-slate-400">
                  {[project.area, project.timeline, project.location].filter(Boolean).join(" • ")}
                </p>
                <span className="mt-2 hidden text-xs font-bold uppercase tracking-wider text-brand lg:block">View project →</span>
              </div>
            </ProjectLink>
          ))}
        </div>
      </div>
    </section>
  );
}
