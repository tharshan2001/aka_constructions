"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/icons";
import { useContent } from "@/components/site/ContentProvider";
import { readAttribution } from "@/lib/attribution";
import { trackEvent } from "@/lib/tracking";

type Props = { prefill: string; onClose: () => void };
type Fields = { name: string; phone: string; service: string };
type Errors = Partial<Record<"name" | "phone", string>>;
type Status = "idle" | "sending" | "sent" | "mailto";

const DRAFT_KEY = "bc-quote-draft";
const NOT_SURE = "Not sure yet";
const input =
  "w-full min-h-[48px] rounded-lg border bg-white px-4 py-3 text-base text-charcoal placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand";
const label = "mb-1.5 block text-sm font-semibold text-charcoal";

const validate = (f: Fields): Errors => {
  const errors: Errors = {};
  if (!f.name.trim()) errors.name = "Please tell us your name.";
  const digits = f.phone.replace(/\D/g, "");
  if (!f.phone.trim()) errors.phone = "We need a number to call you back.";
  else if (digits.length < 7 || digits.length > 15 || /[^\d\s()+\-.]/.test(f.phone))
    errors.phone = "That doesn't look like a phone number. Example: 077 123 4567";
  return errors;
};

function loadDraft(): Partial<Fields> {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function QuoteModal({ prefill, onClose }: Props) {
  const { settings, services } = useContent();
  const serviceOptions = services.map((service) => service.title);
  const isService = serviceOptions.includes(prefill);
  // A prefill that is not one of the services (e.g. "Project Portfolio Inquiry") is sent as context.
  const interest = prefill && !isService ? prefill : "";
  const [fields, setFields] = useState<Fields>(() => {
    const draft = loadDraft();
    return {
      name: draft.name ?? "",
      phone: draft.phone ?? "",
      service: isService ? prefill : (draft.service ?? NOT_SURE),
    };
  });
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof Fields, boolean>>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [submitError, setSubmitError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  // Focus the first field, and give focus back to the button that opened the modal.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    nameRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  // Keep what the visitor typed if they close by accident.
  useEffect(() => {
    if (status === "sent") return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(fields));
    } catch {}
  }, [fields, status]);

  const set = (key: keyof Fields, value: string) => {
    const next = { ...fields, [key]: value };
    setFields(next);
    if (touched[key]) setErrors(validate(next));
  };
  const blur = (key: keyof Fields) => {
    setTouched((t) => ({ ...t, [key]: true }));
    setErrors(validate(fields));
  };

  const trapTab = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !dialogRef.current) return;
    const items = [
      ...dialogRef.current.querySelectorAll<HTMLElement>(
        "a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary",
      ),
    ].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validate(fields);
    setErrors(found);
    setTouched({ name: true, phone: true });
    if (found.name) return nameRef.current?.focus();
    if (found.phone) return phoneRef.current?.focus();
    const data = new FormData(event.currentTarget);
    if (data.get("botcheck")) return; // honeypot: bots fill hidden fields

    const { endpoint, accessKey, notifyEmail } = settings.forms;
    const payload = { ...fields, interest, source: window.location.pathname, ...readAttribution() };
    setSubmitError("");

    if (!endpoint) {
      // No form service configured yet: hand off to the visitor's email app, and say so.
      const body = Object.entries(payload)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n");
      window.location.href = `mailto:${notifyEmail}?subject=${encodeURIComponent(
        "Quote request",
      )}&body=${encodeURIComponent(body)}`;
      setStatus("mailto");
      return;
    }

    const body = new FormData();
    Object.entries(payload).forEach(([k, v]) => body.set(k, v));
    if (accessKey) body.set("access_key", accessKey);
    body.set("subject", "New quote request from the website");
    setStatus("sending");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { Accept: "application/json" }, body });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {}
      setStatus("sent");
      trackEvent("Lead");
    } catch {
      setStatus("idle");
      setSubmitError(`That didn't send. Your details are still here, so please try again, or call ${settings.company.phone}.`);
    }
  };

  const phoneLink = (
    <a href={settings.company.phoneHref} className="font-semibold text-charcoal underline decoration-brand underline-offset-4">
      {settings.company.phone}
    </a>
  );

  return (
    <div
      id="quote-modal"
      data-clarity-mask="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal-deep/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-title"
        onKeyDown={trapTab}
        className="modal-enter max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between bg-charcoal px-5 py-4 sm:px-6 sm:py-5">
          <div>
            <h3 id="quote-title" className="font-display text-xl font-bold text-white">
              {status === "sent" || status === "mailto" ? "Thank you" : "Get a free quote"}
            </h3>
            {status === "idle" || status === "sending" ? (
              <p className="mt-0.5 text-sm text-slate-300">Tell us who you are and what you need. We’ll call you back.</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote form"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-brand hover:text-charcoal-deep"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        {status === "sent" && (
          <div className="p-6 text-center" role="status">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand text-charcoal-deep">
              <Icon name="check" className="h-7 w-7" />
            </div>
            <p className="mt-4 font-display text-lg font-bold text-charcoal">
              Got it, {fields.name.trim().split(/\s+/)[0]}.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Our team will call you on <strong>{fields.phone.trim()}</strong> within 24 hours.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-lg bg-brand py-3.5 text-sm font-bold text-charcoal-deep hover:bg-brand-hover"
            >
              Done
            </button>
          </div>
        )}

        {status === "mailto" && (
          <div className="p-6 text-center" role="status">
            <p className="font-display text-lg font-bold text-charcoal">Your email app should have opened.</p>
            <p className="mt-2 text-sm text-slate-600">
              Press send there and we’ll get your request. Nothing opened? Email{" "}
              <a className="font-semibold underline decoration-brand underline-offset-4" href={`mailto:${settings.forms.notifyEmail}`}>
                {settings.forms.notifyEmail}
              </a>{" "}
              or call {phoneLink}.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-lg bg-brand py-3.5 text-sm font-bold text-charcoal-deep hover:bg-brand-hover"
            >
              Close
            </button>
          </div>
        )}

        {(status === "idle" || status === "sending") && (
          <form noValidate onSubmit={submit} className="space-y-4 p-5 sm:p-6">
            <div>
              <label htmlFor="quote-name" className={label}>
                Your name
              </label>
              <input
                ref={nameRef}
                id="quote-name"
                name="name"
                type="text"
                autoComplete="name"
                autoCapitalize="words"
                enterKeyHint="next"
                required
                aria-required="true"
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "quote-name-err" : undefined}
                value={fields.name}
                onChange={(e) => set("name", e.target.value)}
                onBlur={() => blur("name")}
                className={`${input} ${errors.name ? "border-red-500" : "border-slate-300"}`}
              />
              {errors.name && (
                <p id="quote-name-err" className="mt-1 text-sm text-red-600">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="quote-phone" className={label}>
                Phone number
              </label>
              <input
                ref={phoneRef}
                id="quote-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                enterKeyHint="next"
                placeholder="077 123 4567"
                required
                aria-required="true"
                aria-invalid={!!errors.phone}
                aria-describedby={errors.phone ? "quote-phone-err" : undefined}
                value={fields.phone}
                onChange={(e) => set("phone", e.target.value)}
                onBlur={() => blur("phone")}
                className={`${input} ${errors.phone ? "border-red-500" : "border-slate-300"}`}
              />
              {errors.phone && (
                <p id="quote-phone-err" className="mt-1 text-sm text-red-600">
                  {errors.phone}
                </p>
              )}
            </div>

            <fieldset>
              <legend className={label}>What do you need?</legend>
              <div className="flex flex-wrap gap-2">
                {[...serviceOptions, NOT_SURE].map((option) => (
                  <div key={option}>
                    <input
                      id={`svc-${option}`}
                      type="radio"
                      name="service"
                      value={option}
                      checked={fields.service === option}
                      onChange={() => set("service", option)}
                      className="peer sr-only"
                    />
                    <label
                      htmlFor={`svc-${option}`}
                      className="flex min-h-[44px] cursor-pointer items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-charcoal transition-colors hover:border-brand peer-checked:border-brand peer-checked:bg-brand peer-checked:text-charcoal-deep peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2"
                    >
                      {option}
                    </label>
                  </div>
                ))}
              </div>
            </fieldset>

            <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

            {submitError && (
              <p role="alert" className="text-sm font-semibold text-red-600">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={status === "sending"}
              className="w-full min-h-[52px] rounded-lg bg-brand py-3.5 text-sm font-bold text-charcoal-deep shadow transition-all hover:bg-brand-hover disabled:opacity-60"
            >
              {status === "sending" ? "Sending…" : "Request my free quote"}
            </button>
            <p className="text-center text-sm text-slate-500">Prefer to talk now? Call {phoneLink}</p>
          </form>
        )}
      </div>
    </div>
  );
}
