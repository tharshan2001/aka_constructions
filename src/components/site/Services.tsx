"use client";

import { Icon } from "@/components/icons";
import { useSite } from "@/components/site/SiteProvider";
import { useContent } from "@/components/site/ContentProvider";

export function Services() {
  const { services } = useContent();
  const { openQuote } = useSite();

  return (
    <section id="services" className="bg-white py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <p className="mb-2.5 font-mono text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">
              What we execute
            </p>
            <h2 className="font-display text-3xl font-extrabold leading-tight text-charcoal sm:text-4xl">
              Construction Solutions Built Around{" "}
              <span className="text-brand-ink">You</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              From our Colombo office, we provide end-to-end construction
              services, from concept to completion, tailored to your vision and built to last.
            </p>
            <button
              type="button"
              onClick={() => openQuote()}
              className="group mt-7 inline-flex items-center gap-2 rounded border border-charcoal px-6 py-3 text-xs font-bold uppercase tracking-wider text-charcoal transition-all hover:bg-charcoal hover:text-white"
            >
              Ask about a service
              <Icon
                name="arrow-right"
                className="h-4 w-4 transition-transform group-hover:translate-x-1"
              />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:col-span-8">
            {services.map((service, index) => (
              <button
                key={service.title}
                type="button"
                onClick={() => openQuote(service.title)}
                className="group flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand/60 hover:shadow-xl"
              >
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <span className="flex h-10 min-w-10 items-center justify-center rounded-lg bg-brand-soft px-2 font-mono text-sm font-bold text-brand-ink transition-colors group-hover:bg-brand group-hover:text-charcoal-deep">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Icon
                      name={service.icon}
                      className="h-5 w-5 text-slate-300 transition-colors group-hover:text-brand-ink"
                    />
                  </div>
                  <h3 className="font-display text-base font-bold text-charcoal transition-colors group-hover:text-brand-ink">
                    {service.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    {service.description}
                  </p>
                </div>
                <div className="mt-5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-ink">
                  Get a quote
                  <Icon
                    name="arrow-right"
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
