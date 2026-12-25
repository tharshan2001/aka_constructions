"use client";

import { Icon } from "@/components/icons";
import { useContent } from "@/components/site/ContentProvider";

export function Process() {
  const { processSteps } = useContent();
  return (
    <section id="process" className="border-y border-charcoal-border bg-charcoal py-[clamp(2rem,5svh,3.5rem)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-3">
            <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand">
              Our Process
            </p>
            <h2 className="font-display text-2xl font-extrabold leading-tight text-white sm:text-3xl">
              A Seamless Journey from Start to Finish
            </h2>
          </div>
          <div className="relative lg:col-span-9">
            <div className="process-line absolute left-10 right-10 top-7 z-0 hidden h-0.5 md:block" />
            <div className="relative z-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-6 text-center sm:grid-cols-3 md:grid-cols-5">
              {processSteps.map((step, index) => (
                <div
                  key={step.title}
                  className={`flex flex-col items-center ${index === processSteps.length - 1 ? "col-span-2 sm:col-span-1" : ""}`}
                >
                  <div className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-charcoal-deep shadow-lg shadow-brand/30 ring-4 ring-charcoal">
                    <Icon name={step.icon} className="h-6 w-6" />
                  </div>
                  <h3 className="font-display text-sm font-bold text-white">{step.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
