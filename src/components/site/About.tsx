"use client";

import { Icon } from "@/components/icons";
import type { IconName } from "@/components/icons";
import { useContent } from "@/components/site/ContentProvider";
import { imageSet } from "@/lib/image-set";

const pillars: { lines: string[]; icon: IconName }[] = [
  { lines: ["Quality", "Construction"], icon: "check" },
  { lines: ["Safety", "First Approach"], icon: "shield" },
  { lines: ["Sustainable", "Building"], icon: "design" },
  { lines: ["Client-Centric", "Commitment"], icon: "team" },
];

export function About() {
  const { settings } = useContent();
  return (
    <section id="about" className="screen section-pad bg-white">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl shadow-xl">
              <img
                loading="lazy"
                decoding="async"
                {...imageSet(settings.about.image)}
                sizes="(min-width: 1024px) 56vw, 100vw"
                alt={settings.about.imageAlt}
                className="aspect-[3/2] w-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-5">
            <p className="mb-2.5 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">
              {settings.about.eyebrow}
            </p>
            <h2 className="font-display text-2xl font-extrabold leading-tight text-charcoal sm:text-4xl">
              {settings.about.headingLine1}
              <br />
              {settings.about.headingLine2Prefix}{" "}
              <span className="text-brand-ink">{settings.about.headingLine2Highlight}</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              {settings.about.body}
            </p>
            <div className="mt-5 grid grid-cols-4 gap-2 border-t border-slate-100 pt-5 sm:gap-5 lg:mt-7 lg:grid-cols-2 lg:pt-7">
              {pillars.map((pillar) => (
                <div key={pillar.lines.join(" ")} className="text-center lg:flex lg:items-center lg:gap-3 lg:text-left">
                  <div className="mx-auto mb-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink lg:mx-0 lg:mb-0">
                    <Icon name={pillar.icon} className="h-5 w-5" />
                  </div>
                  <div className="text-[0.6875rem] font-bold leading-snug text-charcoal sm:text-xs lg:text-sm">
                    {pillar.lines.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
