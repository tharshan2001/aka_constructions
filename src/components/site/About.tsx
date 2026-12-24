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
    <section id="about" className="bg-white py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl shadow-xl">
              <img
                loading="lazy"
                decoding="async"
                {...imageSet(settings.about.image)}
                sizes="(min-width: 1024px) 600px, 100vw"
                alt={settings.about.imageAlt}
                className="h-[360px] w-full object-cover sm:h-[420px]"
              />
            </div>
          </div>
          <div className="lg:col-span-6">
            <p className="mb-2.5 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">
              {settings.about.eyebrow}
            </p>
            <h2 className="font-display text-3xl font-extrabold leading-tight text-charcoal sm:text-4xl">
              {settings.about.headingLine1}
              <br />
              {settings.about.headingLine2Prefix}{" "}
              <span className="text-brand-ink">{settings.about.headingLine2Highlight}</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              {settings.about.body}
            </p>
            <div className="mt-8 grid grid-cols-2 gap-5 border-t border-slate-100 pt-6 sm:grid-cols-4">
              {pillars.map((pillar) => (
                <div key={pillar.lines.join(" ")} className="text-center">
                  <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
                    <Icon name={pillar.icon} className="h-5 w-5" />
                  </div>
                  <div className="text-xs font-bold leading-snug text-charcoal">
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
