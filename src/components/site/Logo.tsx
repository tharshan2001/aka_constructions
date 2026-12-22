"use client";

import { withBase } from "@/lib/asset";
import { useContent } from "@/components/site/ContentProvider";

type LogoProps = {
  compact?: boolean;
  /** Show the company tagline under the name (used in the footer). */
  showTagline?: boolean;
};

export function Logo({ compact = false, showTagline = false }: LogoProps) {
  const { settings } = useContent();
  // "AKA Construction Works" -> "AKA" + "Construction Works". Edit the name in the CMS settings.
  const [first, ...rest] = settings.company.name.split(" ");
  const second = rest.join(" ");

  return (
    <span className="flex shrink-0 items-center gap-2.5">
      <img
        src={withBase("/logo-mark.png")}
        alt=""
        aria-hidden="true"
        className={compact ? "h-9 w-auto" : "h-11 w-auto"}
      />
      <span className="leading-none">
        <span className={`block font-display font-extrabold tracking-tight text-white ${compact ? "text-2xl" : "text-[28px]"}`}>
          {first}
        </span>
        {second && (
          <span
            className={`mt-1 block border-t-2 border-brand pt-1 font-display font-bold uppercase tracking-[0.14em] text-white ${compact ? "text-[8px]" : "text-[9px]"}`}
          >
            {second}
          </span>
        )}
        {showTagline && (
          <span className="mt-1 block text-[8px] uppercase tracking-[0.3em] text-slate-400">
            {settings.company.tagline}
          </span>
        )}
      </span>
    </span>
  );
}
