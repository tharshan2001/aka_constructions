# Deploy: Cloudflare (free) via GitHub Actions

```
git push / CMS publish ──► main ──► GitHub Actions
                                      ├─ ci.yml            checks (site, backend, audit)
                                      ├─ deploy-site.yml   build -> Cloudflare Pages   (aka-construction.pages.dev)
                                      └─ deploy-api.yml    bundle -> Cloudflare Worker (aka-api.<you>.workers.dev)
```
Pull requests run CI only. Nothing deploys except from `main`, after CI passes, inside the
`production` environment. All of this fits Cloudflare's and GitHub's free plans (GitHub Actions
is free for public repositories; private repositories get a monthly free-minutes allowance).

## One-time setup (about 20 minutes)

### 1. GitHub repository
1. Create the repo (public is simplest on the free plan) and push this folder.
2. Settings -> Environments -> New environment **production**. Optional: add yourself as a required
   reviewer so every deploy needs one click. Limit it to the `main` branch.
3. Settings -> Branches -> protect `main`: require a pull request, require checks **CI / Site** and
   **CI / Backend**, block force-pushes, and block direct pushes.
4. Settings -> Code security: turn on Dependabot alerts, Dependabot security updates and secret
   scanning with push protection (all free). Dependabot version updates are configured in
   `.github/dependabot.yml`.
5. Settings -> Actions -> General: set "Workflow permissions" to **Read repository contents**, and
   require approval for workflows from outside collaborators.

### 2. Cloudflare
1. Sign in at dash.cloudflare.com with the company account (info@akaconst.com).
2. Create the Pages project once (empty, direct upload): Workers & Pages -> Create -> Pages ->
   Upload assets -> name it `aka-construction` (or set a repo variable `CF_PAGES_PROJECT`).
3. Copy your **Account ID** (Workers & Pages overview, right side).
4. My Profile -> API Tokens -> Create Token -> Custom token, with ONLY:
   - Account -> Cloudflare Pages -> Edit
   - Account -> Workers Scripts -> Edit
   Restrict it to this one account, and set an expiry date (for example 1 year; diarise the renewal).
5. In GitHub: Settings -> Secrets and variables -> Actions -> add **repository or environment
   secrets** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `MONGODB_URI`, `IP_SALT`
   (`IP_SALT` = any 32+ random characters, e.g. `openssl rand -hex 32`).
   Never paste these into chat, issues or code.

### 3. MongoDB Atlas (free cluster)
See `backend/README.md` (spike section) for the two database users and the network rule. Put the
`site_api` user's connection string into the `MONGODB_URI` GitHub secret.

### 3b. Dashboard, publishing and the content bridge (needed for /manage)
Editors save content in MongoDB; every site build copies it into `content/*.json` first
(`scripts/pull-content.mjs`). Set these once:
1. **Nothing to set up for builds.** Each production build reads the saved content from the public
   `GET /api/content` on the Worker. If that fails or the content is invalid, the deploy FAILS and the live site
   stays on its last good version. Pull requests build from the committed `content/*.json`. (Optional: a
   read-only Atlas user in the GitHub secret `CONTENT_MONGODB_URI` is used instead of the API.)
2. **Dashboard login.** Follow `docs/admin-login.md`: two Worker secrets, `ADMIN_USERS` (editors and their
   password hashes) and `ADMIN_SESSION_SECRET`. No third-party service or custom domain is needed; the
   dashboard and the API can stay on `pages.dev` and `workers.dev`.
3. **Worker secrets** (kept across deploys; run from `backend/`): the two above, plus the ones in the table
   below.
4. **Live content (nothing to set up).** The public pages are built with a copy of the content, then load what
   editors saved from `GET /api/content` on the Worker (cached for about 10 seconds), so a dashboard save is on
   the site within seconds with no rebuild and no GitHub token. The page finds the Worker through
   `forms.endpoint` in `content/settings.json`. If the Worker or database is unreachable, visitors simply see the
   built copy. Page titles, share previews, business data for
   Google, the sitemap and each project's own page are files, so a save also starts a site build and they follow
   in about 3 minutes. That needs the Worker secrets `GITHUB_REPO` and `GITHUB_DISPATCH_TOKEN` (this repository,
   Actions "write" only). Without them, `.github/workflows/refresh-content.yml` checks every hour and rebuilds if
   needed. GitHub pauses scheduled jobs after 60 days without repository activity; re-enable it in the Actions tab.

5. **Image uploads (nothing to set up).** Photos are stored in the database (the `media` collection) and
   served by the Worker at `GET /api/media/<name>`, so a photo is live the moment it is uploaded and no GitHub
   token is involved. The dashboard shrinks photos in the browser (max 1600 px, WebP), the Worker checks the file
   type from its bytes (JPG, PNG, WebP only; SVG is refused) and the 1.5 MB limit, and names each file after
   a hash of its contents, so the same picture is stored once and a cached copy never goes stale. Pictures are
   sent with a one-year `immutable` cache header. The address saved in the content is the full Worker address
   (`https://<worker>/api/media/<name>`). Photos already in `public/uploads/` keep working as before, and
   editors can still paste any external image address. Storage: the free Atlas cluster holds 512 MB, which is
   thousands of web-sized photos.
6. **Backups** use a GitHub token (`GITHUB_REPO` + `GITHUB_MEDIA_TOKEN`, "Contents: Read and write") and run
   nightly; see `docs/restore.md` (also the restore drill). Backups are optional.

### 4. First deploy
Actions tab -> **Deploy site (Cloudflare Pages)** -> Run workflow, then **Deploy API (Cloudflare
Worker)**. Then set `forms.endpoint` in `content/settings.json` to
`https://aka-api.<your-subdomain>.workers.dev/api/quote`, and add your real site origin to
`ALLOWED_ORIGINS` in `backend/wrangler.jsonc` if you use a custom domain.

## Settings reference

| Name | Where | Needed for |
|---|---|---|
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub secrets | Deploying the site and the Worker |
| `MONGODB_URI` | GitHub secret, pushed to the Worker | The API's database user (`site_api`) |
| `IP_SALT` | GitHub secret, pushed to the Worker | Hashing visitor IPs (never stored raw) |
| `CONTENT_API_URL` | set by `deploy-site.yml` | Where builds read the saved content |
| `CONTENT_MONGODB_URI` | GitHub secret (optional) | Build-time read-only database user, instead of the API |
| `CONTENT_REQUIRE_DB` | set by `deploy-site.yml` | Makes production builds fail rather than fall back to committed content |
| `ADMIN_USERS`, `ADMIN_SESSION_SECRET` | Worker secrets | Dashboard sign-in (`docs/admin-login.md`) |
| `GITHUB_REPO` | Worker secret (optional) | Repository for rebuilds after a save, and nightly backups |
| `GITHUB_DISPATCH_TOKEN` | Worker secret (optional) | Starts a site build after a save (token: Actions write) |
| `GITHUB_MEDIA_TOKEN` | Worker secret (optional) | Nightly backups only (token: Contents read/write). Images no longer need it |
| `GITHUB_WORKFLOW`, `GITHUB_REF` | Worker vars (optional) | Workflow file (default `deploy-site.yml`) and branch (default `main`) |
| `TURNSTILE_SECRET` | Worker secret (optional) | CAPTCHA check on the quote form |
| `ALLOWED_ORIGINS` | `backend/wrangler.jsonc` | Browser origins allowed to call the API and make changes |
| `STORE`, `ADMIN_DEV_EMAIL` | `backend/.dev.vars` only | Local development; never set in production |
| `NEXT_PUBLIC_API_URL` | build env (optional) | Only if the API is on a different hostname; leave empty for the same-origin setup |

Where to read next: `docs/admin-login.md` (sign-in), `docs/dashboard-guide.md` (for editors),
`docs/restore.md` (backups and restore), `docs/backend-plan.md` (design and risks).

## Security notes (what is already built in)
- **Least privilege:** workflows default to read-only permissions; only the deploy jobs get
  `deployments: write`. The Cloudflare token can edit Pages and Workers on one account, nothing else.
- **No secrets for pull requests:** PR runs never receive deploy secrets; deploys only run on `main`.
- **Secrets stay secret:** Worker secrets are pushed from GitHub secrets at deploy time; they are not
  in the repo, wrangler config, or logs.
- **Browser protections:** `public/_headers` sets a strict Content-Security-Policy, HSTS, no framing,
  no MIME sniffing, a locked-down Permissions-Policy, and long caching for hashed assets. `/manage*`
  gets its own policy and is `noindex` and `no-store`.
- **Dashboard sign-in:** email and password, checked by the Worker (PBKDF2 hashes only, 12-hour signed session
  token, failed attempts rate-limited). Every admin call re-checks the token and that the editor is still on the
  list. Changes also need an allowed origin.
- **API protections:** origin allow-list, input validation, honeypot, per-IP rate limit (IPs are
  stored only as salted hashes), duplicate suppression, and an optional Turnstile check.
- **Supply chain:** Dependabot updates npm packages and the actions themselves. Actions are pinned
  to major versions; for stricter pinning, replace tags with commit SHAs (Dependabot keeps them fresh).
- **Rotation:** rotate the Cloudflare token yearly, and the Atlas password on any staff change.

## Limits to know (free tiers)
- **What happens at a limit: the service pauses, nobody is charged.** This holds as long as nobody upgrades a plan.
  Keep Cloudflare Workers on **Free** and the Atlas cluster on **Free (M0)**, and do not turn on Workers Paid, R2,
  Images, Argo, Load Balancing or Atlas auto-scaling. On Workers Paid an attacker's traffic would be billed.
- If the Worker's daily limit is used up, it answers with an error until 00:00 UTC (05:30 in Sri Lanka). The website
  itself stays up because it is static files. The quote form, the dashboard and photos uploaded in the dashboard stop.
  Answers from Cloudflare's cache and refused (429) calls count towards that limit too.
- Flood limits (`backend/wrangler.jsonc`, free): 120 API calls and 10 form posts a minute per visitor, counted per
  Cloudflare location. The database adds exact limits, and at most 500 quote requests a day in total.
- Cloudflare Pages: 500 builds a month and 1 concurrent build on the free plan. I could not confirm whether
  deploys uploaded from GitHub Actions count against that, so keep deploys to merges.
- Workers free: 100,000 requests a day, 10 ms CPU per request. The bundle is about 363 KiB
  compressed against a 3 MiB limit.
- Re-verify these numbers on Cloudflare's pricing pages before relying on them.

## Rolling back
Cloudflare dashboard -> Workers & Pages -> aka-construction -> Deployments -> pick an earlier
deployment -> Rollback. Or revert the commit on `main` and let the workflow redeploy.
