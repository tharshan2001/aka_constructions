import type { Env } from "./env";

/**
 * Editor sign-in without any third-party service.
 *
 * - ADMIN_USERS (secret) lists editors as `email=salt.hash`, comma separated. The hash is PBKDF2-SHA256 of the
 *   password; `npm run admin:user` prints an entry, so the password itself is never stored anywhere.
 * - POST /api/admin/login checks the password and returns a signed session token (HMAC-SHA256 with
 *   ADMIN_SESSION_SECRET) that expires after SESSION_HOURS.
 * - Every other /api/admin call must send that token as `Authorization: Bearer <token>`. The email inside it must
 *   still be listed in ADMIN_USERS, so removing a user locks them out immediately.
 *
 * The token travels in a header and not a cookie because the dashboard and the API can live on different hosts
 * (akabuilders.lk and workers.dev); browsers block cross-site cookies, and a header is not sent automatically,
 * which also rules out cross-site request forgery.
 */
export const SESSION_HOURS = 12;
export const PBKDF2_ITERATIONS = 100_000; // the most Workers allows

const encoder = new TextEncoder();

const toB64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64Url = (input: string) => {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

export async function hashPassword(password: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

/** Builds one ADMIN_USERS entry. Used by scripts/admin-user.mjs and the tests. */
export async function makeUserEntry(email: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${email.trim().toLowerCase()}=${toB64Url(salt)}.${toB64Url(await hashPassword(password, salt))}`;
}

type User = { email: string; salt: Uint8Array; hash: Uint8Array };

export function parseUsers(raw: string | undefined): User[] {
  const users: User[] = [];
  for (const part of (raw ?? "").split(",")) {
    const entry = part.trim();
    const eq = entry.indexOf("=");
    if (eq < 1) continue;
    const [salt, hash] = entry.slice(eq + 1).split(".");
    if (!salt || !hash) continue;
    try {
      users.push({ email: entry.slice(0, eq).toLowerCase(), salt: fromB64Url(salt), hash: fromB64Url(hash) });
    } catch {
      // A malformed entry is skipped rather than breaking sign-in for everyone else.
    }
  }
  return users;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// A fixed throwaway entry, so an unknown email takes as long to reject as a wrong password for a real one.
const DUMMY_SALT = new Uint8Array(16);

/** Returns the editor's email when the password is right, otherwise null. */
export async function checkPassword(env: Env, email: string, password: string): Promise<string | null> {
  const wanted = email.trim().toLowerCase();
  const user = parseUsers(env.ADMIN_USERS).find((u) => u.email === wanted);
  const candidate = await hashPassword(password, user?.salt ?? DUMMY_SALT);
  return user && sameBytes(candidate, user.hash) ? user.email : null;
}

async function hmacKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
}

export async function createSession(env: Env, email: string): Promise<{ token: string; expiresAt: number } | null> {
  if (!env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32) return null;
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_HOURS * 3600;
  const body = toB64Url(encoder.encode(JSON.stringify({ e: email, x: expiresAt })));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(env.ADMIN_SESSION_SECRET, "sign"), encoder.encode(body));
  return { token: `${body}.${toB64Url(new Uint8Array(signature))}`, expiresAt };
}

/**
 * Returns the editor's email, or null when the request is not allowed.
 * Checks the token's signature and expiry, then that the editor is still on the list.
 */
export async function authenticate(request: Request, env: Env): Promise<string | null> {
  // Local development only: never honoured against a real database.
  if (env.STORE === "memory" && env.ADMIN_DEV_EMAIL) return env.ADMIN_DEV_EMAIL;

  if (!env.ADMIN_SESSION_SECRET || env.ADMIN_SESSION_SECRET.length < 32) return null;
  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  try {
    const valid = await crypto.subtle.verify("HMAC", await hmacKey(env.ADMIN_SESSION_SECRET, "verify"), fromB64Url(signature), encoder.encode(body));
    if (!valid) return null;
    const claims = JSON.parse(new TextDecoder().decode(fromB64Url(body))) as { e?: string; x?: number };
    if (!claims.e || !claims.x || claims.x < Math.floor(Date.now() / 1000)) return null;
    const email = claims.e.toLowerCase();
    return parseUsers(env.ADMIN_USERS).some((u) => u.email === email) ? email : null;
  } catch {
    return null;
  }
}
