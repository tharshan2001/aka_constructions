"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";
import { useContent } from "@/components/site/ContentProvider";

export function StatsStrip() {
  const { stats } = useContent();
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let animated = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting) || animated) return;
        animated = true;
        section.querySelectorAll<HTMLElement>("[data-counter]").forEach((counter) => {
          const target = Number(counter.dataset.target ?? 0);
          const duration = 1500;
          const start = performance.now();
          const step = (now: number) => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            counter.textContent = String(Math.floor(eased * target));
            if (progress < 1) requestAnimationFrame(step);
            else counter.textContent = String(target);
          };
          requestAnimationFrame(step);
        });
        observer.disconnect();
      },
      { threshold: 0.25 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="stats-strip"
      className="border-y border-charcoal-border bg-charcoal"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 divide-y divide-charcoal-border md:grid-cols-3 md:divide-y-0 lg:grid-cols-5 lg:divide-x">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className={`flex items-center justify-center gap-3.5 px-4 py-7 sm:justify-start ${
                stat.label === "On-Time Project Delivery" ? "col-span-2 md:col-span-1" : ""
              }`}
            >
              <div className="shrink-0 text-brand">
                <Icon name={stat.icon} className="h-8 w-8" />
              </div>
              <div>
                <div className="font-display text-2xl font-extrabold leading-none tabular-nums text-white">
                  <span data-counter data-target={stat.target}>
                    {stat.target}
                  </span>
                  {stat.suffix}
                </div>
                <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {stat.label}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
