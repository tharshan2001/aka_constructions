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
  /** Cloudflare Access team domain, e.g. "company.cloudflareaccess.com". */
  ACCESS_TEAM_DOMAIN?: string;
  /** Audience tag of the Access application that protects /admin and /api/admin. */
  ACCESS_AUD?: string;
  /** Comma-separated editor emails allowed to use the admin API. */
  ADMIN_EMAILS?: string;
  /** Local development only (needs STORE=memory): act as this editor without Access. */
  ADMIN_DEV_EMAIL?: string;
  /** Cloudflare Pages deploy hook URL (secret). Unset = Publish returns 501. */
  DEPLOY_HOOK_URL?: string;
};
