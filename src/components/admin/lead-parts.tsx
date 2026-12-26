"use client";

import { MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, type Lead, type LeadPatch, type LeadStatus } from "@/lib/admin-api";
import { STATUS_LABEL, daysWaiting, isDone, localDay, reminderLabel, telHref, whatsappHref } from "./format";

const TONE: Record<LeadStatus | "late", string> = {
  new: "bg-orange-50 text-orange-900",
  contacted: "bg-blue-50 text-blue-900",
  quoted: "bg-amber-50 text-amber-900",
  won: "bg-green-50 text-green-900",
  closed: "bg-secondary text-secondary-foreground",
  late: "bg-red-50 text-red-800",
};

/** The one thing worth knowing about a request at a glance: a due call, a long wait, or else its stage. */
export function LeadTag({ lead }: { lead: Lead }) {
  const waited = daysWaiting(lead);
  const due = !!lead.remindOn && !isDone(lead.status) && lead.remindOn <= localDay();
  const [tone, text]: [LeadStatus | "late", string] = due
    ? ["contacted", reminderLabel(lead.remindOn!)]
    : waited > 0 && !lead.remindOn
      ? ["late", `Waiting ${waited} day${waited === 1 ? "" : "s"}`]
      : [lead.status, STATUS_LABEL[lead.status]];
  return <span className={`inline-block shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${TONE[tone]}`}>{text}</span>;
}

export const jobLine = (lead: Lead) => [lead.service, lead.interest].filter(Boolean).join(" · ");

/** Call and WhatsApp. On a phone they share the row and are big enough for a thumb. */
export function ContactButtons({ lead, children }: { lead: Lead; children?: React.ReactNode }) {
  const chat = whatsappHref(lead.phone);
  const size = "min-h-11 flex-1 px-3 sm:min-h-9 sm:flex-none";
  return (
    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
      <Button asChild size="sm" className={size}>
        <a href={telHref(lead.phone)} aria-label={`Call ${lead.name} on ${lead.phone}`}>
          <Phone /> Call
        </a>
      </Button>
      {chat && (
        <Button asChild size="sm" variant="outline" className={`${size} text-green-800 hover:text-green-900`}>
          <a href={chat} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${lead.name}`}>
            <MessageCircle /> WhatsApp
          </a>
        </Button>
      )}
      {children}
    </div>
  );
}

/**
 * Saves a change to a request and offers Undo, because a slip of the thumb is easy. `apply` shows the change at once and
 * puts the old values back if saving fails.
 */
export async function changeLead(lead: Lead, patch: LeadPatch, message: string, apply: (patch: LeadPatch) => void, saved: () => void) {
  const before = Object.fromEntries(Object.keys(patch).map((key) => [key, lead[key as keyof LeadPatch] ?? (key === "remindOn" ? null : "")])) as LeadPatch;
  const id = `lead-${lead.id}`;
  const run = async (next: LeadPatch, back: LeadPatch) => {
    apply(next);
    try {
      await api.updateLead(lead.id, next);
      saved();
      return true;
    } catch {
      apply(back);
      toast.error(`Could not update ${lead.name}. Nothing changed.`, { id, duration: 8000 });
      return false;
    }
  };
  if (await run(patch, before)) {
    toast.success(message, { id, action: { label: "Undo", onClick: () => void run(before, patch) } });
  }
}
