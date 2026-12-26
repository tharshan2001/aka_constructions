"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, type Lead, type LeadPatch } from "@/lib/admin-api";
import { ContactButtons, LeadTag } from "./lead-parts";
import { STATUSES, STATUS_LABEL, channelLabel, dateTime, isDone, localDay, nameFromEmail, reminderLabel } from "./format";
import { hrefFor } from "./nav";

const NOTE_MAX = 500;

type Props = {
  lead: Lead;
  /** Saves with an Undo. */
  onPatch: (patch: LeadPatch, message: string) => void;
  /** The change is already saved (notes). */
  onChanged: (change: Partial<Lead>) => void;
};

/** Everything about one request: how to reach them, where it is up to, when to call again and what was said. */
export function LeadDetail({ lead, onPatch, onChanged }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const noteId = useId();
  const dateId = useId();

  // On a phone this replaces the list, so start reading here.
  useEffect(() => {
    if (window.matchMedia("(max-width: 1023px)").matches) heading.current?.focus();
  }, []);

  const remind = (day: string | null) => onPatch({ remindOn: day }, day ? `${reminderLabel(day)}: saved.` : "Reminder removed.");

  async function addNote() {
    const note = text.trim();
    if (!note || busy) return;
    setBusy(true);
    try {
      const saved = await api.addLeadNote(lead.id, note);
      onChanged({ notes: [saved, ...(lead.notes ?? [])] });
      setText("");
    } catch {
      toast.error("Could not save that note. Your text is still here, so try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeNote(at: string) {
    try {
      await api.removeLeadNote(lead.id, at);
      onChanged({ notes: (lead.notes ?? []).filter((n) => n.at !== at) });
      toast.success("Note deleted.");
    } catch {
      toast.error("Could not delete that note. Try again.");
    }
  }

  const facts: [string, string][] = [
    ["Service", lead.service],
    ["Job", lead.interest || "Not filled in"],
    ["Found you on", channelLabel(lead.channel)],
    ["Received", dateTime(lead.createdAt)],
  ];
  const notes = lead.notes ?? [];

  return (
    <article className="rounded-lg border bg-card p-4 sm:p-5" aria-labelledby="lead-name">
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2 min-h-11 lg:hidden">
        <a href={hrefFor({ kind: "leads" })}>
          <ArrowLeft /> All requests
        </a>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h2 id="lead-name" ref={heading} tabIndex={-1} className="flex flex-wrap items-center gap-2 text-lg font-semibold outline-none">
            <span className="break-words">{lead.name}</span> <LeadTag lead={lead} />
          </h2>
          <p className="tabular-nums text-muted-foreground">{lead.phone}</p>
        </div>
        <ContactButtons lead={lead} />
      </div>

      <h3 className="mb-2 mt-5 text-sm font-semibold">Where is this up to?</h3>
      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap" role="group" aria-label="Stage">
        {STATUSES.map((status) => (
          <Button
            key={status}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={lead.status === status}
            className="min-h-11 flex-1 whitespace-nowrap px-3 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background sm:min-h-9"
            onClick={() => lead.status !== status && onPatch({ status }, `${lead.name}: ${STATUS_LABEL[status].toLowerCase()}.`)}
          >
            {STATUS_LABEL[status]}
          </Button>
        ))}
      </div>

      <dl className="my-5 grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>

      {!isDone(lead.status) && (
        <div className="mb-5">
          <Label htmlFor={dateId} className="mb-2 block font-semibold">
            Remind me to call
          </Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input id={dateId} type="date" min={localDay()} value={lead.remindOn ?? ""} onChange={(e) => remind(e.target.value || null)} className="h-11 w-44 sm:h-9" />
            {!lead.remindOn && (
              <>
                <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => remind(localDay(1))}>
                  Tomorrow
                </Button>
                <Button type="button" size="sm" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => remind(localDay(7))}>
                  In a week
                </Button>
              </>
            )}
            {lead.remindOn && (
              <Button type="button" size="sm" variant="ghost" className="min-h-11 sm:min-h-9" onClick={() => remind(null)}>
                Remove reminder
              </Button>
            )}
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">On that day the request is on your Overview list.</p>
        </div>
      )}

      <Label htmlFor={noteId} className="mb-2 block font-semibold">
        Add a note
      </Label>
      <Textarea id={noteId} value={text} onChange={(e) => setText(e.target.value)} maxLength={NOTE_MAX} rows={2} placeholder="What did they say?" />
      <Button type="button" size="sm" variant="outline" className="mt-2 min-h-11 sm:min-h-9" onClick={addNote} disabled={busy || !text.trim()}>
        {busy ? "Saving" : "Save note"}
      </Button>

      {(notes.length > 0 || lead.note) && (
        <ul className="mt-4 divide-y border-t" aria-label="Notes">
          {notes.map((note) => (
            <li key={note.at} className="flex items-start justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="whitespace-pre-wrap break-words">{note.text}</p>
                <p className="text-muted-foreground">
                  {dateTime(note.at)}, {nameFromEmail(note.by)}
                </p>
              </div>
              <Button type="button" size="icon" variant="ghost" className="size-11 shrink-0 text-muted-foreground sm:size-8" aria-label={`Delete note: ${note.text.slice(0, 40)}`} onClick={() => removeNote(note.at)}>
                <Trash2 />
              </Button>
            </li>
          ))}
          {lead.note && (
            <li className="flex items-start justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="whitespace-pre-wrap break-words">{lead.note}</p>
                <p className="text-muted-foreground">Earlier note</p>
              </div>
              <Button type="button" size="icon" variant="ghost" className="size-11 shrink-0 text-muted-foreground sm:size-8" aria-label="Delete the earlier note" onClick={() => onPatch({ note: "" }, "Note deleted.")}>
                <Trash2 />
              </Button>
            </li>
          )}
        </ul>
      )}
    </article>
  );
}
