// Shape of a quote request. Shared so the website form and the API agree on the rules.
import { z } from "zod";

export const NOT_SURE = "Not sure yet";

export const PHONE_MESSAGE = "That doesn't look like a phone number. Example: 077 123 4567";

export function isPhone(value) {
  const digits = value.replace(/\D/g, "");
  return /^[\d\s()+\-.]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

export const makeQuoteSchema = (services) =>
  z.object({
    name: z.string().trim().min(1, "Please tell us your name.").max(100, "That name is too long."),
    phone: z.string().trim().min(1, "We need a number to call you back.").max(30, PHONE_MESSAGE).refine(isPhone, PHONE_MESSAGE),
    service: z.enum([...services, NOT_SURE], "Please choose one of the options.").default(NOT_SURE),
    interest: z.string().trim().max(120).default(""),
    source: z
      .string()
      .trim()
      .max(200)
      .refine((v) => v === "" || v.startsWith("/"), "invalid source")
      .default(""),
    // How the visitor found the site: a utm_source tag, a known referrer, or "direct". Short plain text only.
    channel: z.string().trim().max(60).regex(/^[a-z0-9 ._-]*$/, "invalid channel").default(""),
    campaign: z.string().trim().max(100).regex(/^[a-z0-9 ._-]*$/, "invalid campaign").default(""),
  });
