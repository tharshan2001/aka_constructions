// Microsoft Clarity (heatmaps, recordings) and the Meta Pixel (Facebook and Instagram ads).
// Neither is loaded until its ID is saved in the dashboard AND the visitor presses Accept.
// Never pass a visitor's name, phone number or anything else they typed to these functions.

export type TrackingIds = { clarityId: string; metaPixelId: string };
export type Consent = "granted" | "denied" | "ask";

type Queue = ((...args: unknown[]) => void) & { q?: unknown[]; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown; callMethod?: (...args: unknown[]) => void };
type TrackingWindow = Window & { clarity?: Queue; fbq?: Queue; _fbq?: Queue };

const KEY = "aka-consent";
const listeners = new Set<() => void>();
let reopened = false;

export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function readConsent(): Consent {
  if (reopened) return "ask";
  // A browser-wide "do not share my data" signal is an answer: do not ask again.
  if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return "denied";
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "granted" || saved === "denied" ? saved : "ask";
  } catch {
    return "denied"; // The answer could not be remembered, so do not ask on every page.
  }
}

/** Shows the choice again, from the link in the footer. */
export function reopenConsent() {
  reopened = true;
  listeners.forEach((listener) => listener());
}

const started = () => !!((window as TrackingWindow).clarity || (window as TrackingWindow).fbq);

export function saveConsent(consent: "granted" | "denied") {
  reopened = false;
  try {
    localStorage.setItem(KEY, consent);
  } catch {}
  if (consent === "denied" && started()) {
    const w = window as TrackingWindow;
    w.clarity?.("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
    w.fbq?.("consent", "revoke");
    const root = location.hostname.split(".").slice(-2).join(".");
    for (const name of ["_clck", "_clsk", "_fbp", "_fbc"]) {
      for (const domain of ["", `; domain=${location.hostname}`, `; domain=.${root}`]) document.cookie = `${name}=; max-age=0; path=/${domain}`;
    }
    location.reload(); // The only way to unload a script that is already running.
    return;
  }
  listeners.forEach((listener) => listener());
}

function load(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

/** Starts whichever tools have an ID. Safe to call again: each one starts once per page load. */
export function startTracking({ clarityId, metaPixelId }: TrackingIds) {
  const w = window as TrackingWindow;
  if (/^[a-z0-9]+$/.test(clarityId) && !w.clarity) {
    const clarity: Queue = (...args) => void (clarity.q = clarity.q ?? []).push(args);
    w.clarity = clarity;
    clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
    load(`https://www.clarity.ms/tag/${clarityId}`);
  }
  if (/^\d+$/.test(metaPixelId) && !w.fbq) {
    const fbq: Queue = (...args) => (fbq.callMethod ? fbq.callMethod(...args) : void fbq.queue!.push(args));
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    w.fbq = w._fbq = fbq;
    load("https://connect.facebook.net/en_US/fbevents.js");
    fbq("set", "autoConfig", false, metaPixelId); // Only the events below, not every button press.
    fbq("init", metaPixelId);
    fbq("track", "PageView");
  }
}

/** Lead = a quote request was received. Contact = Call, Email or WhatsApp was pressed. */
export function trackEvent(name: "Lead" | "Contact" | "QuoteOpened", method?: string) {
  const w = window as TrackingWindow;
  w.clarity?.("event", method ? `${name}_${method}` : name);
  if (name !== "QuoteOpened") w.fbq?.("track", name, method ? { content_category: method } : {});
}
