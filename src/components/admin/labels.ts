/** "headingLine1" -> "Heading line 1" */
export function humanize(key: string) {
  const spaced = key.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/[_-]/g, " ").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** The field a path ends in, ignoring list positions: "items.2.gallery.0" -> "gallery". */
export const lastKey = (path: string) => path.split(".").filter((p) => !/^\d+$/.test(p)).at(-1) ?? "";

// Plain names for fields whose key means little to an editor. "hero.titleLine1" beats a bare "titleLine1".
const LABELS: Record<string, string> = {
  "hero.eyebrow": "Small line above the headline",
  "hero.titleLine1": "Headline",
  "hero.titleLine2": "Headline, orange part",
  "hero.body": "Text under the headline",
  "hero.poster": "Photo",
  "about.eyebrow": "Small line above the heading",
  headingLine1: "Heading, first line",
  headingLine2Prefix: "Heading, second line",
  headingLine2Highlight: "Heading, orange part",
  "about.body": "Text",
  "cta.body": "Text",
  headingPrefix: "Heading, start",
  headingHighlight: "Heading, orange part",
  headingSuffix: "Heading, end",
  button: "Button text",
  image: "Photo",
  avatar: "Photo of the person",
  imageAlt: "What the photo shows, for people who cannot see it",
  phoneHref: "Phone link: tel: then the number with no spaces",
  hours: "Opening hours",
  copyright: "Copyright line",
  "footer.blurb": "Short text in the footer",
  social: "Social media links",
  "seo.title": "Title on Google",
  "seo.description": "Text on Google",
  googleReviews: "Google reviews",
  profileUrl: "Link to your Google profile",
  "googleReviews.rating": "Average rating",
  count: "Number of reviews",
  author: "Who wrote it",
  when: "When, for example 2 months ago",
  endpoint: "Where the form sends requests (leave as it is)",
  accessKey: "Form service key (leave as it is)",
  notifyEmail: "Email for quote requests",
  clarityId: "Microsoft Clarity ID",
  metaPixelId: "Meta Pixel ID",
  target: "Number",
  suffix: "After the number, for example +",
  role: "Who they are",
  area: "Size",
  timeline: "How long it took",
  year: "Year finished",
  gallery: "More photos",
  contractType: "Type of contract",
  teamSize: "Team size",
  scope: "What you did",
  overview: "Full story",
  challenge: "What was difficult",
  result: "How it turned out",
  quoteBy: "Who said it",
  quote: "What the client said",
  milestones: "Milestones",
};

/** What an editor sees above a field. */
export function fieldLabel(path: string) {
  const keys = path.split(".").filter((p) => !/^\d+$/.test(p));
  const key = keys.at(-1) ?? "";
  return LABELS[keys.slice(-2).join(".")] ?? LABELS[key] ?? humanize(key);
}
