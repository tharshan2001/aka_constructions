import type { Metadata } from "next";
import Link from "next/link";
import { ContentProvider } from "@/components/site/ContentProvider";
import { Footer } from "@/components/site/Footer";
import { Logo } from "@/components/site/Logo";
import { SiteProvider } from "@/components/site/SiteProvider";
import { settings } from "@/lib/data/settings";

const title = `Privacy | ${settings.company.name}`;
const description = `What ${settings.company.name} collects on this website, and the choices you have.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: settings.company.name, title, description, url: "./", images: ["/og-image.png"] },
};

const heading = "mt-10 font-display text-xl font-bold text-charcoal";
const link = "font-semibold text-brand-ink underline underline-offset-4";

export default function PrivacyPage() {
  const base = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;
  return (
    <div className="site-root min-h-screen bg-white">
      <ContentProvider>
        <SiteProvider>
          <header className="border-b border-charcoal-border bg-charcoal-deep">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
              <Link href="/" aria-label={`${settings.company.name} home`}>
                <Logo />
              </Link>
              <Link href="/" className="text-xs font-bold uppercase tracking-wider text-slate-300 transition-colors hover:text-brand">
                ← Home
              </Link>
            </div>
          </header>
          <main className="mx-auto max-w-3xl px-4 py-12 leading-relaxed text-slate-700 sm:px-6 lg:py-20">
            <h1 className="font-display text-3xl font-extrabold text-charcoal sm:text-4xl">Privacy</h1>

            <h2 className={heading}>When you ask for a quote</h2>
            <p className="mt-3">
              We receive your name, your phone number, the service you chose, the page you were on and how you found us (for
              example Google or Facebook). We use this to call you back about your project.
            </p>

            <h2 className={heading}>Cookies, only if you accept</h2>
            <p className="mt-3">If we have switched these tools on, they start only after you press Accept:</p>
            <ul className="mt-3 list-disc space-y-3 pl-5">
              <li>
                <strong>Microsoft Clarity</strong> records how pages are used, such as taps, scrolling and mouse movement, so
                we can improve the site. The quote form is hidden from these recordings.{" "}
                <a className={link} href="https://privacy.microsoft.com/privacystatement" target="_blank" rel="noopener noreferrer">
                  Microsoft privacy statement
                </a>
              </li>
              <li>
                <strong>Meta Pixel</strong> tells Facebook and Instagram that a page was visited, that Call or Email was
                pressed, or that a quote was requested, so we can measure our ads and show them to past visitors. We do not
                send your name or phone number with it.{" "}
                <a className={link} href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noopener noreferrer">
                  Meta privacy policy
                </a>
              </li>
            </ul>
            <p className="mt-3">
              The site works the same if you decline. You can change your answer at any time with “Cookie choice” at the bottom of
              the page.
            </p>

            <h2 className={heading}>Questions, or want your details removed?</h2>
            <p className="mt-3">
              Email{" "}
              <a className={link} href={`mailto:${settings.company.email}`}>
                {settings.company.email}
              </a>{" "}
              or call{" "}
              <a className={link} href={settings.company.phoneHref}>
                {settings.company.phone}
              </a>
              .
            </p>
          </main>
          <Footer base={base} />
        </SiteProvider>
      </ContentProvider>
    </div>
  );
}
