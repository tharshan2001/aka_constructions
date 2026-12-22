# Dashboard sign-in for admin.akabuilders.lk

A checklist for this site's real addresses. The reasons behind each step, and troubleshooting, are in
[access-setup.md](access-setup.md). Written from Cloudflare's documentation and not yet run against the real
account: menu names may differ, so check each screen against the "you should see" line.

## The plan

| Address | What it serves | Protected by Access? |
|---|---|---|
| `akabuilders.lk`, `www.akabuilders.lk` | The public website (Pages) | No |
| `admin.akabuilders.lk/manage` | The dashboard page (same Pages project) | **Yes** |
| `admin.akabuilders.lk/api/admin/*` | The admin API (Worker route) | **Yes**, and the Worker re-checks the token |
| `admin.akabuilders.lk/api/quote` | Public quote form endpoint | No (visitors need it) |

The dashboard and its API share one hostname (`admin.akabuilders.lk`) because the Access cookie belongs to one
hostname. Nothing else is needed in the code: `ALLOWED_ORIGINS` already lists `https://admin.akabuilders.lk`, and
the dashboard calls the API with relative addresses.

## Before you start
- You can sign in to the Cloudflare account that owns `aka-construction` (info@akaconst.com per docs/deploy.md).
- You can change the **nameservers** of `akabuilders.lk` at its registrar. The Sri Lankan registry and resellers
  allow this; it can take up to a day to take effect.
- A list of the editors' email addresses (start with one or two).

## Part 1: Cloudflare (about 30 minutes, plus DNS wait)

### 1. Add the domain to Cloudflare
1. Dashboard -> **Add a domain** -> `akabuilders.lk` -> Free plan.
2. Cloudflare shows two nameservers. At your registrar replace the existing nameservers with those two.
3. Wait until the domain shows **Active**. Do the rest after that.

You should see: the domain with status "Active" and an email from Cloudflare.

### 2. Attach the three hostnames to the website
Workers & Pages -> `aka-construction` -> **Custom domains** -> **Set up a domain**, once for each of:
`akabuilders.lk`, `www.akabuilders.lk`, `admin.akabuilders.lk`.

You should see: all three listed as Active (a certificate can take a few minutes).

### 3. Create the Access team and sign-in method
1. Dashboard -> **Zero Trust**. If asked, pick a team name (for example `aka`). It becomes `aka.cloudflareaccess.com`.
   Choose the Free plan.
2. Settings -> Authentication -> Login methods: **One-time PIN** is already available (a code is emailed).
3. Note the team domain **without** `https://`, e.g. `aka.cloudflareaccess.com`. This is `ACCESS_TEAM_DOMAIN`.

### 4. Create the Access application
Zero Trust -> Access -> Applications -> **Add an application** -> **Self-hosted**.

| Field | Value |
|---|---|
| Application name | `AKA dashboard` |
| Session duration | 24 hours |
| Destination 1 | Subdomain `admin`, domain `akabuilders.lk`, path `manage*` |
| Destination 2 | Subdomain `admin`, domain `akabuilders.lk`, path `api/admin*` |
| Policy name | `Editors` |
| Action | **Allow** |
| Include rule | **Emails**: each editor's address, one by one |

Do **not** add `api/*`, `api/quote`, or a destination with no path. That would lock visitors out of the quote form.
Do **not** use "Everyone" or an "emails ending in" rule.

Save, open the application again, and copy the **Application Audience (AUD) Tag** (a long hex string). This is `ACCESS_AUD`.

You should see: the application listed with two destinations and one policy.

### 5. Route `/api/*` on the admin hostname to the Worker
Edit `backend/wrangler.jsonc`: add this next to `"triggers"`, then commit and push (the **Deploy API** workflow
applies it):

```jsonc
"routes": [{ "pattern": "admin.akabuilders.lk/api/*", "zone_name": "akabuilders.lk" }],
```

Only add it **after** step 1 is Active. Before that, the deploy fails because the zone is not in your account.

Two things go wrong here if you skip them:
- The deploy token in GitHub (`CLOUDFLARE_API_TOKEN`) must be allowed to edit Worker routes on the `akabuilders.lk`
  zone: in Cloudflare, My Profile -> API Tokens, edit the token and add **Zone -> Workers Routes -> Edit** for that
  zone. Without it the deploy stops with "No access to the specified resource".
- Declaring `routes` switches the `workers.dev` address **off** unless `"workers_dev": true` is also set. The quote
  form posts to that address, so keep `"workers_dev": true` in `wrangler.jsonc` (it is there now).

You should see: Workers & Pages -> `aka-api` -> Settings -> Domains & Routes listing
`admin.akabuilders.lk/api/*`.

## Part 2: the Worker's secrets (on your machine)
From the `backend/` folder. Each command asks you to type the value, and nothing is echoed or stored in git.
Never paste these values into chat, an issue or a file in the repo.

```bash
npx wrangler secret put ACCESS_TEAM_DOMAIN
```
```bash
npx wrangler secret put ACCESS_AUD
```
```bash
npx wrangler secret put ADMIN_EMAILS
```

| Secret | Value |
|---|---|
| `ACCESS_TEAM_DOMAIN` | `aka.cloudflareaccess.com` (your team domain, no `https://`, no slash) |
| `ACCESS_AUD` | the AUD tag from Part 1 step 4 |
| `ADMIN_EMAILS` | the same editor emails, comma-separated, no spaces: `one@example.com,two@example.com` |

Secrets take effect immediately; no deploy is needed.

## Part 3: small settings to change
1. **Sitemap address**: GitHub -> Settings -> Secrets and variables -> Actions -> **Variables** -> add `SITE_URL` = `https://akabuilders.lk`, then redeploy the site. This makes `sitemap.xml` and `robots.txt` use the real domain.
2. **Quote form address**: leave `forms.endpoint` pointing at the `workers.dev` API for now. It keeps working. If you ever turn the `workers.dev` address off (`"workers_dev": false`), change the endpoint to `https://admin.akabuilders.lk/api/quote` first, or the form stops working.
3. **Duplicate site on the admin address (optional)**: `admin.akabuilders.lk/` shows the public home page too. In Cloudflare -> Rules -> Redirect Rules, redirect requests where hostname is `admin.akabuilders.lk` and path is exactly `/` to `https://akabuilders.lk`, so search engines see one site.

## Part 4: check it works
Do these in order. Stop at the first one that fails and look it up in access-setup.md -> Troubleshooting.

1. **Private browser window** -> `https://admin.akabuilders.lk/manage` -> you get the Cloudflare login page, not the dashboard. Enter an editor email, type the emailed code, the dashboard opens and shows your name.
2. **A different email** -> Access refuses it.
3. **No token**:
   ```bash
   curl -i https://admin.akabuilders.lk/api/admin/me
   ```
   Expect a redirect or 302/403 from Cloudflare, not JSON.
4. **Around Access** (proves the Worker also refuses):
   ```bash
   curl -i https://aka-api.broken-darkness-5424.workers.dev/api/admin/me
   ```
   Expect `401` with `{"ok":false,"error":"unauthorized"}`.
5. **Public form still open**: on `https://akabuilders.lk`, send a test quote request while signed out. It must arrive in Quote requests.
6. **A real save**: in the dashboard change a word, press Save, and open History. This also proves the Origin check accepts the admin address.
7. **Health**: `https://admin.akabuilders.lk/api/health` returns `{"ok":true,...}`.

## Adding and removing editors later
- **Add**: add the email in Zero Trust -> the `Editors` policy **and** run `npx wrangler secret put ADMIN_EMAILS` with the full new list.
- **Remove**: take the email out of both, then Zero Trust -> Users -> revoke their session so it ends now.
