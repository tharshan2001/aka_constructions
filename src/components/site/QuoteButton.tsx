"use client";

import { useSite } from "@/components/site/SiteProvider";

export function QuoteButton({ prefill, children }: { prefill?: string; children: React.ReactNode }) {
  const { openQuote } = useSite();
  return (
    <button
      type="button"
      onClick={() => openQuote(prefill)}
      className="rounded bg-brand px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-charcoal-deep shadow-lg transition-all hover:bg-brand-hover sm:text-sm"
    >
      {children}
    </button>
  );
}
