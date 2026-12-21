# Using the website dashboard

For the people who run the site day to day. No code needed. Open **`<site address>/manage`** and sign in with
the email address the site owner added for you (you get a code by email, or sign in with Google if that is set up).

If you see "You are not signed in, or your email is not on the editors list", ask the site owner to add you.

## The four things you will do

### 1. Answer new quote requests (Quote requests)
- The sidebar shows how many are new. Open **Quote requests**: new ones are first and highlighted.
- Tap the number to call. When you have rung them, change **Status** to *Contacted*; mark it *Closed* when the
  job is won, lost or no longer needed. A toast offers **Undo** if you picked the wrong one.
- Use **Note** to remember details ("called Tuesday, wants a quote by Friday"). Notes are only visible here.
- A request still *New* after more than a day turns red.
- **Download spreadsheet** saves everything as a CSV file you can open in Excel or Sheets.
- Requests are deleted automatically after 12 months. Download first if you want to keep them.

### 2. Change the website text (Website content)
Pick a page in the sidebar. **Company & pages** is split into small pages: Company details, Homepage banner, About us, Call to action, Search listing, Google reviews and Contact form. Below them are Services, Projects, Statistics, Our process and Testimonials. Google reviews are copied in by hand; see [google-reviews.md](google-reviews.md). Each settings page shows only its own fields; saving one never touches the others.
- Edit, then **Save** (or press Ctrl/Cmd + S). Saving does **not** change the live website.
- **Discard** throws away unsaved edits. **History** lists earlier saved versions; restoring one is saved as a
  new version, so you can undo it.
- For lists (projects, services...) use the arrows to reorder, **Add** for a new entry and the red bin to
  remove one. Removing asks first, and nothing is lost until you save.
- **Overview** also shows where recent quote requests came from; how that works and how to tag links is in [analytics.md](analytics.md).
- Long lists (more than 10 projects, say) are shown 10 at a time with page buttons below. Quote requests (20 a page), photos (24) and History (8) are paged too.
- If you try to leave a page with unsaved edits, you are asked first.
- If a field is wrong, a message says which one and what to do. Fix it and save again.
- "Unpublished" next to a section means you saved changes the public site does not have yet.
- If you see "Someone else saved this section first", press **Reload latest** and redo your change. Nothing was
  overwritten.

### 3. Add photos (Images, or the photo button on any picture field)
- Drag photos in or choose them. JPG, PNG and WebP only. They are shrunk automatically for the website.
- On a picture field use **Change photo** or **Remove**. "Use an image address instead" is for a picture that
  lives on another website.
- New photos go live with the next Publish, like text changes. If you see "Photo uploads are switched off", ask
  the site owner to turn them on.

### 4. Put changes on the website (Publish)
- The **Publish** button is at the top right of every page, with a number showing how many sections are waiting.
- It shows what will go live. Press **Publish now**. The site updates in about 2 to 4 minutes; refresh the
  website to see it. You can publish again after 5 minutes.
- The Publish page shows whether the site is still updating and when it last published. It cannot see the
  build itself, so if the website has not changed after 10 minutes, tell the site owner.
- Before the build the text is checked once more, so a bad edit cannot break the live site: the old version
  stays up and the owner is told.

## Backups
Every night the content is copied into the project history, and **Back up now** on the Overview page runs one
immediately. Quote requests and photos are not part of it (see `docs/restore.md`). A red line on the
Overview page means a backup failed or is more than 2 days old: tell the site owner.

## When something goes wrong
| Problem | What to do |
|---|---|
| Cannot sign in | Check you used the right email; ask the owner to add you. |
| Save fails with a red message | Read the message; it names the field. If it says the server could not be reached, check your connection and press **Try again** in the notice. |
| Publish does not start | Read the notice in the dialog. "Not switched on" means the owner must finish setup. "Wait a moment" means a publish just started. |
| Website did not change | Wait 5 minutes, refresh with Ctrl/Cmd + Shift + R, then tell the owner. |
| Deleted or changed something by mistake | Content: **History** -> Restore. Quote request status: **Undo** right after, or set it again. |
