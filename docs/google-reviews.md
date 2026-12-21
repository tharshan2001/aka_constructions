# Google reviews on the website

The home page can show reviews from your Google Business Profile, with the average rating and a link to
your listing. You copy the reviews in yourself. The site does **not** fetch them from Google, so there is
no API key, no billing and nothing to keep running.

## How it works
- The reviews live in `content/settings.json`, under `googleReviews`. You edit them in the CMS; nobody
  needs to touch the file.
- When the site is built, the section is drawn into the page like any other. It appears below
  **Testimonials**, before the footer.
- **While the list of reviews is empty, the section is hidden.** A fresh site shows nothing until you add the first review.
- Reviews do not update by themselves. When a new review arrives on Google, add it here and publish.

## Adding or changing reviews

### In the dashboard (`/manage`)
1. Open **Website content → Google reviews**.
2. Fill in the fields below, then press **Save** (or Ctrl/Cmd + S).
3. Open **Publish** and publish. The site rebuilds and goes live in a minute or two.

### In the older editor (`/admin`)
1. Open **Page Text & Settings → Settings → Google reviews**.
2. Fill in the fields, **Save**, then move the draft to **Ready** and **Publish** (see [editor-guide.md](editor-guide.md)).

## The fields
| Field | What to enter |
|---|---|
| **Google profile link** | The address of your Google Maps listing. It becomes the "See all reviews on Google Maps" link. Must start with `https://`. Leave empty to hide the link. |
| **Average rating** | The number Google shows next to your name, for example `4.8`. Between 0 and 5. Use `0` to hide the rating. |
| **Number of reviews** | The total Google shows, for example `25`. Use `0` to hide it. |
| **Reviews** | One entry per review (see below). Use the arrows to reorder; the first one is shown first. |

Each review has:

| Field | What to enter |
|---|---|
| **Reviewer name** | The name as it appears on Google. |
| **Stars** | A whole number from 1 to 5. |
| **Review text** | The review, copied as written. Do not edit or shorten the wording. |
| **When** | Optional, for example `2 months ago`. Leave empty to hide it. |

## Good practice
- Only copy reviews that are really on your Google profile, and word them exactly as the reviewer did.
  Do not invent, rewrite or pick only the five-star ones in a way that misleads visitors.
- Keep the rating and the count in step with Google. If you do not update them, remove them (set both to `0`).
- Four to six reviews is plenty. The cards wrap into rows of three on a wide screen.

## If something looks wrong
| Problem | Fix |
|---|---|
| The section does not appear | The list is empty, or you saved but did not publish yet. |
| Save is refused | The message names the field. Common causes: a link that does not start with `https://`, stars outside 1 to 5, or a review with an empty name or text. |
| The link goes nowhere | Open your listing on Google Maps, copy the address from the browser, and paste it into **Google profile link**. |

## For developers
- Content shape: `googleReviews` in `shared/content-schemas.mjs`. It has a default, so content saved before
  this existed (for example a database copy) still passes the build check.
- Component: `src/components/site/GoogleReviews.tsx`, placed after `Testimonials` in `src/app/page.tsx`.
- CMS: the `googleReviews` group in `public/admin/config.yml`, and the "Google reviews" page in
  `SETTINGS_PARTS` in `src/components/admin/nav.ts` for the dashboard.
- An earlier version fetched reviews live through the Google Places API. It was removed because it needs a
  billing account; the Worker has no `/api/reviews` route any more.
