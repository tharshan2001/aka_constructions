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

Run these from the repository root (not from `backend/`). The script asks for what it needs first, then hands the
result straight to wrangler, so there is nothing to copy and paste. Typing a password is hidden.

**1. Store the session secret** (a random 48-character string made for you):
```bash
node scripts/admin-user.mjs set-secret
```

**2. Store the editor list.** It asks for the password twice (at least 12 characters; three or four random words
work well), then uploads only a hash of it. The password itself is never stored or shown.
```bash
node scripts/admin-user.mjs set-user editor@example.com
```
This **replaces** the whole list. For several editors, run `node scripts/admin-user.mjs user <email>` once for
each (it prints one line), join the lines with commas (`one@example.com=...,two@example.com=...`), and store the
result with `npx wrangler secret put ADMIN_USERS --name aka-api`.

Wrangler should answer "Success! Uploaded secret ...". Secrets take effect immediately; no deploy is needed. Never
paste them into chat, an issue or a file in the repo. If you ever paste a value by hand, check the masked length
wrangler shows: the session secret is 48 characters and one editor's line is about 84.

**4. Check the dashboard knows where the API is.** The site build reads `NEXT_PUBLIC_API_URL`
(`.github/workflows/deploy-site.yml` sets it to the Worker's `workers.dev` address, or to the repository
variable `API_URL` if you set one). Redeploy the site after changing it.

**5. Try it.** Open `/manage`, sign in, make a small edit and press Save, then Sign out from the account menu.

## Day to day

| Task | How |
|---|---|
| Add an editor | Make their line with `node scripts/admin-user.mjs user new@example.com`, then store the **full** list (the old lines plus the new one, comma separated) with `npx wrangler secret put ADMIN_USERS --name aka-api`. |
| Remove an editor | Run `npx wrangler secret put ADMIN_USERS` with their line left out. They are locked out at once. |
| Change a password | With one editor: run `node scripts/admin-user.mjs set-user <email>` again. With several, make a new line and swap it into the list as above. |
| Forgotten password | Same as changing it: the site owner sets a new one. There is no email reset. |
| Sign everyone out | Run `node scripts/admin-user.mjs set-secret` again: it stores a new random secret. |
| See who saved what | Each save records the editor's email (`updatedBy`) and appears in the section's History. |

## Troubleshooting

| What you see | Likely cause |
|---|---|
| "That email and password do not match." | Wrong password or email, or the editor is not in `ADMIN_USERS`. Check that the entry's email is lower case and the line has no spaces around `=` or `,`. |
| "Sign-in is not set up on the server yet" | `ADMIN_SESSION_SECRET` is missing or shorter than 32 characters. Repeat step 1 of the setup. |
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
