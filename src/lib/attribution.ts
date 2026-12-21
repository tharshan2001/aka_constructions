// Remembers where a visitor came from (first visit in this tab) so the quote request can say how they found the site.
// sessionStorage only: no cookie, nothing is sent anywhere until the visitor submits the quote form.

const KEY = "bc-attribution";

export type Attribution = { channel: string; campaign: string };

/** Referrer host -> short, readable channel name. Anything not listed shows as its own host name. */
const KNOWN: [RegExp, string][] = [
  [/(^|\.)google\./, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)linkedin\.com$/, "linkedin"],
  [/(^|\.)(twitter\.com|t\.co|x\.com)$/, "twitter"],
];

/** Lowercase, printable characters only, so a hand-typed tag cannot smuggle markup or break a spreadsheet. */
const clean = (value: string | null | undefined, max: number) =>
  (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9 ._-]/g, "")
    .trim()
    .slice(0, max);

export function classify(url: string, referrer: string): Attribution {
  const params = new URL(url).searchParams;
  const tagged = clean(params.get("utm_source"), 60);
  const campaign = clean(params.get("utm_campaign"), 100);
  if (tagged) return { channel: tagged, campaign };

  let host = "";
  try {
    host = referrer ? new URL(referrer).hostname.replace(/^www\./, "") : "";
  } catch {}
  if (!host || host === new URL(url).hostname.replace(/^www\./, "")) return { channel: "direct", campaign };
  const known = KNOWN.find(([pattern]) => pattern.test(host));
  return { channel: known ? known[1] : clean(host, 60), campaign };
}

/** Call once when the site loads. Keeps the first source of the visit; later pages do not overwrite it. */
export function captureAttribution() {
  try {
    if (sessionStorage.getItem(KEY)) return;
    sessionStorage.setItem(KEY, JSON.stringify(classify(window.location.href, document.referrer)));
  } catch {}
}

export function readAttribution(): Attribution {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<Attribution> | null;
    if (saved && typeof saved.channel === "string") return { channel: saved.channel, campaign: saved.campaign ?? "" };
  } catch {}
  return { channel: "", campaign: "" };
}
