"use client";

import { Icon } from "@/components/icons";
import type { IconName } from "@/components/icons";
import { Logo } from "@/components/site/Logo";
import Link from "next/link";
import { CookieChoice } from "@/components/site/Tracking";
import { useContent } from "@/components/site/ContentProvider";
import { COMPANY_NUMBER, LEGAL_NAME } from "@/lib/data/legal";
import { servicePath } from "@/lib/data/service-pages";

const quickLinks = [
  { label: "Home", href: "#home" },
  { label: "About Us", href: "#about" },
  { label: "Services", href: "#services" },
  { label: "Projects", href: "#projects" },
  { label: "Our Process", href: "#process" },
  { label: "Contact Us", href: "#footer" },
];

const companyLinks = [
  { label: "About AKA", href: "#about" },
  { label: "Our Team", href: "#about" },
  { label: "Why Choose Us", href: "#about" },
  { label: "Sustainability", href: "#about" },
];

// Profile addresses are edited in the CMS (Settings > Footer > Social links). Empty ones are not shown.
const socialIcons: { key: "facebook" | "instagram" | "linkedin" | "youtube"; label: string; icon: IconName; filled?: boolean }[] = [
  { key: "facebook", label: "Facebook", icon: "facebook", filled: true },
  { key: "instagram", label: "Instagram", icon: "instagram" },
  { key: "linkedin", label: "LinkedIn", icon: "linkedin", filled: true },
  { key: "youtube", label: "YouTube", icon: "youtube", filled: true },
];

export function Footer({ base = "" }: { base?: string }) {
  const { settings, services } = useContent();
  const socials = socialIcons
    .map((social) => ({ ...social, href: settings.footer.social[social.key] }))
    .filter((social) => social.href);
  const to = (href: string) => (href.startsWith("#") ? `${base}${href}` : href);
  return (
    <footer id="footer" className="border-t border-charcoal-border bg-charcoal-deep text-slate-300">
      <div className="mx-auto max-w-7xl px-4 pb-6 pt-9 lg:pb-8 lg:pt-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-12 lg:gap-8">
          <div className="col-span-2 lg:col-span-3">
            <a href={to("#home")} aria-label={`${settings.company.name} home`}>
              <Logo compact showTagline />
            </a>
            <p className="mb-0 mt-3 max-w-xs lg:mb-5 lg:mt-4 text-xs leading-relaxed text-slate-400">
              {settings.footer.blurb}
            </p>
            {socials.length > 0 && (
            <div className="mt-3 flex items-center gap-3 text-slate-300 lg:mt-0">
              {socials.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-charcoal-border transition-colors hover:border-brand hover:text-brand"
                >
                  <Icon name={social.icon} className="h-3.5 w-3.5" filled={social.filled} />
                </a>
              ))}
            </div>
            )}
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-2 lg:mb-4 font-display text-xs font-bold uppercase tracking-wider text-white">
              Quick Links
            </h3>
            <ul className="text-xs lg:space-y-2 text-slate-400">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <a href={to(link.href)} className="inline-block min-h-[24px] py-1 transition-colors hover:text-brand">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-2 lg:mb-4 font-display text-xs font-bold uppercase tracking-wider text-white">
              Our Services
            </h3>
            <ul className="text-xs lg:space-y-2 text-slate-400">
              {services.map((service) => (
                <li key={service.title}>
                  <Link href={servicePath(service)} className="inline-block min-h-[24px] py-1 transition-colors hover:text-brand">
                    {service.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-2 lg:mb-4 font-display text-xs font-bold uppercase tracking-wider text-white">
              Company
            </h3>
            <ul className="text-xs lg:space-y-2 text-slate-400">
              {companyLinks.map((link) => (
                <li key={link.label}>
                  <a href={to(link.href)} className="inline-block min-h-[24px] py-1 transition-colors hover:text-brand">
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="mb-2 lg:mb-4 font-display text-xs font-bold uppercase tracking-wider text-white">
              Contact Us
            </h3>
            <ul className="space-y-3 text-xs text-slate-400">
              <li className="flex items-start gap-2.5">
                <Icon name="map-pin" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <span>
                  {settings.company.address.map((line, i) => (
                    <span key={line}>
                      {i > 0 && <br />}
                      {line}
                    </span>
                  ))}
                  {settings.googleReviews.profileUrl && (
                    <a
                      href={settings.googleReviews.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block min-h-[24px] py-1 font-semibold text-brand hover:underline"
                    >
                      View on Google Maps
                    </a>
                  )}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Icon name="phone" className="h-4 w-4 shrink-0 text-brand" />
                <a href={settings.company.phoneHref} className="inline-block min-h-[24px] py-1 font-mono tabular-nums transition-colors hover:text-brand">
                  {settings.company.phone}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Icon name="mail" className="h-4 w-4 shrink-0 text-brand" />
                <a href={`mailto:${settings.company.email}`} className="inline-block min-h-[24px] py-1 transition-colors hover:text-brand">
                  {settings.company.email}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Icon name="clock" className="h-4 w-4 shrink-0 text-brand" />
                <span>{settings.company.hours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-2 lg:mt-8 lg:gap-4 border-t border-charcoal-border pt-6 text-xs text-slate-400 sm:flex-row">
          <p className="text-center sm:text-left">
            {settings.company.copyright}{" "}
            <span className="block lg:ml-2 lg:inline">
              Registered as {LEGAL_NAME}, No. {COMPANY_NUMBER}
            </span>
          </p>
          <div className="flex items-center gap-5">
            <CookieChoice className="min-h-[24px] py-1 transition-colors hover:text-brand" />
            <Link href="/privacy/" className="inline-block min-h-[24px] py-1 transition-colors hover:text-brand">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
