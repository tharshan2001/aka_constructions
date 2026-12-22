# Dashboard login

The dashboard at `/manage` signs editors in with an **email and password**. The Worker checks the password and
hands back a signed session token that lasts 12 hours. There is no third-party sign-in service, no card on file
and no custom domain needed: the dashboard and the API can stay on `pages.dev` and `workers.dev`.

## How it works

```
Editor opens /manage  ->  no saved token?  ->  sign-in screen
Sign in               ->  POST /api/admin/login {email, password}
Worker                ->  hashes the password (PBKDF2-SHA256, 100,000 rounds) and compares it with ADMIN_USERS
                      ->  success: returns a token signed with ADMIN_SESSION_SECRET, valid 12 hours
Every other call      ->  Authorization: Bearer <token>
Worker                ->  checks signature and expiry, and that the editor is still listed in ADMIN_USERS
```

- Passwords are never stored. `ADMIN_USERS` holds only a salted hash per editor.
- The token is kept in the browser's local storage and sent in a header, not a cookie. That is why it works
  when the site and API are on different addresses, and why another website cannot make an editor's browser
  change content.
- Wrong passwords are rate-limited: 8 failures per address and 20 per email in 15 minutes, then a 15-minute
  wait. An unknown email and a wrong password give the same answer and take the same time.
- Removing an editor from `ADMIN_USERS` locks them out on their next click, even with a valid token.
- Changing `ADMIN_SESSION_SECRET` signs everyone out at once.

## Set it up (about 5 minutes)

Run these from the repository root. Typing is hidden and nothing is sent anywhere.

**1. Make a password entry for each editor.**
```bash
npm run admin:user -- editor@example.com
```
It asks for a password twice (at least 12 characters; three or four random words work well) and prints one
line like `editor@example.com=<salt>.<hash>`. Repeat for each editor.

**2. Make the session secret.**
```bash
npm run admin:secret
```

**3. Store both on the Worker.** From the `backend/` folder; each command asks you to paste the value.
```bash
npx wrangler secret put ADMIN_USERS
```
Paste every editor's line, separated by commas, with no spaces: `one@example.com=...,two@example.com=...`
```bash
npx wrangler secret put ADMIN_SESSION_SECRET
```
Secrets take effect immediately; no deploy is needed. Never paste them into chat, an issue or a file in the repo.

**4. Check the dashboard knows where the API is.** The site build reads `NEXT_PUBLIC_API_URL`
(`.github/workflows/deploy-site.yml` sets it to the Worker's `workers.dev` address, or to the repository
variable `API_URL` if you set one). Redeploy the site after changing it.

**5. Try it.** Open `/manage`, sign in, make a small edit and press Save, then Sign out from the account menu.

## Day to day

| Task | How |
|---|---|
| Add an editor | `npm run admin:user -- new@example.com`, then run `npx wrangler secret put ADMIN_USERS` with the **full** list (old entries plus the new one). |
| Remove an editor | Run `npx wrangler secret put ADMIN_USERS` with their line left out. They are locked out at once. |
| Change a password | Make a new entry for that email with `npm run admin:user` and replace their old line in `ADMIN_USERS`. |
| Forgotten password | Same as changing it: the site owner sets a new one. There is no email reset. |
| Sign everyone out | Run `npx wrangler secret put ADMIN_SESSION_SECRET` with a new value from `npm run admin:secret`. |
| See who saved what | Each save records the editor's email (`updatedBy`) and appears in the section's History. |

## Troubleshooting

| What you see | Likely cause |
|---|---|
| "That email and password do not match." | Wrong password or email, or the editor is not in `ADMIN_USERS`. Check that the entry's email is lower case and the line has no spaces around `=` or `,`. |
| "Sign-in is not set up on the server yet" | `ADMIN_SESSION_SECRET` is missing or shorter than 32 characters. Use `npm run admin:secret`. |
| "Too many attempts. Wait 15 minutes" | The rate limit. Wait, or sign in from a different network. |
| Signed in, then every page fails to load | The site was built without the right `NEXT_PUBLIC_API_URL`, or the page's address is not in `ALLOWED_ORIGINS` in `backend/wrangler.jsonc`. |
| "Your session ended" after a while | Normal after 12 hours, or after the editor list or session secret changed. Sign in again. |
| Saving shows a 403 | The page's address is not in `ALLOWED_ORIGINS`. Add it and let **Deploy API** run. |

## Local development
No secrets needed. In `backend/.dev.vars` (git-ignored) set `STORE=memory` and `ADMIN_DEV_EMAIL=you@local.test`,
then run `npm run dev` in `backend/`: the dashboard opens already signed in as that address. The shortcut is
ignored whenever a real database is configured, so it cannot be switched on in production by accident.
To try the real sign-in locally, leave `ADMIN_DEV_EMAIL` out and set `ADMIN_USERS`, `ADMIN_SESSION_SECRET`
and `IP_SALT` instead.
