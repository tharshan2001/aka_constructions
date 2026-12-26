import type { Lead, LeadStatus } from "@/lib/admin-api";

/** One wording for every lead status, used by the badge, the select and the filters. */
export const STATUS_LABEL: Record<LeadStatus, string> = { new: "New", contacted: "Contacted", quoted: "Quote sent", won: "Won", closed: "Closed" };
export const STATUSES: LeadStatus[] = ["new", "contacted", "quoted", "won", "closed"];
export const isDone = (status: LeadStatus) => status === "won" || status === "closed";

/** The editor's own calendar day as YYYY-MM-DD, `ahead` days from now. */
export function localDay(ahead = 0, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "Call back today", "Call back tomorrow" or "Call back 3 Jan 2027". */
export function reminderLabel(day: string) {
  if (day <= localDay()) return "Call back today";
  if (day === localDay(1)) return "Call back tomorrow";
  return `Call back ${dateOnly(`${day}T00:00:00`)}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Whole days a new request has waited, or 0 when it is recent or already handled. */
export const daysWaiting = (lead: Lead, now = Date.now()) => (lead.status === "new" ? Math.floor((now - new Date(lead.createdAt).getTime()) / DAY_MS) : 0);

const FULL = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const DAY_ONLY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** "21 Dec 2026, 11:58 pm": the same everywhere and never ambiguous between day and month. */
export const dateTime = (iso: string | number | Date) => FULL.format(new Date(iso)).replace(/\b(am|pm)\b/i, (m) => m.toLowerCase());
export const dateOnly = (iso: string | number | Date) => DAY_ONLY.format(new Date(iso));

/** "just now", "5 min ago", "3 h ago", "2 days ago", then a plain date. */
export function timeAgo(iso: string | number | Date, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days} day${days === 1 ? "" : "s"} ago`;
  return dateOnly(iso);
}

/** A phone number reduced to what a tel: link accepts. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** A WhatsApp chat link, or null for a number that cannot have WhatsApp (a Sri Lankan landline). */
export function whatsappHref(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  const local = digits.replace(/^(94|0)/, "");
  if (/^7\d{8}$/.test(local)) return `https://wa.me/94${local}`;
  return phone.trim().startsWith("+") && !digits.startsWith("94") ? `https://wa.me/${digits}` : null;
}

/** "aha.rao@firm.lk" -> "Aha Rao" */
export function nameFromEmail(email: string) {
  const local = email.split("@")[0] ?? "";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ") || "Editor";
}

const CHANNEL_LABEL: Record<string, string> = {
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  facebook: "Facebook",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  youtube: "YouTube",
  linkedin: "LinkedIn",
  twitter: "X (Twitter)",
  direct: "Direct (typed the address or saved link)",
  unknown: "Not recorded",
};

/** Plain-words name for how a visitor found the site. Tagged links ("utm_source=flyer") show as typed. */
export const channelLabel = (channel: string | undefined) => {
  const key = (channel ?? "").trim();
  return CHANNEL_LABEL[key] ?? (key ? key.charAt(0).toUpperCase() + key.slice(1) : CHANNEL_LABEL.unknown);
};
