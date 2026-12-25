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
    <span className={`flex shrink-0 items-center ${animate ? "gap-2 sm:gap-2.5" : "gap-2.5"}`}>
      <img
        src={withBase("/logo-mark-arc.png")}
        alt=""
        aria-hidden="true"
        className={`${animate ? "aka-mark " : ""}${compact ? "h-10 w-auto" : animate ? "h-8 w-auto min-[360px]:h-9 sm:h-12" : "h-12 w-auto"}`}
      />
      <span className="whitespace-nowrap leading-none">
        <span className={`block font-display font-extrabold tracking-tight text-white ${compact ? "text-2xl" : animate ? "text-2xl sm:text-[1.75rem]" : "text-[1.75rem]"}`}>
          {animate ? (
            <span aria-label={first}>
              {[...first].map((letter, index) => (
                <span key={index} aria-hidden="true" className="aka-mask">
                  <span className="aka-letter" style={{ animationDelay: `${200 + index * 110}ms` }}>
                    {letter}
                  </span>
                </span>
              ))}
            </span>
          ) : (
            first
          )}
        </span>
        {second && (
          <span
            className={`${animate ? "aka-rule " : ""}mt-1 block border-t-2 border-brand pt-1 font-display font-bold uppercase ${animate ? "tracking-[0.04em] min-[360px]:tracking-[0.14em]" : "tracking-[0.14em]"} text-white ${compact ? "text-[0.5rem]" : animate ? "text-[0.5rem] sm:text-[0.5625rem]" : "text-[0.5625rem]"}`}
          >
            {animate ? <span className="aka-sub">{second}</span> : second}
          </span>
        )}
        {(showTagline || animate) && (
          <span className={`${animate ? "aka-tag " : ""}mt-1.5 block text-[0.5rem] uppercase ${animate ? "tracking-[0.1em] min-[360px]:tracking-[0.18em] sm:tracking-[0.3em]" : "tracking-[0.3em]"} text-slate-300`}>
            {settings.company.tagline}
          </span>
        )}
      </span>
    </span>
  );
}
