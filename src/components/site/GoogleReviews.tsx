"use client";

import { useContent } from "@/components/site/ContentProvider";

type Review = { author: string; rating: number; text: string; when?: string };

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

/** Reviews copied from the Google Business Profile, edited in the CMS (Settings > Google reviews). Hidden when empty. */
export function GoogleReviews() {
  const { settings } = useContent();
  // The JSON file's empty list has no useful inferred type, so state the shape here (the validator enforces it).
  const { rating, count, profileUrl } = settings.googleReviews;
  const items = settings.googleReviews.items as Review[];
  if (items.length === 0) return null;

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
          {rating > 0 && (
            <div className="flex items-center gap-3">
              <span className="font-display text-3xl font-extrabold text-charcoal">{rating.toFixed(1)}</span>
              <div>
                <Stars value={rating} />
                {count > 0 && <p className="text-xs text-slate-500">{count} Google reviews</p>}
              </div>
            </div>
          )}
        </div>

        <ul className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((review, index) => (
            <li key={`${review.author}-${index}`} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <Stars value={review.rating} />
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{review.text}</p>
              </div>
              <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-sm font-bold text-slate-600">
                  {review.author.charAt(0)}
                </span>
                <div className="min-w-0">
                  <span className="block truncate font-display text-sm font-bold text-charcoal">{review.author}</span>
                  {review.when && <span className="text-xs text-slate-500">{review.when}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>

        <p className="mt-6 text-xs text-slate-500">
          Reviews from Google
          {profileUrl && (
            <>
              {" · "}
              <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-brand underline-offset-4">
                See all reviews on Google Maps
              </a>
            </>
          )}
        </p>
      </div>
    </section>
  );
}
