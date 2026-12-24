"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useSite } from "@/components/site/SiteProvider";
import { projects as builtProjects, type Project } from "@/lib/data/projects";

/** Page address by project id, fixed when the site is built. Matching on id keeps links working after a project is renamed. */
const PAGES = new Map(builtProjects.map((item) => [item.id, `/projects/${item.slug}/`]));

/** Opens the project's own page. A project added in the dashboard since the last build has none yet, so it opens the pop-up. */
export function ProjectLink({ project, className, children }: { project: Project; className: string; children: ReactNode }) {
  const { openProject } = useSite();
  const page = PAGES.get(project.id);
  if (page) {
    return (
      <Link href={page} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => openProject(project)} className={`${className} w-full text-left`}>
      {children}
    </button>
  );
}
