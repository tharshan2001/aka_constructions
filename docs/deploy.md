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
1. **Read-only DB user.** In Atlas create `site_build` with read-only access to `aka.content`. Add its
   connection string as the GitHub secret `CONTENT_MONGODB_URI`. When this secret exists, the production
   deploy FAILS if the database cannot be read or the saved content is invalid, so the live site stays on its
   last good version. Without it, builds use the committed `content/*.json`. Pull requests never get it.
2. **Cloudflare Access.** Follow `docs/access-setup.md` end to end. It needs a custom domain so the site and
   the API share one hostname (`example.com/manage` and `example.com/api/admin`); on separate `pages.dev` and
   `workers.dev` addresses the sign-in cookie is not sent to the API.
3. **Worker secrets** (kept across deploys; run from `backend/`):
   `npx wrangler secret put ACCESS_TEAM_DOMAIN` (like `team.cloudflareaccess.com`, no `https://`), `ACCESS_AUD`,
   `ADMIN_EMAILS` (comma-separated editor emails; must match the Access policy).
4. **Publish button.** Create a fine-grained GitHub token for this one repository with only
   "Actions: Read and write". Then `npx wrangler secret put GITHUB_REPO` (`owner/repo`) and
   `npx wrangler secret put GITHUB_DISPATCH_TOKEN`. Publish then starts the "Deploy site" workflow
   (once per 5 minutes). Direct-upload Pages projects have no deploy hook, which is why GitHub is used.
   Any URL that starts a build also works via `DEPLOY_HOOK_URL`.

5. **Image uploads.** Create a second fine-grained GitHub token for this one repository with only
   "Contents: Read and write", then `npx wrangler secret put GITHUB_MEDIA_TOKEN` (`GITHUB_REPO` is shared
   with Publish). The dashboard shrinks photos in the browser (max 1600 px, WebP), the Worker checks the file
   type from its bytes (JPG, PNG, WebP only; SVG is refused) and the 1.5 MB limit, then commits it to
   `public/uploads/` on `main`. Uploads do not trigger a deploy on their own (`paths-ignore` in
   `deploy-site.yml`); they go live with the next Publish. If `main` is protected against direct pushes,
   let this token's owner bypass the rule for `public/uploads/**`, or uploads will be refused (502).
   Editors can always paste an external image address instead.
6. **Backups** use the same token and run nightly; see `docs/restore.md` (also the restore drill).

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
| `CONTENT_MONGODB_URI` | GitHub secret | Build-time read-only database user (`site_build`) |
| `CONTENT_REQUIRE_DB` | set by `deploy-site.yml` | Makes production builds fail rather than fall back to committed content |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS` | Worker secrets | Dashboard sign-in (`docs/access-setup.md`) |
| `GITHUB_REPO`, `GITHUB_DISPATCH_TOKEN` | Worker secrets | Publish button (token: Actions read/write) |
| `GITHUB_MEDIA_TOKEN` | Worker secret | Image uploads and nightly backups (token: Contents read/write) |
| `DEPLOY_HOOK_URL` | Worker secret (optional) | Publish through a hook instead of GitHub |
| `GITHUB_WORKFLOW`, `GITHUB_REF` | Worker vars (optional) | Workflow file (default `deploy-site.yml`) and branch (default `main`) |
| `TURNSTILE_SECRET` | Worker secret (optional) | CAPTCHA check on the quote form |
| `ALLOWED_ORIGINS` | `backend/wrangler.jsonc` | Browser origins allowed to call the API and make changes |
| `STORE`, `ADMIN_DEV_EMAIL` | `backend/.dev.vars` only | Local development; never set in production |
| `NEXT_PUBLIC_API_URL` | build env (optional) | Only if the API is on a different hostname; leave empty for the same-origin setup |

Where to read next: `docs/access-setup.md` (sign-in), `docs/dashboard-guide.md` (for editors),
`docs/restore.md` (backups and restore), `docs/backend-plan.md` (design and risks).

## Security notes (what is already built in)
- **Least privilege:** workflows default to read-only permissions; only the deploy jobs get
  `deployments: write`. The Cloudflare token can edit Pages and Workers on one account, nothing else.
- **No secrets for pull requests:** PR runs never receive deploy secrets; deploys only run on `main`.
- **Secrets stay secret:** Worker secrets are pushed from GitHub secrets at deploy time; they are not
  in the repo, wrangler config, or logs.
- **Browser protections:** `public/_headers` sets a strict Content-Security-Policy, HSTS, no framing,
  no MIME sniffing, a locked-down Permissions-Policy, and long caching for hashed assets. `/admin/*`
  gets its own policy and is `noindex` and `no-store`.
- **Dashboard sign-in:** Cloudflare Access in front, and the Worker verifies the Access token (signature,
  audience, issuer, expiry) and an email allow-list on every admin call. Changes also need an allowed origin.
- **API protections:** origin allow-list, input validation, honeypot, per-IP rate limit (IPs are
  stored only as salted hashes), duplicate suppression, and an optional Turnstile check.
- **Supply chain:** Dependabot updates npm packages and the actions themselves. Actions are pinned
  to major versions; for stricter pinning, replace tags with commit SHAs (Dependabot keeps them fresh).
- **Rotation:** rotate the Cloudflare token yearly, and the Atlas password on any staff change.

## Limits to know (free tiers)
- Cloudflare Pages: 500 builds a month and 1 concurrent build on the free plan. I could not confirm whether
  deploys uploaded from GitHub Actions count against that, so keep deploys to merges and Publish clicks.
- Workers free: 100,000 requests a day, 10 ms CPU per request. The bundle is about 363 KiB
  compressed against a 3 MiB limit.
- Re-verify these numbers on Cloudflare's pricing pages before relying on them.

## Rolling back
Cloudflare dashboard -> Workers & Pages -> aka-construction -> Deployments -> pick an earlier
deployment -> Rollback. Or revert the commit on `main` and let the workflow redeploy.
