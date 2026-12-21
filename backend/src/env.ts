export type Env = {
  /** Comma-separated browser origins allowed to call the API. */
  ALLOWED_ORIGINS: string;
  /** MongoDB connection string (secret). Use a least-privilege user. */
  MONGODB_URI?: string;
  MONGODB_DB?: string;
  /** "memory" = in-memory store for local dev/tests only. */
  STORE?: string;
  /** Random string used to hash visitor IPs (secret). */
  IP_SALT?: string;
  /** Protects the /api/_spike diagnostics route (secret). Unset = route disabled. */
  SPIKE_KEY?: string;
  /** Cloudflare Turnstile secret. Unset = CAPTCHA check skipped. */
  TURNSTILE_SECRET?: string;
};
