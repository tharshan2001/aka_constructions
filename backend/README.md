# AKA API (Cloudflare Worker + MongoDB Atlas)

Implements docs/backend-plan.md: data layer, quote API, admin API (`src/admin.ts`), image upload (`src/media.ts`),
nightly backup (`src/backup.ts`). The admin UI is the site's /manage page; the build bridge is `scripts/pull-content.mjs`.

## Public images (`GET /api/media/:name`, no sign-in)
Serves a picture uploaded in the dashboard, with its real type, `Cache-Control: public, max-age=31536000, immutable`
and `nosniff`. Names are `<slug>-<8 hex of the content hash>.<webp|jpg|png>`; anything else is a 404.

## Public content (`GET /api/content`, no sign-in)
The website's live content: every section an editor has saved (and that still passes the content rules), as
`{ ok, updatedAt, content: { settings, services, ... } }`. Sections nobody has saved are left out, so the site keeps
the copy it was built with. Answers are cached for about 10 seconds. Only the site's own origins may read it from a
browser. Everything in it is already public on the website.

## Admin API (`/api/admin/*`, editors only)
Every request except `POST /api/admin/login`, `/password/forgot` and `/password/reset` needs `Authorization: Bearer <session token>` from a sign-in as an
editor listed in `ADMIN_USERS` (setup: `docs/admin-login.md`); changes (PUT, POST, PATCH) also need an allowed
`Origin`. Local dev: set `STORE=memory` and
`ADMIN_DEV_EMAIL=you@local.test` in `.dev.vars` (ignored when a real database is configured).

| Route | What it does |
|---|---|
| `GET /me` | The signed-in editor's email |
| `GET /content`, `GET /content/:name` | List sections; read one with its schema, source, `updatedAt`, `updatedBy` |
| `PUT /content/:name` | Save. Body `{ data, expectedUpdatedAt }`; 400 with field errors, 409 if someone saved first |
| `GET /content/:name/revisions?page&pageSize`, `POST /content/:name/restore` | History (paged, default 10, max 50) and restore (saved as a new version) |
| `GET /leads?page&pageSize&status`, `PATCH /leads/:id` | Quote requests, paged on the server (default 20, max 100; new first, then newest; `status` = new, contacted, closed or all). The reply has `total`, `page`, `pageSize` and `counts` per status. No IP hash. `PATCH` updates `status` and/or `note` (max 500 characters) |
| `GET /export/leads` | Quote requests as a CSV (spreadsheet formulas neutralised) |
| `GET /media?page&pageSize`, `POST /media` | List uploaded images, newest first (paged, default 24, max 100); upload one (JPG/PNG/WebP, 1.5 MB). Stored in the database; each reply carries the full public `url` |
| `GET /publish`, `POST /publish` | Optional: last build request; start a site build through GitHub or `DEPLOY_HOOK_URL` (one per 5 minutes). The dashboard no longer uses it: content is served live from `GET /api/content` |
| `GET /backup`, `POST /backup` | Last backup result; run a backup now |

Public: `GET /api/health`, `POST /api/quote`. The nightly cron (03:00 UTC) pings the database and runs the backup.

Settings: see the table in `docs/deploy.md`. Backend design and risks: `docs/backend-plan.md`.

```
backend/
  src/index.ts          Hono routes: /api/health, POST /api/quote, /api/_spike, daily keep-alive cron
  src/store/            Store interface + MemoryStore (tests/dev) + MongoStore (production)
  src/spam.ts           origin check, IP hashing, Turnstile verification
  scripts/seed.mjs      loads ../content/*.json into MongoDB and creates indexes
  test/                 75 tests; the store tests also run against a real MongoDB
../shared/              zod schemas shared with the website (content shape, quote rules)
```

## Run the tests
```bash
cd backend && npm test                                   # memory store only
MONGODB_TEST_URI=mongodb://127.0.0.1:27099 npm test      # plus a real MongoDB (needs mongod running)
npm run typecheck
```

## Run locally (no Cloudflare account needed)
Create `backend/.dev.vars` (git-ignored):
```
STORE=memory
IP_SALT=anything-local
```
then `npm run dev` and `curl http://127.0.0.1:8787/api/health`.
Use `MONGODB_URI=mongodb://127.0.0.1:27017` instead of `STORE=memory` to use a local mongod.

## Phase 0 spike on the real free tiers (needs your accounts)
1. **Atlas**: create a free cluster. Create TWO database users (Database Access):
   `site_api` with a custom role of readWrite on database `aka` only, and later `site_build`
   with read-only on `aka.content`. Network Access: allow 0.0.0.0/0 (Workers have no fixed IP,
   so the password is the only lock: use 24+ random characters). Copy the connection string.
2. **Seed** (use a temporary admin user, not `site_api`):
   `MONGODB_URI='mongodb+srv://...' node scripts/seed.mjs`
3. **Cloudflare**: `npx wrangler login`, then set secrets:
   ```
   npx wrangler secret put MONGODB_URI
   npx wrangler secret put IP_SALT        # any long random string
   npx wrangler secret put SPIKE_KEY      # any long random string
   ```
   Add your site origin to `ALLOWED_ORIGINS` in wrangler.jsonc, then `npm run deploy`.
4. **Measure**: `curl -H "x-spike-key: <key>" https://aka-api.<you>.workers.dev/api/_spike`
   gives wall-clock timings. The real gate is CPU time: open the Worker in the Cloudflare
   dashboard (Observability / Metrics) or run `npx wrangler tail` and read CPU ms per request.
   PASS if p95 < 8 ms (free plan limit is 10 ms). If it fails, see the fallback ladder in
   docs/backend-plan.md (R1).
5. Then `npx wrangler secret delete SPIKE_KEY` to disable the diagnostics route.

## Connect the website form
In `content/settings.json` set `forms.endpoint` to `https://aka-api.<you>.workers.dev/api/quote`
(or edit it in the CMS). The form already posts the fields this API expects. Leave
`TURNSTILE_SECRET` unset until the form has a Turnstile widget, or every submission is rejected.
