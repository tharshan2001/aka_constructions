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
  /** Publish option A (recommended): start the "Deploy site" GitHub Actions workflow. "owner/repo". */
  GITHUB_REPO?: string;
  /** Fine-grained token: this one repo, Actions "write" only (secret). */
  GITHUB_DISPATCH_TOKEN?: string;
  /** Workflow file to start (default deploy-site.yml) and branch to run it on (default main). */
  GITHUB_WORKFLOW?: string;
  GITHUB_REF?: string;
  /** Media upload: fine-grained token for the same repo with "Contents: Read and write" only (secret). */
  GITHUB_MEDIA_TOKEN?: string;
  /** Override the GitHub API address (tests and local development only). */
  GITHUB_API_URL?: string;
  /** Publish option B: a URL that starts a build when POSTed (a Pages deploy hook, any CI hook) (secret). */
  DEPLOY_HOOK_URL?: string;
  /** Google Places API (New) key with only the Places API enabled (secret). Unset = no Google reviews. */
  GOOGLE_PLACES_API_KEY?: string;
  /** Place ID of the Google Business Profile, e.g. "ChIJ...". */
  GOOGLE_PLACE_ID?: string;
};
