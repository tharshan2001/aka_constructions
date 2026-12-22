# Backend plan: Cloudflare + MongoDB Atlas (all free tiers)

Status (Dec 2026): IN PROGRESS. Built and tested locally: shared schemas, Store interface (memory +
MongoDB), quote API, seed script, keep-alive cron, spike route, ADMIN API (Access JWT + email allowlist, CSRF
origin check, content CRUD with optimistic locking, revisions and restore, leads inbox, debounced Publish)
and the ADMIN UI at /manage (shadcn/ui, form generated from the shared schemas). Build bridge (scripts/pull-content.mjs) is
done and tested against a real local MongoDB. Media upload (browser resize,
Worker commits to the repo) is done. Nightly content backups to the repo, restore script and runbook (docs/restore.md) are done and
tested against a real local MongoDB. NOT done: spike on real
Atlas/Cloudflare free tiers (needs accounts), backups/restore drill,
the Pages deploy hook. (Sign-in was later changed from Cloudflare Access to a Worker login: see docs/admin-login.md; the Access wording below is historical.) Decap CMS (/admin) stays until the spike passes and /manage
is verified against the real stack. Hosting target is now Cloudflare Pages with GitHub Actions
CI/CD (see docs/deploy.md); GitHub Pages remains as a manual fallback workflow.

## 1. Goals and constraints
- $0/month. Public site stays static and fast.
- Real database (MongoDB Atlas free), Cloudflare free hosting, media optional and kept in the repo folder.
- Non-technical editors can change content and read quote-form leads.
- A bad edit or an outage must never take the public site down.

## 2. Architecture
```
Visitor ──► Cloudflare Pages (static site, built from repo)
              │ quote form (POST, Turnstile token)
              ▼
         Worker "api" ──► MongoDB Atlas (leads, content, revisions)
              ▲
Editor ─► Cloudflare Access (login) ─► /admin (static UI) ─► Worker "api" /admin/*
                                                              │  Publish
                                                              ├─► Pages deploy hook ─► rebuild
                                                              └─► GitHub API: commit uploads + content snapshot
Cron Worker (daily): keep-alive ping + snapshot export
```
- Build step (Node, runs on Pages): reads Atlas read-only, writes `content/*.json`, then `next build`.
  Public pages never query the DB at request time.
- `content/*.json` in git is both the seed and the offline fallback. If Atlas is down at build
  time the build uses the last committed snapshot instead of failing.

## 3. Verified facts (sources checked Dec 2026) and what is still UNVERIFIED
| Item | Status |
|---|---|
| Cloudflare Access free: up to 50 users | Verified (Cloudflare Zero Trust plans page) |
| Pages free: 500 builds/month, 1 concurrent | Verified (Pages limits docs) |
| Workers free: 100k requests/day, 10 ms CPU/request, 50 subrequests | Verified (Workers limits docs) |
| Cron Triggers free: 5 per account | Verified, but docs disagree on scope; recheck |
| Atlas free: 512 MB incl. indexes, 100 ops/sec, weekly transfer cap, no sharding | Verified (Atlas docs) |
| Atlas free pauses after inactivity (30 days per newest docs, 60 in older ones) and backups stop while paused | Verified, number conflicts: assume 30 |
| Official Mongo driver works in Workers with nodejs_compat | CONFLICTING reports, must be proven by the spike |
| Driver fits inside 10 ms CPU (TLS handshake per request) | UNVERIFIED, main technical risk |
| Pages deploy hooks available on free plan | UNVERIFIED |
| Turnstile free terms; Workers rate-limit binding on free | UNVERIFIED |

## 4. Risks and mitigations
| # | Risk | Mitigation |
|---|---|---|
| R1 | Mongo driver may not run in Workers, or may blow the 10 ms CPU cap (new TLS connection per request) | Spike gate (section 5). Keep DB access behind a small `Store` interface (`getContent`, `saveContent`, `addLead`, `listLeads`) so the backend can change. Fallback ladder: (a) official driver; (b) driver inside a Durable Object to reuse the connection; (c) swap the Store to Cloudflare D1 (same free account, no external network, no IP allowlist problem). |
| R2 | Atlas must allow 0.0.0.0/0 because Workers have no fixed IPs | Never expose the DB to browsers; only the Worker holds credentials (Wrangler secrets). Two least-privilege DB users: `site_build` (read-only on `content`) and `site_api` (readWrite on named collections only, custom role, no admin/DDL). 24+ char random passwords, rotated yearly or on staff change. TLS only. Atlas alerts on new IPs/auth failures. Input validated with the same Zod schemas as today. Documented as an accepted risk; D1 fallback removes it entirely. |
| R3 | Atlas free cluster pauses when idle and backups stop; restoring a paused M0 needs a paid tier | Daily Cron Worker does a cheap read (keep-alive) and exports all collections as JSON into the repo (`backups/`). Git history is the backup. Weekly manual check of Atlas email warnings; runbook to restore from `backups/` into a new free cluster. |
| R4 | 100 ops/sec and weekly transfer cap | Public traffic never hits Atlas (static). Only form posts and editor sessions do. Turnstile + per-IP rate limit on the form. Build reads are one query per collection. |
| R5 | Free Workers: 100k req/day, 10 ms CPU | Admin and form are low-volume. Cache nothing sensitive. Keep Worker code tiny (Hono-style router, no heavy libs). Alert if daily requests exceed 50%. |
| R6 | Spam / abuse of the quote form | Turnstile (free tier terms to verify), honeypot (already built), server-side validation and length limits, per-IP rate limit (use KV counter if the rate-limit binding is not free), 503 on DB failure so the client falls back to `mailto:`. |
| R7 | Lead data is personal data | Store only name, phone, email, service, budget, message. TTL index deletes leads after 12 months (configurable). Admin-only access via Access. Privacy-policy page text updated. |
| R8 | Custom admin is the largest build item | One schema file per content type drives validation, DB shape and the admin form (generic list/object editor), so adding a field is one edit. MVP screens only: list, edit, reorder, leads, publish. |
| R9 | Auth is a single point of failure | Cloudflare Access protects `/admin/*` and `/api/admin/*`. The Worker ALSO verifies the Access JWT (`Cf-Access-Jwt-Assertion`: signature, audience, expiry) and an email allowlist, so a misconfigured Access policy cannot expose the API. |
| R10 | Editor mistakes or two editors overwriting each other | Every save writes a revision document (who, when, previous value) with one-click restore. Optimistic locking via `updatedAt`. Draft vs published flag; the build reads published only. Existing build-time validator runs before every deploy, so invalid content cannot publish. |
| R11 | Pages 500 builds/month; rebuild latency of 1-2 min | Saves do not rebuild. Only the explicit Publish button does, debounced (one build per 5 min). Show build status in admin. |
| R12 | Media in repo: slow to appear, repo growth | Browser-side resize/compress to <= 1600 px WebP/JPEG before upload; keep the existing 1.5 MB hard limit in CI. GitHub token is fine-grained: contents write on this one repo only, stored as a Worker secret. Media stays optional: editors can paste an external image URL instead. Review repo size yearly. |
| R13 | Deploy hook might not be free | Fallback: Worker calls the GitHub `workflow_dispatch` API, and a GitHub Action runs `wrangler pages deploy`. Decide in the spike. |
| R14 | Vendor lock / Atlas free tier changes | Nightly JSON export in git, Store interface, seed data in repo. Moving to D1 or another DB is a Store swap. |
| R15 | Secrets leak | No secrets in repo. Wrangler secrets only. `.dev.vars` git-ignored. Separate Atlas users per purpose. Secret scanning on GitHub. |

## 5. Phase 0: Spike (go/no-go gate, about half a day)
Build the smallest possible Worker + Atlas free cluster and measure:
1. Official driver connects, inserts and reads with `nodejs_compat`.
2. CPU time per request (wrangler tail / dashboard): PASS if p95 < 8 ms on cold and warm.
3. Pages deploy hook works on free plan.
4. Access JWT verification works in the Worker; Turnstile and rate limiting work on free.
5. Atlas user with a custom least-privilege role works.
Outcomes: all pass -> continue with Atlas. R1 fails -> try Durable Object. Still fails -> switch Store to D1 and tell the owner (still $0).

## 6. Phases after the spike
| Phase | Work | Done when |
|---|---|---|
| 1 Data | Schemas, Store interface (Mongo impl + in-memory impl for tests), seed script from `content/*.json`, TTL + indexes | Seed loads; tests pass |
| 2 Build bridge | `scripts/pull-content.mjs` (read-only user, falls back to committed snapshot), prebuild runs validator | `npm run build` identical output to today |
| 3 Public API | `POST /api/quote` with Turnstile, honeypot, limits, rate limit, mailto fallback in the UI | Lead lands in Atlas; spam rejected |
| 4 Admin API | CRUD + revisions + restore + publish, Access JWT check, audit log | Unauthorized requests get 401/403 |
| 5 Admin UI | Schema-driven editor, leads inbox, publish status | Editor can add a project end to end |
| 6 Media | Compress, upload via GitHub API, size/type checks | Uploaded image appears after publish |
| 7 Ops | Cron keep-alive + JSON backup to repo, alerts, restore runbook, editor guide, remove Decap + GitHub Pages workflow | Restore drill succeeds on a scratch cluster |

## 7. What the owner must do (accounts and one-time setup)
1. Create free Cloudflare and MongoDB Atlas accounts (use a shared company email, not a personal one).
2. Create the GitHub repo; connect Cloudflare Pages to it.
3. Add editors in Cloudflare Access (<= 50).
4. Create the fine-grained GitHub token and Turnstile site; paste into Wrangler secrets (never into chat or the repo).

## 8. Out of scope / honest limits
- Not instant publishing: changes go live after a rebuild.
- If traffic or leads outgrow free tiers (e.g. > 100k Worker requests/day), upgrade path is the $5 Workers plan, not a rewrite.
- No Payload/Strapi-style prebuilt admin: it is custom, kept deliberately small.
