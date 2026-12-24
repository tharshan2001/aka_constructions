"use client";

import { withBase } from "@/lib/asset";
import { useContent } from "@/components/site/ContentProvider";

type LogoProps = {
  compact?: boolean;
  /** Show the company tagline under the name (used in the footer). */
  showTagline?: boolean;
  /** Animate "AKA" in when the page opens (header only). */
  animate?: boolean;
};

export function Logo({ compact = false, showTagline = false, animate = false }: LogoProps) {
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
          {animate ? (
            <span aria-label={first}>
              {[...first].map((letter, index) => (
                <span key={index} aria-hidden="true" className="aka-letter" style={{ animationDelay: `${150 + index * 140}ms` }}>
                  {letter}
                </span>
              ))}
            </span>
          ) : (
            first
          )}
        </span>
        {second && (
          <span
            className={`${animate ? "aka-rule " : ""}mt-1 block border-t-2 border-brand pt-1 font-display font-bold uppercase tracking-[0.14em] text-white ${compact ? "text-[8px]" : "text-[9px]"}`}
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
