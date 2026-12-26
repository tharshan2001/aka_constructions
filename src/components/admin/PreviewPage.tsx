"use client";

import { useEffect, useState } from "react";
import { About } from "@/components/site/About";
import { ContentContext, applyContent } from "@/components/site/ContentProvider";
import { CtaBanner } from "@/components/site/CtaBanner";
import { Faq } from "@/components/site/Faq";
import { Footer } from "@/components/site/Footer";
import { GoogleReviews } from "@/components/site/GoogleReviews";
import { Hero } from "@/components/site/Hero";
import { Process } from "@/components/site/Process";
import { ProjectDetail } from "@/components/site/ProjectDetail";
import { Services } from "@/components/site/Services";
import { SiteContext } from "@/components/site/SiteProvider";
import { StatsStrip } from "@/components/site/StatsStrip";
import { Testimonials } from "@/components/site/Testimonials";
import { PREVIEW_READY, type PreviewMessage } from "@/lib/preview-message";
import type { PreviewId } from "./nav";

const SECTION: Record<Exclude<PreviewId, "seo" | "project">, () => React.ReactNode> = {
  hero: () => <Hero />,
  stats: () => <StatsStrip />,
  services: () => <Services />,
  about: () => <About />,
  process: () => <Process />,
  testimonials: () => <Testimonials />,
  reviews: () => <GoogleReviews />,
  faq: () => <Faq />,
  cta: () => <CtaBanner />,
  company: () => <Footer />,
};

const nothing = () => {};
const QUIET = { openQuote: nothing, openProject: nothing };

function GoogleListing({ data }: { data: unknown }) {
  const seo = (data as { seo?: { title?: string; description?: string } })?.seo;
  return (
    <div className="p-6 font-sans">
      <p className="text-sm text-[#4d5156]">akabuilders.lk</p>
      <p className="mt-1 text-xl leading-snug text-[#1a0dab]">{seo?.title}</p>
      <p className="mt-1 line-clamp-3 max-w-xl text-sm leading-relaxed text-[#4d5156]">{seo?.description}</p>
    </div>
  );
}

/**
 * Draws one section of the real website with the draft being edited. The website's own components are used, so the
 * preview cannot drift from the site. No visitor tracking runs here, and nothing in it can be clicked.
 */
export function PreviewPage() {
  const [message, setMessage] = useState<PreviewMessage | null>(null);

  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      if ((event.data as { type?: unknown } | null)?.type === "aka-preview") setMessage(event.data as PreviewMessage);
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage(PREVIEW_READY, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  if (!message) return null;
  const { show, name, data, projectId } = message;
  const content = applyContent({ [name]: data });
  if (show === "reviews" && content.settings.googleReviews.items.length === 0) {
    return <p className="p-6 text-slate-600">Visitors do not see this section until you add a review.</p>;
  }
  return (
    <ContentContext.Provider value={content}>
      <SiteContext.Provider value={QUIET}>
        <div inert className="site-root bg-white">
          {show === "seo" ? <GoogleListing data={data} /> : show === "project" ? <ProjectDetail id={projectId ?? 0} /> : SECTION[show]?.()}
        </div>
      </SiteContext.Provider>
    </ContentContext.Provider>
  );
}
