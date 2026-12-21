# CMS setup (Decap)

Admin lives at `/admin/` (`https://aka-construction.pages.dev/admin/` on Cloudflare Pages; see docs/deploy.md).
Content files are in `content/`; uploads go to `public/uploads/`.

## One-time setup
1. **GitHub OAuth app** – GitHub → Settings → Developer settings → OAuth Apps → New.
   Homepage URL = your site. Callback URL = `<proxy-url>/callback`.
2. **OAuth proxy** – deploy a tiny proxy (e.g. the Cloudflare Worker template
   <https://github.com/sterlingwes/decap-proxy>) with the app's client ID/secret.
3. Edit `public/admin/config.yml`: set `backend.repo` (`owner/aka_constructions`) and
   `backend.base_url` (the proxy URL, no path).
4. Give each editor **push access** to the repo (Decap requires it).

## Editing locally (no GitHub login)
```bash
npm run dev          # terminal 1
npx decap-server     # terminal 2
```
Open <http://localhost:3000/admin/> (with the Pages base path unset).

## Publishing flow
Editors save → Decap opens a PR (Draft) → move to *Ready* and publish → it merges to `main`
→ the existing GitHub Action rebuilds and deploys. `npm run build` validates `content/` first,
so a bad edit fails the build with a message instead of publishing a broken site.

## Notes
- New project cards need a unique **ID** (next unused number).
- Images: upload in the CMS (stored as `/uploads/...`) or paste an external URL.

## Contact / quote form
The quote form posts to **Settings → Contact form → endpoint** (CMS), or `forms.endpoint` in
`content/settings.json`. Pick one service:
- **Web3Forms** – endpoint `https://api.web3forms.com/submit`, plus its public access key.
- **Formspree** – endpoint `https://formspree.io/f/<id>`, leave the access key empty.

With no endpoint set, the form opens the visitor's email app addressed to the notification email
(it never pretends a message was sent). The form includes a hidden honeypot field against bots.

## Project pages
Each project gets its own page at `/projects/<slug>/`, built at deploy time. The slug comes from
the title, so renaming a project changes its URL. Optional **Gallery** photos appear on that page.

## Access control and safety (do this once, in GitHub)
`/admin/` is just a web page; **GitHub permissions are the lock**. Nobody can save or publish
without push access to the repository, and the OAuth proxy only passes GitHub's own login.

1. **Add editors as collaborators** (Settings → Collaborators) with *Write* access, and no one
   else. Remove people when they leave. Decap needs write access; it can't be narrower.
2. **Protect `main`** (Settings → Branches → add rule for `main`):
   - Require a pull request before merging (this makes the editorial workflow the only path).
   - Require the status checks **CI / Site** and **CI / Backend** to pass.
   - Do not allow bypassing; restrict who can push directly to `main`.
3. **CODEOWNERS** (`.github/CODEOWNERS`): replace `@OWNER`. Code, workflow and CMS-config
   changes then need the owner's review, while `content/` and `public/uploads/` don't.
   Turn on "Require review from Code Owners" in the branch rule to enforce it.
4. **OAuth app**: keep the GitHub OAuth client secret only in the proxy's secrets, never in the repo.
   Optionally make the proxy reject users who aren't in your allowed list.
5. The admin page loads Decap from a CDN pinned to an exact version (`3.20.0` in
   `public/admin/index.html`). Upgrade it deliberately and test `/admin/` afterwards.

## What CI checks
`.github/workflows/ci.yml` runs on every pull request: content schema, duplicate
project IDs, uploads exist / are images / are ≤ 1.5 MB, type-check, and a full Pages build.
The deploy workflow also runs the content check (`prebuild`) before building.
