"use client";

import { ProjectLink } from "@/components/site/ProjectLink";
import { useContent } from "@/components/site/ContentProvider";
import { imageSet } from "@/lib/image-set";

/** Every project, including ones added in the dashboard since the last build. */
export function ProjectList() {
  const { projects } = useContent();
  return (
    <ul className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectLink project={project} className="group block">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-charcoal-border bg-charcoal-deep transition-colors group-hover:border-brand/70">
              <img {...imageSet(project.image)} sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw" alt={project.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              <span className="absolute left-4 top-4 rounded border border-brand/40 bg-charcoal-deep/85 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-brand">
                {project.category}
              </span>
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-white transition-colors group-hover:text-brand">{project.title}</h2>
            <p className="mt-1 font-mono text-xs uppercase text-slate-400">
              {[project.area, project.timeline, project.location].filter(Boolean).join(" • ")}
            </p>
          </ProjectLink>
        </li>
      ))}
    </ul>
  );
}
