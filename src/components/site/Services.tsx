"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { useSite } from "@/components/site/SiteProvider";
import { useContent } from "@/components/site/ContentProvider";
import { servicePath } from "@/lib/data/service-pages";

export function Services() {
  const { services } = useContent();
  const { openQuote } = useSite();

  return (
    <section id="services" className="screen section-pad bg-white">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <p className="mb-2.5 font-mono text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">
              What we execute
            </p>
            <h2 className="font-display text-2xl font-extrabold leading-tight text-charcoal sm:text-4xl">
              Construction Services in{" "}
              <span className="text-brand-ink">Colombo</span>
            </h2>
            <p className="mt-2 text-sm leading-snug text-slate-600 sm:mt-4 sm:leading-relaxed sm:text-base">
              From our Colombo office, we provide end-to-end construction
              services, from concept to completion, tailored to your vision and built to last.
            </p>
            <button
              type="button"
              onClick={() => openQuote()}
              className="group mt-7 hidden items-center gap-2 rounded border border-charcoal px-6 py-3 text-xs font-bold uppercase tracking-wider text-charcoal transition-all hover:bg-charcoal hover:text-white sm:inline-flex"
            >
              Ask about a service
              <Icon
                name="arrow-right"
                className="h-4 w-4 transition-transform group-hover:translate-x-1"
              />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-5 md:grid-cols-3 lg:col-span-8">
            {services.map((service, index) => (
              <Link
                key={service.title}
                href={servicePath(service)}
                className="group flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-3 text-left sm:p-5 lg:min-h-[29svh] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand/60 hover:shadow-xl"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between sm:mb-4">
                    <span className="flex h-7 min-w-7 sm:h-10 sm:min-w-10 items-center justify-center rounded-lg bg-brand-soft px-2 font-mono text-sm font-bold text-brand-ink transition-colors group-hover:bg-brand group-hover:text-charcoal-deep">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Icon
                      name={service.icon}
                      className="h-5 w-5 text-slate-300 transition-colors group-hover:text-brand-ink"
                    />
                  </div>
                  <h3 className="font-display text-sm font-bold leading-snug sm:text-base text-charcoal transition-colors group-hover:text-brand-ink">
                    {service.title}
                  </h3>
                  <p className="mt-1 text-xs leading-snug text-slate-500 sm:mt-2 sm:leading-relaxed lg:text-sm">
                    {service.description}
                  </p>
                </div>
                <div className="mt-5 hidden items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-ink sm:flex">
                  Learn more
                  <Icon
                    name="arrow-right"
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
