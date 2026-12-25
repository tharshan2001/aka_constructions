import type { Context, Next } from "hono";
import type { Env } from "./env";

/**
 * The visitor's network, for rate limits. One home or server gets a whole block of IPv6 addresses (a /64) and can use a
 * new one for every request, so those count as one visitor. IPv4 addresses are used as they are.
 */
export function clientNetwork(c: Context): string {
  const ip = c.req.header("cf-connecting-ip") ?? "unknown";
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.toLowerCase().split("::") as [string, string | undefined];
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const groups = tail === undefined ? start : [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/**
 * Turns floods away before any database work, using Cloudflare's free counters (see "ratelimits" in wrangler.jsonc).
 * They are approximate and kept per Cloudflare location; the exact limits in the database still apply afterwards.
 */
export const throttle = (name: "API_LIMIT" | "FORM_LIMIT") => async (c: Context<{ Bindings: Env }>, next: Next) => {
  // A broken counter must not take the site's API down.
  const outcome = await c.env[name]?.limit({ key: clientNetwork(c) }).catch(() => null);
  if (outcome && !outcome.success) {
    c.header("Retry-After", "60");
    return c.json({ ok: false, error: "rate_limited", message: "Too many requests. Wait a minute and try again.", retryAfterSeconds: 60 }, 429);
  }
  await next();
};

export async function hashIp(ip: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function allowedOrigin(origin: string, env: Env): boolean {
  return env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean).includes(origin);
}

/** Verifies a Cloudflare Turnstile token. Skipped entirely when TURNSTILE_SECRET is not set. */
export async function verifyTurnstile(env: Env, token: unknown, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return true;
  if (typeof token !== "string" || !token) return false;
  const body = new FormData();
  body.set("secret", env.TURNSTILE_SECRET);
  body.set("response", token);
  if (ip !== "unknown") body.set("remoteip", ip);
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch {
    return false; // fail closed: a broken CAPTCHA check must not let spam through
  }
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
