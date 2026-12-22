"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { useContent } from "@/components/site/ContentProvider";

export function Testimonials() {
  const { testimonials } = useContent();
  const [start, setStart] = useState(0);
  const visible = Array.from({ length: 3 }, (_, index) => testimonials[(start + index) % testimonials.length]);

  return (
    <section id="testimonials" className="bg-white py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">
              What Our Clients Say
            </p>
            <h2 className="font-display text-3xl font-extrabold leading-tight text-charcoal">
              Trusted by Clients.
              <br />
              Proven by <span className="text-brand-ink">Results.</span>
            </h2>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                aria-label="Previous testimonial"
                onClick={() => setStart((value) => (value - 1 + testimonials.length) % testimonials.length)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 text-charcoal transition-all hover:border-brand hover:bg-brand hover:text-charcoal-deep"
              >
                <Icon name="chevron-left" className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next testimonial"
                onClick={() => setStart((value) => (value + 1) % testimonials.length)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 text-charcoal transition-all hover:border-brand hover:bg-brand hover:text-charcoal-deep"
              >
                <Icon name="chevron-right" className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3 lg:col-span-9">
            {visible.map((testimonial) => (
              <figure
                key={testimonial.name}
                className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="mb-2 font-serif text-3xl leading-none text-brand-ink">“</div>
                  <blockquote className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {testimonial.quote}
                  </blockquote>
                </div>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                  <img
                    loading="lazy"
                    decoding="async"
                    src={testimonial.avatar}
                    alt={testimonial.name}
                    className="h-10 w-10 rounded-full border border-slate-200 object-cover"
                  />
                  <div>
                    <div className="font-display text-xs font-bold text-charcoal sm:text-sm">
                      {testimonial.name}
                    </div>
                    <div className="text-xs text-slate-500">{testimonial.role}</div>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
