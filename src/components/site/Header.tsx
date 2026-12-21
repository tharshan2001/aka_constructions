"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/site/Logo";
import { settings } from "@/lib/data/settings";
import { useSite } from "@/components/site/SiteProvider";

const navLinks = [
  { href: "#home", label: "Home" },
  { href: "#about", label: "About Us" },
  { href: "#services", label: "Services" },
  { href: "#projects", label: "Projects" },
  { href: "#build-sequence", label: "Build Timelapse" },
  { href: "#process", label: "Our Process" },
  { href: "#testimonials", label: "Testimonials" },
  { href: "#footer", label: "Contact" },
];

export function Header() {
  const { openQuote } = useSite();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-charcoal-border bg-charcoal-deep/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a href="#home" className="group" aria-label={`${settings.company.name} home`}>
          <Logo />
        </a>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-5 text-xs font-semibold uppercase tracking-wider text-slate-300 lg:flex xl:gap-7"
        >
          {navLinks.map((link, index) => (
            <a
              key={`${link.label}-${index}`}
              href={link.href}
              className={
                index === 0
                  ? "relative py-2 text-white after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-brand"
                  : "py-2 transition-colors hover:text-white"
              }
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => openQuote()}
            className="group hidden items-center gap-2 rounded bg-brand px-5 py-3 text-xs font-bold uppercase tracking-wider text-charcoal-deep shadow-sm transition-all hover:bg-brand-hover hover:shadow-md sm:inline-flex"
          >
            Get a Quote
            <Icon name="arrow-right" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </button>
          <button
            type="button"
            id="mobile-menu-btn"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-md p-2 text-slate-200 transition-colors hover:bg-charcoal-card lg:hidden"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="space-y-2 border-t border-charcoal-border bg-charcoal px-4 py-4 shadow-xl lg:hidden"
        >
          {navLinks.map((link, index) => (
            <a
              key={`${link.label}-mobile-${index}`}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className={
                index === 0
                  ? "block rounded bg-charcoal-card px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-brand"
                  : "block rounded px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-200 hover:bg-charcoal-card"
              }
            >
              {link.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => {
              openQuote();
              setMenuOpen(false);
            }}
            className="mt-2 w-full rounded bg-brand px-5 py-3 text-xs font-bold uppercase tracking-wider text-charcoal-deep"
          >
            Get a Quote →
          </button>
        </nav>
      )}
    </header>
  );
}
