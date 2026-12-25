"use client";

import { useContent } from "@/components/site/ContentProvider";

/** Questions people search for, answered in plain text. Every answer is in the HTML, open or closed, so search and AI tools can read it. */
export function Faq() {
  const { faq } = useContent();
  return (
    <section id="faq" aria-labelledby="faq-heading" className="screen section-pad bg-white">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-5 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <div className="lg:col-span-4">
          <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">Questions</p>
          <h2 id="faq-heading" className="font-display text-2xl font-extrabold leading-tight sm:text-3xl text-charcoal">
            Building in Colombo and across Sri Lanka
          </h2>
        </div>
        <div className="border-t border-slate-200 lg:col-span-8">
          {faq.map((item, index) => (
            <details key={item.question} open={index === 0} className="group border-b border-slate-200">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2.5 lg:py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
                <h3 className="font-display text-sm font-bold sm:text-base text-charcoal">{item.question}</h3>
                <svg
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 fill-none stroke-brand-ink stroke-2 transition-transform group-open:rotate-45 motion-reduce:transition-none"
                >
                  <path d="M10 4v12M4 10h12" strokeLinecap="round" />
                </svg>
              </summary>
              <p className="max-w-[68ch] whitespace-pre-line pb-4 text-sm sm:text-base leading-relaxed text-slate-600">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
