"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/site/Logo";
import { useSite } from "@/components/site/SiteProvider";
import { useContent } from "@/components/site/ContentProvider";

// Same order as the sections on the page, so clicking down the list scrolls down the page.
const navLinks = [
  { href: "#services", label: "Services" },
  { href: "#projects", label: "Projects" },
  { href: "#about", label: "About Us" },
  { href: "#process", label: "Our Process" },
  { href: "#footer", label: "Contact" },
];

export function Header() {
  const { settings } = useContent();
  const { openQuote } = useSite();
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState("");

  // Underline the section the visitor is reading.
  useEffect(() => {
    const targets = navLinks
      .map((link) => document.getElementById(link.href.slice(1)))
      .filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(`#${entry.target.id}`);
          else setActive((current) => (current === `#${entry.target.id}` ? "" : current));
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Mobile menu: Esc closes it and the page behind it does not scroll.
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-charcoal-border bg-charcoal-deep/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <a href="#home" className="group" aria-label={`${settings.company.name} home`}>
          <Logo animate />
        </a>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-5 text-xs font-semibold uppercase tracking-wider text-slate-300 lg:flex xl:gap-7"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={active === link.href ? "location" : undefined}
              className={
                active === link.href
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
            aria-label="Get a quote"
            className="group inline-flex min-h-[44px] items-center gap-2 rounded bg-brand px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal-deep shadow-sm transition-all hover:bg-brand-hover hover:shadow-md sm:px-5 sm:py-3"
          >
            <span className="sm:hidden">Quote</span>
            <span className="hidden sm:inline">Get a Quote</span>
            <Icon name="arrow-right" className="hidden h-3.5 w-3.5 transition-transform group-hover:translate-x-1 sm:block" />
          </button>
          <button
            type="button"
            id="mobile-menu-btn"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex h-11 w-11 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-charcoal-card lg:hidden"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-full h-screen bg-charcoal-deep/60 lg:hidden"
            onClick={() => setMenuOpen(false)}
          />
          <nav
            id="mobile-menu"
            aria-label="Mobile"
            className="relative space-y-1 border-t border-charcoal-border bg-charcoal px-4 py-4 shadow-xl lg:hidden"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                aria-current={active === link.href ? "location" : undefined}
                className={
                  active === link.href
                    ? "flex min-h-[44px] items-center rounded bg-charcoal-card px-3 text-xs font-bold uppercase tracking-wider text-brand"
                    : "flex min-h-[44px] items-center rounded px-3 text-xs font-semibold uppercase tracking-wider text-slate-200 hover:bg-charcoal-card"
                }
              >
                {link.label}
              </a>
            ))}
            <a
              href={settings.company.phoneHref}
              className="flex min-h-[44px] items-center gap-2 rounded px-3 text-xs font-semibold uppercase tracking-wider text-slate-200 hover:bg-charcoal-card"
            >
              <Icon name="phone" className="h-4 w-4 text-brand" />
              Call {settings.company.phone}
            </a>
            <button
              type="button"
              onClick={() => {
                openQuote();
                setMenuOpen(false);
              }}
              className="mt-2 min-h-[48px] w-full rounded bg-brand px-5 py-3 text-xs font-bold uppercase tracking-wider text-charcoal-deep"
            >
              Get a Quote
            </button>
          </nav>
        </>
      )}
    </header>
  );
}
