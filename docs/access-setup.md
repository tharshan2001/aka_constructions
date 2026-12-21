# Cloudflare Access setup (dashboard sign-in)

The dashboard at `/manage` has no password screen of its own. **Cloudflare Access** is the front door: it asks
editors to prove who they are, then attaches a signed token (a JWT) to every request. The Worker checks that
token again on every `/api/admin/*` call, so a mistake in Access settings still cannot expose the data.

> For this site's real addresses (`admin.akabuilders.lk`), use the ready-made checklist in
> [access-akabuilders.md](access-akabuilders.md). This page explains the reasons and troubleshooting.

> Written from Cloudflare's documentation as I know it. Menu names change from time to time, so treat button
> labels as a guide and check them against what you see. Nothing here has been run against a real Cloudflare
> account yet; do the verification steps at the end and fix this page where reality differs.

## How a request is checked

```
Editor opens https://example.com/manage
  -> Cloudflare Access: not signed in? show the login page (email code or Google)
  -> signed in: cookie CF_Authorization is set, the page loads
Dashboard calls https://example.com/api/admin/content   (same address, cookie sent automatically)
  -> Access adds the Cf-Access-Jwt-Assertion header
  -> Worker (backend/src/admin-auth.ts) checks, in this order:
       1. token has 3 parts and uses RS256
       2. signature matches one of Cloudflare's public keys (fetched from
          https://<team>.cloudflareaccess.com/cdn-cgi/access/certs, cached for 10 minutes)
       3. not expired (exp) and not used early (nbf)
       4. issuer is exactly https://<ACCESS_TEAM_DOMAIN>
       5. audience (aud) contains ACCESS_AUD
       6. the email claim is in ADMIN_EMAILS (case-insensitive)
  -> any failure: 401 and the dashboard shows "You are not signed in, or your email is not on the editors list."
For changes (PUT/POST/PATCH) the browser's Origin header must also be in ALLOWED_ORIGINS, or the Worker
answers 403. This stops another website from making an editor's browser change content.
```

Quote requests from the public form (`POST /api/quote`) are **not** behind Access. Never protect `/api/*` as a
whole, only `/api/admin*`.

## Before you start: use ONE address for the site and the API

The Access cookie belongs to one hostname. If the site is on `aka-construction.pages.dev` and the API on
`aka-api.<you>.workers.dev`, the browser treats them as different sites and will not send the cookie to the API
(and Access blocks the browser's cross-site preflight check). Editing would fail even though Access looks
correct.

The reliable setup is a **custom domain with both on the same hostname**, for example `example.com`:

- Pages serves the website on `example.com`.
- The Worker serves `example.com/api/*` through a Worker route.
- One Access application covers `example.com/manage*` and `example.com/api/admin*`.

The dashboard already calls the API with relative addresses in production (`NEXT_PUBLIC_API_URL` is empty), so
this needs no code change. You need a domain whose DNS is on Cloudflare (a free plan is enough).

If you do not have a domain yet, you can still deploy the site and the public quote form on the `*.pages.dev`
and `*.workers.dev` addresses; the dashboard will not work until the domain exists.

## Steps

### 1. Put the domain on Cloudflare and attach the Pages project
1. Cloudflare dashboard -> Add a domain -> follow the nameserver change at your registrar.
2. Workers & Pages -> `aka-construction` -> Custom domains -> Set up a domain -> `example.com`
   (and `www.example.com` if you want it).

### 2. Route `/api/*` to the Worker
Add this to `backend/wrangler.jsonc` (replace `example.com`), commit, and let **Deploy API** run:

```jsonc
"routes": [{ "pattern": "example.com/api/*", "zone_name": "example.com" }],
```

Then add the origin so changes are accepted, in the same file:

```jsonc
"ALLOWED_ORIGINS": "http://localhost:3000,http://localhost:3100,https://example.com"
```

Also set `forms.endpoint` in `content/settings.json` to `https://example.com/api/quote`, and add
`https://example.com` to `connect-src` in `public/_headers` only if you ever call the API from a different
hostname (same-origin calls are already allowed by `'self'`).

### 3. Open Zero Trust and choose how people sign in
1. Cloudflare dashboard -> Zero Trust (it asks you to pick a team name once; this becomes
   `<team>.cloudflareaccess.com`). The Free plan covers up to 50 users at the time of writing.
2. Settings -> Authentication -> Login methods. **One-time PIN** (a code sent by email) works with no setup
   and suits a small team. Add Google or another identity provider only if the team already uses one.
3. Write down your **team domain**: just the host, like `team.cloudflareaccess.com`, with no `https://`
   and no trailing slash. This is `ACCESS_TEAM_DOMAIN`.

### 4. Create the Access application
1. Zero Trust -> Access -> Applications -> Add an application -> **Self-hosted**.
2. Name: `AKA dashboard`. Session duration: 24 hours is a sensible balance (editors sign in once a day).
3. Add **two** destinations (public hostnames), both on `example.com`:
   - path `manage*`
   - path `api/admin*`
   Do not add `api/*` or the bare domain: that would lock visitors out of the website and the quote form.
4. Policy: name `Editors`, action **Allow**, include rule **Emails** and list each editor's address.
   Keep it to the same list you put in `ADMIN_EMAILS` (below). Do not use "Everyone" or an email-domain rule
   unless every address at that domain is meant to be an editor.
5. If the screen offers it, leave "Bypass options requests" **off** (same-origin calls do not need it).
6. Save, then open the application's settings and copy the **Application Audience (AUD) Tag**: a long
   hexadecimal string. This is `ACCESS_AUD`.

### 5. Give the Worker its settings
Run these from `backend/`. Each command asks you to type or paste the value; they are stored encrypted and
survive deploys. Never paste them into chat, issues or the repository.

```bash
npx wrangler secret put ACCESS_TEAM_DOMAIN   # team.cloudflareaccess.com  (no https://)
npx wrangler secret put ACCESS_AUD           # the AUD tag from step 4.6
npx wrangler secret put ADMIN_EMAILS         # editor1@example.com,editor2@example.com
```

`ADMIN_EMAILS` is a second lock on top of the Access policy: an email must be in both lists. When someone joins
or leaves, update **both** places.

### 6. Verify
1. In a private browser window open `https://example.com/manage`. You should see the Cloudflare login page,
   not the dashboard. Sign in with an editor email; the dashboard opens and the sidebar shows your name.
2. Sign in with an email that is **not** on the list: Access refuses it.
3. From a terminal, call the API with no token (Access should stop it before the Worker sees it):
   ```bash
   curl -i https://example.com/api/admin/me
   ```
   Expect a redirect or 302/403 from Cloudflare Access, not JSON from the Worker.
4. Call the Worker directly, around Access, on its `workers.dev` address (works only if `workers_dev` is
   still on):
   ```bash
   curl -i https://aka-api.<you>.workers.dev/api/admin/me
   ```
   Expect `401 {"ok":false,"error":"unauthorized"}`. This proves the Worker rejects requests that skipped Access.
   If you do not need the `workers.dev` address, add `"workers_dev": false` to `wrangler.jsonc` to remove it.
5. Public form still open: submit a test quote request from the website; it must still work while signed out.
6. In the dashboard make a small edit, Save, and check it appears in History. Saving is the first real
   test of the Origin check.

## Day-to-day

| Task | How |
|---|---|
| Add an editor | Add their email to the Access policy **and** to `ADMIN_EMAILS` (`wrangler secret put ADMIN_EMAILS` with the full new list). |
| Remove an editor | Remove from both lists. In Zero Trust -> Users, revoke their active session so it ends now rather than at expiry. |
| Sign out | Account menu in the dashboard -> **Sign out** (goes to `/cdn-cgi/access/logout`). |
| Rotate the AUD or team domain | Update the Worker secrets. Editors are rejected (401) until they match. |
| See who did what | Each save records the editor's email (`updatedBy`); Zero Trust -> Logs -> Access shows sign-ins. |

## Troubleshooting

| What you see | Likely cause |
|---|---|
| Login page never appears, dashboard loads for anyone | The application's paths do not match. Re-check `manage*` and `api/admin*` on the same hostname you browse. |
| "You are not signed in, or your email is not on the editors list" right after a good login | `ACCESS_AUD` wrong, `ACCESS_TEAM_DOMAIN` has `https://` or a slash, or the email is missing/misspelled in `ADMIN_EMAILS`. Run `npx wrangler tail` and retry; the request shows as 401. |
| Same message only on some days | The session expired. Sign in again; shorten or lengthen the session duration if it annoys people. |
| Dashboard loads but every API call fails with a network or CORS error | Site and API are on different hostnames (see "Before you start"), or `NEXT_PUBLIC_API_URL` is set at build time to another host. |
| Saving shows a 403 `forbidden` | The page's origin is not in `ALLOWED_ORIGINS`. Add `https://example.com` and redeploy the API. |
| Quote form on the website stopped working | An Access path is too broad (`api/*` or the whole domain). Narrow it to `api/admin*`. |
| Publish says it is not switched on | `GITHUB_REPO` and `GITHUB_DISPATCH_TOKEN` missing; see `docs/deploy.md` section 3b step 4. |
| Photo uploads say they are switched off | `GITHUB_MEDIA_TOKEN` missing (section 3b step 5). |

## Local development
No Cloudflare needed. In `backend/.dev.vars` (git-ignored) set `STORE=memory` and
`ADMIN_DEV_EMAIL=you@local.test`, then run `npm run dev` in `backend/` and the site dev server. The bypass is
ignored whenever a real database is configured, so it cannot be switched on in production by accident.
