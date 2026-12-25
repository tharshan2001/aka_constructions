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
        src={withBase("/logo-mark-arc.png")}
        alt=""
        aria-hidden="true"
        className={`${animate ? "aka-mark " : ""}${compact ? "h-10 w-auto" : "h-12 w-auto"}`}
      />
      <span className="leading-none">
        <span className={`block font-display font-extrabold tracking-tight text-white ${compact ? "text-2xl" : "text-[28px]"}`}>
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
            className={`${animate ? "aka-rule " : ""}mt-1 block border-t-2 border-brand pt-1 font-display font-bold uppercase tracking-[0.14em] text-white ${compact ? "text-[8px]" : "text-[9px]"}`}
          >
            {animate ? <span className="aka-sub">{second}</span> : second}
          </span>
        )}
        {(showTagline || animate) && (
          <span className={`${animate ? "aka-tag " : ""}mt-1.5 block text-[8px] uppercase tracking-[0.3em] text-slate-300`}>
            {settings.company.tagline}
          </span>
        )}
      </span>
    </span>
  );
}
