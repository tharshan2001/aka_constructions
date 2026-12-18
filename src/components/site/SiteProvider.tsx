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
import type { Project } from "@/lib/data/projects";
import { serviceOptions } from "@/lib/data/services";

type SiteContextValue = {
  openQuote: (prefill?: string) => void;
  openProject: (project: Project) => void;
};

const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite() {
  const context = useContext(SiteContext);
  if (!context) throw new Error("useSite must be used inside SiteProvider");
  return context;
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quotePrefill, setQuotePrefill] = useState("");
  const [project, setProject] = useState<Project | null>(null);
  const [toastOpen, setToastOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openQuote = useCallback((prefill = "") => {
    setQuotePrefill(prefill);
    setQuoteOpen(true);
  }, []);

  const openProject = useCallback((next: Project) => setProject(next), []);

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

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback(() => {
    setToastOpen(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastOpen(false), 4000);
  }, []);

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
            role="dialog"
            aria-modal="true"
            aria-labelledby="pm-title"
            className="modal-enter max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-charcoal-border bg-charcoal shadow-2xl"
          >
            <div className="relative h-64 bg-charcoal-deep">
              <img
                src={project.image}
                alt={project.title}
                className="h-full w-full object-cover"
              />
              <span className="absolute left-4 top-4 rounded bg-brand px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-charcoal-deep">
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

      {quoteOpen && (
        <div
          id="quote-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-deep/80 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setQuoteOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quote-title"
            className="modal-enter max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-charcoal px-6 py-5">
              <div>
                <h3 id="quote-title" className="font-display text-xl font-bold text-white">
                  Request a Free Quote
                </h3>
                <p className="mt-0.5 text-xs text-slate-300">
                  Tell us about your project and our team will respond promptly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuoteOpen(false)}
                aria-label="Close quote form"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-brand hover:text-charcoal-deep"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            <form
              className="space-y-4 p-6"
              onSubmit={(event) => {
                event.preventDefault();
                event.currentTarget.reset();
                setQuoteOpen(false);
                showToast();
              }}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="quote-name" className="mb-1 block text-xs font-bold uppercase tracking-wider text-charcoal">
                    Full Name *
                  </label>
                  <input
                    id="quote-name"
                    name="name"
                    type="text"
                    required
                    placeholder="John Doe"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
                <div>
                  <label htmlFor="quote-phone" className="mb-1 block text-xs font-bold uppercase tracking-wider text-charcoal">
                    Phone *
                  </label>
                  <input
                    id="quote-phone"
                    name="phone"
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="quote-email" className="mb-1 block text-xs font-bold uppercase tracking-wider text-charcoal">
                  Email Address *
                </label>
                <input
                  id="quote-email"
                  name="email"
                  type="email"
                  required
                  placeholder="name@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="quote-service" className="mb-1 block text-xs font-bold uppercase tracking-wider text-charcoal">
                    Project Type
                  </label>
                  <select
                    id="quote-service"
                    name="service"
                    defaultValue={
                      serviceOptions.includes(quotePrefill) ? quotePrefill : serviceOptions[0]
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    {serviceOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="quote-budget" className="mb-1 block text-xs font-bold uppercase tracking-wider text-charcoal">
                    Budget Range
                  </label>
                  <select
                    id="quote-budget"
                    name="budget"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    <option value="$100k - $500k">$100k – $500k</option>
                    <option value="$500k - $2M">$500k – $2M</option>
                    <option value="$2M - $10M">$2M – $10M</option>
                    <option value="$10M+">$10M+</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="quote-details" className="mb-1 block text-xs font-bold uppercase tracking-wider text-charcoal">
                  Message
                </label>
                <textarea
                  id="quote-details"
                  name="details"
                  rows={3}
                  defaultValue={
                    serviceOptions.includes(quotePrefill) || !quotePrefill
                      ? undefined
                      : `Interested in: ${quotePrefill}`
                  }
                  placeholder="Share your project location, timeline, and requirements..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-brand py-3.5 text-xs font-bold uppercase tracking-wider text-charcoal-deep shadow transition-all hover:bg-brand-hover"
              >
                Submit Quote Request
              </button>
            </form>
          </div>
        </div>
      )}

      {toastOpen && (
        <div className="toast-enter fixed bottom-6 right-6 z-50">
          <div className="flex items-center gap-3 rounded-xl border border-brand/60 bg-charcoal-deep px-5 py-3.5 text-white shadow-2xl">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-charcoal-deep">
              <Icon name="check" className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold">Quote Request Sent!</div>
              <div className="text-xs text-slate-300">
                Our engineering team will contact you within 24 hours.
              </div>
            </div>
          </div>
        </div>
      )}
    </SiteContext.Provider>
  );
}
