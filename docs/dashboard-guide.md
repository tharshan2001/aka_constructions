# Using the website dashboard

For the people who run the site day to day. No code needed. Open **`<site address>/manage`** and sign in with
the email address the site owner added for you and your password.

If you see "You are not signed in, or your email is not on the editors list", ask the site owner to add you.

The menu has five pages: **Overview**, **Requests**, **Projects**, **Website** and **Photos**. On a phone it is along
the bottom of the screen. Your account (change password, sign out) is bottom left, or top right on a phone.

## Overview: who to call today
- The list holds every new quote request and every reminder that is due, longest wait first.
- **Call** and **WhatsApp** open your phone or WhatsApp. WhatsApp is only offered for mobile numbers.
- Press **Called** when you have spoken: a new request becomes *Contacted*, its reminder is cleared and it leaves the list. **Undo** brings it back.
- **Finish your website** lists what is still sample content. It disappears when everything is replaced.
- **How people found you** counts the requests of the last 30 days. See [analytics.md](analytics.md).

## Requests: everyone who asked for a quote
- Search by name, phone number or job. Choose a stage to see only those requests.
- Open a request to see it all, and set where it is up to: *New*, *Contacted*, *Quote sent*, *Won*, or *Closed* for work that is not going ahead.
- **Remind me to call** puts the request on the Overview list on that day. It does not send a message or an alert.
- **Add a note** for each conversation. Notes are dated and only visible here.
- **Download spreadsheet** saves everything, notes included, as a CSV file for Excel or Sheets.
- Requests are deleted automatically after 12 months. Download first if you want to keep them.

## Projects
- Drag a card, or use its arrows, to change the order. The first 4 that are not hidden show on the homepage.
- **Hide** takes a project off the website and keeps it here. At least one must stay visible.
- Drop photos on **Add a project from photos** to start a new one: the first photo becomes the main one.
- Overview, scope, challenge, result, milestones and client quote are optional: what you leave empty is not shown. Use only real facts and real quotes.
- A new project opens in a pop-up on the website until its own page has been built, a few minutes after you save.
- Renaming a project changes its web address, and the old address stops working. Avoid it once a link has been shared.

## Website: the text on every section
- Sections are in the order visitors see them. **Behind the scenes** holds the Google listing, the quote form and visitor tracking ([analytics.md](analytics.md)). Google reviews are copied in by hand; see [google-reviews.md](google-reviews.md).
- The **preview** shows the section as you type, before anything is saved. On a phone press **Show preview**.
- Keep the name, address, phone and hours the same here and on your Google Business Profile.

## Saving
- Nothing changes on the website until you press **Save and publish** (or Ctrl/Cmd + S). Then it is live within a few seconds.
- **Undo changes** throws away unsaved edits. **Earlier versions** lists what was saved before; restoring one is saved as a new version, so you can undo that too.
- If a field is wrong, a message says which one and what to do. If you leave with unsaved edits, you are asked first.
- If you see "Someone else saved this section first", press **Reload latest** and redo your change. Nothing was overwritten.
- Search titles, share previews, project pages and the list of pages for Google update by themselves about 3 minutes later. Google then needs days or weeks to show new text in its results.

## Photos
- Drag photos in or choose them. JPG, PNG and WebP only. They are shrunk automatically; the limit is 1.5 MB after shrinking.
- Each photo says where it is used. To use one, open that page and press **Change photo**.

## Backups
Every night the content is copied into the project history, and **Back up now** on the Overview page runs one
immediately. Quote requests and photos are not part of it (see `docs/restore.md`). A red line on the
Overview page means a backup failed or is more than 2 days old: tell the site owner.

## When something goes wrong
| Problem | What to do |
|---|---|
| Cannot sign in | Check you used the right email, then use **Forgot password?** on the sign-in screen. Still stuck? Ask the owner to add you. |
| Change your password | Account menu (bottom left, or top right on a phone) -> **Change password**. Other devices are signed out. |
| Save fails with a red message | Read the message; it names the field. If it says the server could not be reached, check your connection and press **Try again** in the notice. |
| Website did not change | Wait half a minute, refresh with Ctrl/Cmd + Shift + R, then tell the owner. |
| Deleted or changed something by mistake | Content: **Earlier versions** -> Restore. Quote request status: **Undo** right after, or set it again. |

## Service pages

Each service card on the homepage opens a page about that work, such as "House builders in Colombo". Google can show these pages for local searches. Their text is not in the dashboard yet: it is in `src/lib/data/service-pages.ts`, so ask a developer to change it. A service's icon decides which page its card opens.
