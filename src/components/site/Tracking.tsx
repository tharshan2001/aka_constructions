"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { useContent } from "@/components/site/ContentProvider";
import { readConsent, reopenConsent, saveConsent, startTracking, subscribeConsent, trackEvent } from "@/lib/tracking";

const useConsent = () => useSyncExternalStore(subscribeConsent, readConsent, () => "denied" as const);

const CONTACT_LINKS: [RegExp, string][] = [
  [/^tel:/, "phone"],
  [/^mailto:/, "email"],
  [/^https:\/\/(wa\.me|api\.whatsapp\.com)\//, "whatsapp"],
];

/** Asks before any visitor tracking starts. Shows nothing while no tracking ID is saved in the dashboard. */
export function Tracking() {
  const { clarityId, metaPixelId } = useContent().settings.tracking;
  const consent = useConsent();
  const enabled = !!(clarityId || metaPixelId);

  useEffect(() => {
    if (enabled && consent === "granted") startTracking({ clarityId, metaPixelId });
  }, [enabled, consent, clarityId, metaPixelId]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const href = (event.target as Element | null)?.closest?.("a[href]")?.getAttribute("href") ?? "";
      const method = CONTACT_LINKS.find(([pattern]) => pattern.test(href))?.[1];
      if (method) trackEvent("Contact", method);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (!enabled || consent !== "ask") return null;
  const button = "min-h-[44px] flex-1 rounded-lg border border-brand px-5 text-sm font-bold transition-colors sm:flex-none";
  return (
    <section
      aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-3 z-40 rounded-xl border border-charcoal-border bg-charcoal p-4 text-white shadow-2xl sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-md"
    >
      <p className="text-sm leading-relaxed text-slate-200">
        May we use cookies to see how the site is used{metaPixelId ? " and to measure our Facebook and Instagram ads" : ""}?{" "}
        <Link href="/privacy/" className="font-semibold text-brand underline underline-offset-4">
          Read more
        </Link>
      </p>
      <div className="mt-3 flex gap-3">
        <button type="button" onClick={() => saveConsent("denied")} className={`${button} text-white hover:bg-white/10`}>
          Decline
        </button>
        <button type="button" onClick={() => saveConsent("granted")} className={`${button} text-white hover:bg-white/10`}>
          Accept
        </button>
      </div>
    </section>
  );
}

/** Lets visitors change their answer later. */
export function CookieChoice({ className }: { className?: string }) {
  const { clarityId, metaPixelId } = useContent().settings.tracking;
  if (!clarityId && !metaPixelId) return null;
  return (
    <button type="button" onClick={reopenConsent} className={className}>
      Cookie choice
    </button>
  );
}
