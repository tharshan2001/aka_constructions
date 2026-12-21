"use client";

import { useEffect, useState } from "react";
import { settings } from "@/lib/data/settings";

type Review = { author: string; authorUrl: string; photo: string; rating: number; text: string; when: string };
type Payload = { rating: number | null; count: number; mapsUrl: string; reviews: Review[] };

// The reviews come from the same API as the quote form (GET /api/reviews), which reads them from Google.
const endpoint = settings.forms.endpoint.replace(/\/api\/quote\/?$/, "/api/reviews");

function Stars({ value }: { value: number }) {
  return (
    <span role="img" aria-label={`${value} out of 5 stars`} className="inline-flex text-amber-500">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="0 0 20 20" className={`h-4 w-4 ${n <= Math.round(value) ? "fill-current" : "fill-slate-200"}`} aria-hidden="true">
          <path d="M10 1.5l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L1.4 7.8l6-.8z" />
        </svg>
      ))}
    </span>
  );
}

/** Reviews from the company's Google Business Profile. Renders nothing until reviews load, or if there are none. */
export function GoogleReviews() {
  const [data, setData] = useState<Payload | null>(null);

  useEffect(() => {
    if (!endpoint.includes("/api/reviews")) return;
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal, headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((json: Payload | null) => json && setData(json))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  if (!data || data.reviews.length === 0) return null;

  return (
    <section id="google-reviews" aria-labelledby="google-reviews-heading" className="bg-slate-50 py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.2em] text-brand-ink">Google reviews</p>
            <h2 id="google-reviews-heading" className="font-display text-3xl font-extrabold leading-tight text-charcoal">
              What people say on Google
            </h2>
          </div>
          {data.rating !== null && (
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl font-extrabold text-charcoal">{data.rating.toFixed(1)}</span>
              <div>
                <Stars value={data.rating} />
                <p className="text-xs text-slate-500">{data.count} Google reviews</p>
              </div>
            </div>
          )}
        </div>

        <ul className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data.reviews.map((review, index) => (
            <li key={`${review.author}-${index}`} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <Stars value={review.rating} />
                <p className="mt-3 line-clamp-6 text-sm leading-relaxed text-slate-600">{review.text}</p>
              </div>
              <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                {review.photo ? (
                  <img src={review.photo} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-sm font-bold text-slate-600">
                    {review.author.charAt(0)}
                  </span>
                )}
                <div className="min-w-0">
                  {review.authorUrl ? (
                    <a href={review.authorUrl} target="_blank" rel="noopener noreferrer" className="block truncate font-display text-sm font-bold text-charcoal hover:text-brand-ink">
                      {review.author}
                    </a>
                  ) : (
                    <span className="block truncate font-display text-sm font-bold text-charcoal">{review.author}</span>
                  )}
                  <span className="text-[11px] text-slate-500">{review.when}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <p className="mt-6 text-xs text-slate-500">
          Reviews from Google
          {data.mapsUrl && (
            <>
              {" · "}
              <a href={data.mapsUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-brand underline-offset-4">
                See all reviews on Google Maps
              </a>
            </>
          )}
        </p>
      </div>
    </section>
  );
}
