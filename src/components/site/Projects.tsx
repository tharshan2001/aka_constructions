"use client";

import { useRef } from "react";
import { Icon } from "@/components/icons";
import { useSite } from "@/components/site/SiteProvider";
import { useContent } from "@/components/site/ContentProvider";
import { useParallax } from "@/hooks/use-parallax";

export function Projects() {
  const { projects } = useContent();
  const { openQuote, openProject } = useSite();
  const grid = useRef<HTMLDivElement>(null);
  useParallax(grid);

  return (
    <section id="projects" className="bg-charcoal py-16 lg:py-24">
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
          <button
            type="button"
            onClick={() => openQuote("Project Portfolio Inquiry")}
            className="group inline-flex min-h-[24px] items-center gap-2 py-1 text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors hover:text-brand"
          >
            Discuss your project
            <Icon
              name="arrow-right"
              className="h-4 w-4 transition-transform group-hover:translate-x-1"
            />
          </button>
        </div>

        <div
          ref={grid}
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {projects.map((project) => (
            <div key={project.id} data-parallax className="h-full">
              <button
                type="button"
                onClick={() => openProject(project)}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-charcoal-border bg-charcoal-card text-left transition-all duration-300 hover:border-brand/70"
              >
                <div className="relative h-48 overflow-hidden bg-charcoal-deep">
                  <img
                    loading="lazy"
                    decoding="async"
                    src={project.image}
                    alt={project.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <h3 className="font-display text-base font-bold text-white transition-colors group-hover:text-brand">
                    {project.title}
                  </h3>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {project.category} · {project.location}
                  </p>
                </div>
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
