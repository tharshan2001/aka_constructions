import { Icon } from "@/components/icons";
import type { IconName } from "@/components/icons";
import { Logo } from "@/components/site/Logo";
import { settings } from "@/lib/data/settings";

const quickLinks = [
  { label: "Home", href: "#home" },
  { label: "About Us", href: "#about" },
  { label: "Services", href: "#services" },
  { label: "Projects", href: "#projects" },
  { label: "Our Process", href: "#process" },
  { label: "Careers", href: "#footer" },
  { label: "Contact Us", href: "#footer" },
];

const serviceLinks = [
  "Commercial Construction",
  "Residential Construction",
  "Industrial Construction",
  "Renovation & Remodeling",
  "Design & Build",
  "Project Management",
];

const companyLinks = [
  { label: "About AKA", href: "#about" },
  { label: "Our Team", href: "#about" },
  { label: "Why Choose Us", href: "#about" },
  { label: "Sustainability", href: "#about" },
  { label: "News & Insights", href: "#projects" },
  { label: "Careers", href: "#footer" },
];

const socials: { label: string; icon: IconName; filled?: boolean }[] = [
  { label: "Facebook", icon: "facebook", filled: true },
  { label: "Instagram", icon: "instagram" },
  { label: "LinkedIn", icon: "linkedin", filled: true },
  { label: "YouTube", icon: "youtube", filled: true },
];

export function Footer({ base = "" }: { base?: string }) {
  const to = (href: string) => (href.startsWith("#") ? `${base}${href}` : href);
  return (
    <footer id="footer" className="border-t border-charcoal-border bg-charcoal-deep text-slate-300">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <a href={to("#home")} aria-label={`${settings.company.name} home`}>
              <Logo compact showTagline />
            </a>
            <p className="mb-5 mt-4 max-w-xs text-xs leading-relaxed text-slate-400">
              {settings.footer.blurb}
            </p>
            <div className="flex items-center gap-3 text-slate-300">
              {socials.map((social) => (
                <a
                  key={social.label}
                  href={to("#footer")}
                  aria-label={social.label}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-charcoal-border transition-colors hover:border-brand hover:text-brand"
                >
                  <Icon name={social.icon} className="h-3.5 w-3.5" filled={social.filled} />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-4 font-display text-xs font-bold uppercase tracking-wider text-white">
              Quick Links
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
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
            <h3 className="mb-4 font-display text-xs font-bold uppercase tracking-wider text-white">
              Our Services
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              {serviceLinks.map((link) => (
                <li key={link}>
                  <a href={to("#services")} className="inline-block min-h-[24px] py-1 transition-colors hover:text-brand">
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <h3 className="mb-4 font-display text-xs font-bold uppercase tracking-wider text-white">
              Company
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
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
            <h3 className="mb-4 font-display text-xs font-bold uppercase tracking-wider text-white">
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

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-charcoal-border pt-6 text-xs text-slate-400 sm:flex-row">
          <p>{settings.company.copyright}</p>
          <div className="flex items-center gap-6">
            <a href={to("#footer")} className="inline-block min-h-[24px] py-1 transition-colors hover:text-brand">
              Privacy Policy
            </a>
            <span aria-hidden="true" className="h-3 w-px bg-charcoal-border" />
            <a href={to("#footer")} className="inline-block min-h-[24px] py-1 transition-colors hover:text-brand">
              Terms &amp; Conditions
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
