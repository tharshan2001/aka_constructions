type RateLimiter = { limit(options: { key: string }): Promise<{ success: boolean }> };

export type Env = {
  /** Cloudflare's request counters (`ratelimits` in wrangler.jsonc): everything, and public forms. Unset = not limited here. */
  API_LIMIT?: RateLimiter;
  FORM_LIMIT?: RateLimiter;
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
  /** Editors who may sign in to the dashboard: `email=salt.hash`, comma separated (secret). Make entries with `npm run admin:user`. */
  ADMIN_USERS?: string;
  /** Random string (32+ characters) that signs dashboard sessions (secret). Changing it signs everyone out. */
  ADMIN_SESSION_SECRET?: string;
  /** Sends password emails (Cloudflare Email Sending, `send_email` in wrangler.jsonc). Unset = "Forgot password" is off. */
  EMAIL?: { send(message: { from: { email: string; name: string }; to: string; subject: string; text: string }): Promise<unknown> };
  /** Address password emails come from. Its domain must be set up for Email Sending in Cloudflare. */
  EMAIL_FROM?: string;
  /** The dashboard's address, used in reset links. Fixed here so a request can never choose where a link points. */
  ADMIN_URL?: string;
  /** Local development only (needs STORE=memory): act as this editor without signing in. */
  ADMIN_DEV_EMAIL?: string;
  /** Publish option A (recommended): start the "Deploy site" GitHub Actions workflow. "owner/repo". */
  GITHUB_REPO?: string;
  /** Fine-grained token: this one repo, Actions "write" only (secret). */
  GITHUB_DISPATCH_TOKEN?: string;
  /** Workflow file to start (default deploy-site.yml) and branch to run it on (default main). */
  GITHUB_WORKFLOW?: string;
  GITHUB_REF?: string;
  /** Nightly backup: fine-grained token for the same repo with "Contents: Read and write" only (secret). Not used for images any more: those live in the database. */
  GITHUB_MEDIA_TOKEN?: string;
  /** Override the GitHub API address (tests and local development only). */
  GITHUB_API_URL?: string;
  /** Publish option B: a URL that starts a build when POSTed (a Pages deploy hook, any CI hook) (secret). */
  DEPLOY_HOOK_URL?: string;
};
