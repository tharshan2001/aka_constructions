"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** 1 … 4 5 [6] 7 8 … 20: always first, last and the neighbours of the current page. */
function pagesToShow(page: number, last: number): (number | "gap")[] {
  const wanted = new Set([1, last, page - 1, page, page + 1]);
  const sorted = [...wanted].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

type Props = { page: number; pageSize: number; total: number; onPage: (page: number) => void; noun?: string; busy?: boolean; className?: string };

/** "Showing 21–40 of 83" with Previous, numbered pages and Next. Renders nothing when everything fits on one page. */
export function Pager({ page, pageSize, total, onPage, noun = "items", busy, className }: Props) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const go = (n: number) => !busy && n >= 1 && n <= last && n !== page && onPage(n);
  return (
    <nav aria-label="Pagination" className={`flex flex-wrap items-center justify-between gap-3 text-sm ${className ?? ""}`}>
      <p className="text-muted-foreground" aria-live="polite">
        Showing <span className="tabular-nums">{from}–{to}</span> of <span className="tabular-nums">{total}</span> {noun}
      </p>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={() => go(page - 1)} disabled={page <= 1 || busy} aria-label="Previous page">
          <ChevronLeft /> <span className="hidden sm:inline">Previous</span>
        </Button>
        <ul className="hidden items-center gap-1 sm:flex">
          {pagesToShow(page, last).map((n, i) =>
            n === "gap" ? (
              <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted-foreground">
                …
              </li>
            ) : (
              <li key={n}>
                <Button variant={n === page ? "default" : "ghost"} size="sm" className="min-w-8 tabular-nums" onClick={() => go(n)} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} disabled={busy && n !== page}>
                  {n}
                </Button>
              </li>
            ),
          )}
        </ul>
        <span className="px-2 text-muted-foreground sm:hidden tabular-nums">
          {page} / {last}
        </span>
        <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={() => go(page + 1)} disabled={page >= last || busy} aria-label="Next page">
          <span className="hidden sm:inline">Next</span> <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
