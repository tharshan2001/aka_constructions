# Using the website dashboard

For the people who run the site day to day. No code needed. Open **`<site address>/manage`** and sign in with
the email address the site owner added for you and your password.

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
Pick a page in the sidebar. **Company & pages** is split into small pages: Company details, Homepage banner, About us, Call to action, Search listing, Google reviews, Contact form and Visitor tracking (see [analytics.md](analytics.md)). Below them are Services, Projects, Statistics, Our process, Testimonials and Questions & answers. Google reviews are copied in by hand; see [google-reviews.md](google-reviews.md). Each settings page shows only its own fields; saving one never touches the others.
- Edit, then **Save** (or press Ctrl/Cmd + S). The change is on the website within seconds.
- **Discard** throws away unsaved edits. **History** lists earlier saved versions; restoring one is saved as a
  new version, so you can undo it.
- For lists (projects, services...) use the arrows to reorder, **Add** for a new entry and the red bin to
  remove one. Removing asks first, and nothing is lost until you save.
- **Overview** also shows where recent quote requests came from; how that works and how to tag links is in [analytics.md](analytics.md).
- The homepage shows the first 4 projects, so put your best ones at the top. All of them are on the "View all projects" page.
- Long lists (more than 10 projects, say) are shown 10 at a time with page buttons below. Quote requests (20 a page), photos (24) and History (8) are paged too.
- If you try to leave a page with unsaved edits, you are asked first.
- If a field is wrong, a message says which one and what to do. Fix it and save again.
- If you see "Someone else saved this section first", press **Reload latest** and redo your change. Nothing was
  overwritten.

### 3. Add photos (Images, or the photo button on any picture field)
- Drag photos in or choose them. JPG, PNG and WebP only. They are shrunk automatically for the website.
- On a picture field use **Change photo** or **Remove**. "Use an image address instead" is for a picture that
  lives on another website.
- An uploaded photo is ready at once. It shows on the website as soon as you save the page that uses it, like any
  other change. The limit is 1.5 MB after shrinking.

### 4. Your changes go live by themselves
- There is no Publish step. When you press **Save**, the change is on the website within a few seconds. Refresh
  the website to see it (a visitor who loaded the page a moment ago sees it on their next visit or refresh).
- The text is checked when you save, so a bad edit is refused with a message and never reaches the site.
- Search titles and descriptions, share previews, each project's own page and the list of pages for Google update by
  themselves about 3 minutes later. Google then needs days or weeks to show the new text in its results.
- Each project has its own page. Overview, scope, challenge, result, milestones and client quote are optional: what you leave empty is not shown. Use only real facts and real quotes.
- A new project opens in a pop-up until its page has been built, a few minutes after you save.
- Renaming a project changes its web address, and the old address stops working. Avoid it once a link has been shared.
- Keep the name, address, phone and hours the same here and on your Google Business Profile.

## Backups
Every night the content is copied into the project history, and **Back up now** on the Overview page runs one
immediately. Quote requests and photos are not part of it (see `docs/restore.md`). A red line on the
Overview page means a backup failed or is more than 2 days old: tell the site owner.

## When something goes wrong
| Problem | What to do |
|---|---|
| Cannot sign in | Check you used the right email, then use **Forgot password?** on the sign-in screen. Still stuck? Ask the owner to add you. |
| Change your password | Account menu (bottom left) -> **Change password**. Other devices are signed out. |
| Save fails with a red message | Read the message; it names the field. If it says the server could not be reached, check your connection and press **Try again** in the notice. |
| Website did not change | Wait half a minute, refresh with Ctrl/Cmd + Shift + R, then tell the owner. |
| Deleted or changed something by mistake | Content: **History** -> Restore. Quote request status: **Undo** right after, or set it again. |

## Service pages

Each service card on the homepage opens a page about that work, such as "House builders in Colombo". Google can show these pages for local searches. Their text is not in the dashboard yet: it is in `src/lib/data/service-pages.ts`, so ask a developer to change it. A service's icon decides which page its card opens.
