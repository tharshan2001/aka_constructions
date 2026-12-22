# Backups and restore

## What is backed up
Every night (03:00 UTC, the same Cloudflare cron that keeps the free Atlas database awake) the Worker
copies everything editors saved into `backups/content.json` in this repository: all six content sections
plus the 20 newest earlier versions of each. It only commits when something changed, so git history is the
backup history. The dashboard Overview shows the last result and turns red if a backup failed, is not set
up, or is more than 2 days old. **Back up now** runs one immediately.

Not included, on purpose:
- **Quote requests** (names and phone numbers). The repository may be public, so personal data stays out of
  it. Download them any time from the dashboard: Quote requests -> **Download spreadsheet**. They are deleted from the
  database after 12 months automatically.
- **Images.** Photos uploaded in the dashboard live in the database (`media` collection), so they are not in the nightly backup; older ones are files in `public/uploads/` in git. Keep the originals of anything you cannot replace.
- **Secrets.** They live only in GitHub and Cloudflare.

Setup: the backup uses `GITHUB_REPO` and `GITHUB_MEDIA_TOKEN` (a fine-grained token with Contents: write).
If `main` is protected, let that token bypass the rule for `backups/**`. Backup commits do not trigger a site
deploy.

## Restore drill (do this once on a scratch cluster, then yearly)
Use a database user that can WRITE (not the read-only `site_build` user), and never paste the connection
string into chat or commit it.

1. Pick the backup. Latest: `backups/content.json`. An older one: `git log -- backups/content.json`, then
   `git show <commit>:backups/content.json > /tmp/old-backup.json`.
2. Dry run (writes nothing, shows what would change):
   ```bash
   MONGODB_URI='mongodb+srv://...' node scripts/restore-content.mjs backups/content.json
   ```
3. Apply:
   ```bash
   MONGODB_URI='mongodb+srv://...' node scripts/restore-content.mjs backups/content.json --apply
   ```
   Anything it overwrites is first saved as a revision, so you can undo the restore from the dashboard's
   History. Invalid data in a backup is refused, never half-restored.
4. The website shows the restored content within seconds; refresh it to check.

## If the Atlas cluster is gone or paused
Create a new free cluster, create the two users (see `backend/README.md`), run
`node backend/scripts/seed.mjs` once to create indexes, then restore as above and update the
`MONGODB_URI` / `CONTENT_MONGODB_URI` secrets. Because the site builds fall back to the committed
`content/*.json`, the public website keeps working throughout; only the dashboard is affected.
