"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Icon } from "@/components/icons";
import Link from "next/link";
import type { Project } from "@/lib/data/projects";
import { QuoteModal } from "@/components/site/QuoteModal";
import { Tracking } from "@/components/site/Tracking";
import { trackEvent } from "@/lib/tracking";
import { captureAttribution } from "@/lib/attribution";
import { imageSet } from "@/lib/image-set";

type SiteContextValue = {
  openQuote: (prefill?: string) => void;
  openProject: (project: Project) => void;
};

export const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite() {
  const context = useContext(SiteContext);
  if (!context) throw new Error("useSite must be used inside SiteProvider");
  return context;
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quotePrefill, setQuotePrefill] = useState("");
  const [project, setProject] = useState<Project | null>(null);
  const projectDialog = useRef<HTMLDivElement>(null);

  // Note how the visitor found us, for the "where do requests come from" numbers.
  useEffect(() => captureAttribution(), []);

  const openQuote = useCallback((prefill = "") => {
    setQuotePrefill(prefill);
    setQuoteOpen(true);
    trackEvent("QuoteOpened");
  }, []);

  const openProject = useCallback((next: Project) => setProject(next), []);

  // Project dialog: move focus in, keep Tab inside it, and give focus back to the card that opened it.
  useEffect(() => {
    if (!project) return;
    const opener = document.activeElement as HTMLElement | null;
    const dialog = projectDialog.current;
    const focusable = () =>
      Array.from(dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
    focusable()[0]?.focus();
    const onTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onTab);
    return () => {
      document.removeEventListener("keydown", onTab);
      opener?.focus?.();
    };
  }, [project]);

  useEffect(() => {
    const modalOpen = quoteOpen || project !== null;
    document.body.style.overflow = modalOpen ? "hidden" : "";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setQuoteOpen(false);
      setProject(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [quoteOpen, project]);

  return (
    <SiteContext.Provider value={{ openQuote, openProject }}>
      {children}

      {project && (
        <div
          id="project-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-deep/80 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setProject(null);
          }}
        >
          <div
            ref={projectDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pm-title"
            className="modal-enter max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-charcoal-border bg-charcoal shadow-2xl"
          >
            <div className="relative h-64 bg-charcoal-deep">
              <img
                {...imageSet(project.image)}
                sizes="(min-width: 672px) 672px, 100vw"
                alt={project.title}
                className="h-full w-full object-cover"
              />
              <span className="absolute left-4 top-4 rounded bg-brand px-3 py-1 text-xs font-bold uppercase tracking-wider text-charcoal-deep">
                {project.category}
              </span>
              <button
                type="button"
                onClick={() => setProject(null)}
                aria-label="Close project details"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-charcoal-deep/80 text-white transition-colors hover:bg-brand hover:text-charcoal-deep"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 sm:p-7">
              <h3 id="pm-title" className="font-display text-2xl font-extrabold text-white">
                {project.title}
              </h3>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-brand">
                {project.category} · {project.location}
              </p>
              <div className="mt-4 grid grid-cols-3 gap-3 rounded-lg border border-charcoal-border bg-charcoal-card p-3.5 text-xs">
                <div>
                  <span className="block text-slate-400">Built-Up Area</span>
                  <span className="font-semibold text-white">{project.area}</span>
                </div>
                <div>
                  <span className="block text-slate-400">Timeline</span>
                  <span className="font-semibold text-white">{project.timeline}</span>
                </div>
                <div>
                  <span className="block text-slate-400">Completion</span>
                  <span className="font-semibold text-brand">{project.year}</span>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-300">{project.description}</p>
              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setProject(null)}
                  className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors hover:text-white"
                >
                  Close
                </button>
                <Link
                  href={`/projects/${project.slug}/`}
                  className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-brand transition-colors hover:text-white"
                >
                  Full details
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    openQuote(`${project.title} (Similar Project)`);
                    setProject(null);
                  }}
                  className="rounded bg-brand px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal-deep shadow transition-all hover:bg-brand-hover"
                >
                  Request Similar Project
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Tracking />
      {quoteOpen && <QuoteModal prefill={quotePrefill} onClose={() => setQuoteOpen(false)} />}
    </SiteContext.Provider>
  );
}
