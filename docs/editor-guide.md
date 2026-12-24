# Editing the AKA Construction Works website

> This page describes the older Decap CMS at `/admin/`. The new dashboard at `/manage` is described in
> `docs/dashboard-guide.md`.

You don't need to touch any code. Everything is edited at **`<site address>/admin/`**.

## Log in
Open the admin address and choose **Login with GitHub**. You need a GitHub account that the
site owner has added to the repository. Not working? Ask the owner to check your access.

## What you can change
| Menu | What it controls |
|---|---|
| **Site Content → Projects** | Project cards and each project's own page (photo, facts, description, overview, scope of work, challenge and result, build timeline, client quote, gallery) |
| **Site Content → Services / Testimonials / Stats Strip / Process Steps** | Those sections of the home page |
| **Page Text & Settings → Settings** | Company address, phone, email, hours, search-engine title, Hero / About / banner text, contact form, footer text and social links, Google reviews (see [google-reviews.md](google-reviews.md)) |

## Make a change
1. Open the item, edit it, and click **Save**. This creates a **Draft**.
2. Drag the card on the **Workflow** tab (top of the page) to **In review**, then **Ready**.
   (Or use the **Set status** menu inside the editor.)
3. Click **Publish → Publish now**. The site rebuilds and goes live in about 1–2 minutes.

If the automatic check fails (a red cross on the draft), the message says which field is wrong.
Fix it and save again. A failed check never reaches the live site.

## Adding a project
**Projects → Add Project.** Give it the next unused **ID** number (look at the highest existing
one and add 1). Fill in every field. The project's page address is made from its title,
so avoid renaming live projects.

## Photos
- Upload through the image field, or paste a web address.
- Keep each file **under 1.5 MB** (aim for ~1600 px wide JPEG or WebP). Larger files fail the check.
- Write **alt text** where asked. It describes the photo for screen readers and search engines.

## Don't
- Don't leave a required field empty. The checker will reject it.
- Don't put personal phone numbers or private details on the site.
- Don't edit files directly in GitHub unless you are the site owner.
