"use client";

import { Icon } from "@/components/icons";
import { useSite } from "@/components/site/SiteProvider";
import { useContent } from "@/components/site/ContentProvider";
import { imageSet } from "@/lib/image-set";

export function CtaBanner() {
  const { settings } = useContent();
  const { openQuote } = useSite();

  return (
    <section className="relative overflow-hidden border-t lg:flex lg:flex-1 lg:items-center border-charcoal-border bg-charcoal-deep">
      <img
        loading="lazy"
        decoding="async"
        {...imageSet(settings.cta.image, [640, 960, 1600])}
        sizes="100vw"
        alt={settings.cta.imageAlt}
        className="absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-6 px-4 py-9 sm:px-6 md:flex-row lg:px-8 lg:py-14">
        <div className="flex items-center gap-4 text-center md:text-left">
          <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-full border border-brand/50 bg-brand/10 text-brand sm:flex">
            <Icon name="building" className="h-7 w-7" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
              {settings.cta.headingPrefix}{" "}
              <span className="text-brand">{settings.cta.headingHighlight}</span> {settings.cta.headingSuffix}
            </h2>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              {settings.cta.body}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openQuote()}
          className="group inline-flex shrink-0 items-center gap-2 rounded bg-brand px-7 py-3.5 text-xs font-bold uppercase tracking-wider text-charcoal-deep shadow-lg transition-all hover:bg-brand-hover sm:text-sm"
        >
          {settings.cta.button}
          <Icon name="arrow-right" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </button>
      </div>
    </section>
  );
}
