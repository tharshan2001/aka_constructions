"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { buildFaq, faq, type FaqItem } from "@/lib/data/faq";
import { buildProcessSteps, processSteps, type ProcessStep } from "@/lib/data/process";
import { buildProjects, projects, type Project } from "@/lib/data/projects";
import { buildServices, services, type Service } from "@/lib/data/services";
import { buildSettings, settings, type Settings } from "@/lib/data/settings";
import { buildStats, stats, type Stat } from "@/lib/data/stats";
import { buildTestimonials, testimonials, type Testimonial } from "@/lib/data/testimonials";

export type Content = {
  settings: Settings;
  services: Service[];
  projects: Project[];
  testimonials: Testimonial[];
  stats: Stat[];
  processSteps: ProcessStep[];
  faq: FaqItem[];
};

/** What the page was built with. It is the first paint, and what stays if the live copy cannot be fetched. */
const BUILT: Content = { settings, services, projects, testimonials, stats, processSteps, faq };

export const ContentContext = createContext<Content>(BUILT);

/** The website's content: the saved copy from the database once it has loaded, the built copy until then. */
export const useContent = () => useContext(ContentContext);

const CACHE_KEY = "aka-content-v1";
const hasItems = (value: unknown): value is { items: unknown[] } => !!value && Array.isArray((value as { items?: unknown }).items);

/** Applies whichever saved sections look right. Anything missing or malformed keeps the built copy. */
export function applyContent(saved: Record<string, unknown>): Content {
  const next = { ...BUILT };
  const section = (run: () => void) => {
    try {
      run();
    } catch {
      // A bad section must never break the page: keep what it was built with.
    }
  };
  section(() => {
    const value = saved.settings as Settings | undefined;
    if (value && typeof value === "object" && Object.keys(settings).every((key) => key in value)) next.settings = buildSettings(value);
  });
  section(() => hasItems(saved.services) && (next.services = buildServices(saved.services)));
  section(() => hasItems(saved.projects) && (next.projects = buildProjects(saved.projects)));
  section(() => hasItems(saved.testimonials) && (next.testimonials = buildTestimonials(saved.testimonials)));
  section(() => hasItems(saved.stats) && (next.stats = buildStats(saved.stats)));
  section(() => hasItems(saved.process) && (next.processSteps = buildProcessSteps(saved.process)));
  section(() => hasItems(saved.faq) && (next.faq = buildFaq(saved.faq)));
  return next;
}

/** The content address sits next to the quote form's address on the same API. */
function liveUrl(): string | null {
  const endpoint = settings.forms.endpoint;
  return /^https?:\/\/.+\/api\/quote\/?$/.test(endpoint) ? endpoint.replace(/\/api\/quote\/?$/, "/api/content") : null;
}

function readCache(): Record<string, unknown> | null {
  try {
    const stored = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as { content?: Record<string, unknown> } | null;
    return stored?.content && typeof stored.content === "object" ? stored.content : null;
  } catch {
    return null;
  }
}

/**
 * Shows what editors saved in the dashboard without a rebuild. The page is built with a copy of the content, so it
 * paints at once; the last copy this browser saw is applied next, then the latest one from the API (cached for a few
 * seconds on the server). If anything fails the built copy simply stays.
 */
export function ContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<Content>(BUILT);

  useEffect(() => {
    let stopped = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);

    (async () => {
      await Promise.resolve(); // state is set after this point, never while the effect itself is running
      const cached = readCache();
      if (cached && !stopped) setContent(applyContent(cached));

      const url = liveUrl();
      if (!url) return;
      try {
        const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
        if (!response.ok) return;
        const body = (await response.json()) as { ok?: boolean; content?: Record<string, unknown> };
        if (!body.ok || !body.content || typeof body.content !== "object" || stopped) return;
        setContent(applyContent(body.content));
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), content: body.content }));
        } catch {
          // Storage can be full or blocked; the next visit just fetches again.
        }
      } catch {
        // Offline, blocked or slow: keep the content already on screen.
      } finally {
        window.clearTimeout(timer);
      }
    })();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>;
}
