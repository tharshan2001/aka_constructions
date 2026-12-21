# Website analytics

What we measure, and how to set it up. Nothing here uses cookies, so no cookie banner is needed.

| Question | Where to look |
|---|---|
| How many people visit, from where, on what device? | **Cloudflare Web Analytics** (Cloudflare dashboard) |
| Which Google searches bring people in? | **Google Search Console** |
| Which channel produces quote requests? | **The dashboard Overview** ("Where requests come from") and the **Found us via** column in Quote requests |

## 1. Cloudflare Web Analytics (5 minutes)

1. dash.cloudflare.com -> Workers & Pages -> the `aka-construction` project -> **Metrics** -> **Enable** under Web Analytics.
2. Deploy the site once (any push to `main`, or Publish in the dashboard). Cloudflare adds its small script on the next deploy.
3. Open the same Metrics tab a few minutes after visiting the site yourself. Your visit should appear.

The security rules in `public/_headers` already allow Cloudflare's script (`static.cloudflareinsights.com`) and its
reporting address (`cloudflareinsights.com`). If numbers never appear, open the site, press F12, look at the Console for a
"Content Security Policy" message and tell the developer which address it names.

## 2. Google Search Console (10 minutes)

1. search.google.com/search-console -> **Add property** -> choose **Domain** if you have your own domain (best), otherwise **URL prefix** with the full address.
2. Verify ownership. For a domain, Google gives a TXT record to add in Cloudflare DNS. For a `pages.dev` address use the HTML tag method and ask the developer to add the tag.
3. **Sitemaps** -> add `sitemap.xml`. The site publishes it automatically, along with `robots.txt`.
4. Data appears after a few days. Look at **Performance** for searches, clicks and average position.

### Custom domain
The sitemap uses the repository variable `SITE_URL`. Until you set it, it uses `https://aka-construction.pages.dev`.
When the real domain is live: GitHub -> Settings -> Secrets and variables -> Actions -> **Variables** -> add `SITE_URL`
(for example `https://www.akaconst.com`, no slash at the end), then redeploy.

## 3. Where quote requests come from

When someone submits the quote form, the website sends how they found it, taken from their first visit in that browser tab:

1. A tag on the link, if there is one (`?utm_source=...`).
2. Otherwise the website they came from (Google, Facebook, Instagram, WhatsApp and so on).
3. Otherwise **Direct** (typed the address, used a bookmark, or the app that opened the link hides where it came from).

Nothing is stored in the visitor's browser beyond the tab, and nothing is sent until they press Send.

### Tag the links you share
Anything you post yourself should carry a tag, because apps like WhatsApp and Facebook often hide the origin.
Add `?utm_source=NAME` (and optionally `&utm_campaign=NAME`) to the address:

| Where you share it | Link |
|---|---|
| WhatsApp status | `https://YOUR-SITE/?utm_source=whatsapp&utm_campaign=status` |
| Facebook post | `https://YOUR-SITE/?utm_source=facebook&utm_campaign=december-offer` |
| Printed flyer or QR code | `https://YOUR-SITE/?utm_source=flyer&utm_campaign=colombo-launch` |
| Google Business profile | `https://YOUR-SITE/?utm_source=google-profile` |

Use lowercase, and the same name every time (`facebook`, not `Facebook` and `fb`). Letters, numbers, spaces, `.`, `_` and `-` only.

### Where to see it
- **Overview** -> *Where requests come from*: the last 30 days, biggest first.
- **Quote requests**: each request shows "via ..." under the service.
- **Download spreadsheet**: two extra columns, *Found us via* and *Campaign*.

Requests received before this was added show **Not recorded**.

## What is not measured
Clicks on Call and Email, and how far people scroll. Cloudflare Web Analytics cannot count events. If you need them,
the next step is a cookieless event tool such as Umami (free tier), which would be added to the security rules the same way.
