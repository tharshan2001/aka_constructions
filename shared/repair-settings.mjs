// The dashboard was first filled with template text. Until an editor replaces those values, use the committed ones, so
// they never reach the website or search engines. Used by the site build and by the live content in the browser.
const TEMPLATE_SEO = {
  title: "AKA Construction Works | Engineering Future",
  description:
    "AKA Construction Works delivers innovative, reliable, and sustainable construction solutions for residential, commercial, and industrial projects.",
};
const TEMPLATE_EMAIL = /@buildcraft\.com$/i;

const SOCIAL_HOSTS = {
  facebook: ["facebook.com", "fb.com"],
  instagram: ["instagram.com"],
  linkedin: ["linkedin.com"],
  youtube: ["youtube.com", "youtu.be"],
};

function onHost(link, hosts) {
  try {
    const { hostname } = new URL(link);
    return hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

/**
 * @template T
 * @param {T} saved      settings from the dashboard
 * @param {T} committed  settings from content/settings.json
 * @returns {T}
 */
export function repairSettings(saved, committed) {
  const email = (value, fallback) => (TEMPLATE_EMAIL.test(value) ? fallback : value);
  const social = Object.fromEntries(
    // A link to another site (a meeting link pasted into Facebook, say) hides that icon instead of misleading people.
    Object.entries(saved.footer.social ?? {}).map(([key, link]) => [key, onHost(link, SOCIAL_HOSTS[key] ?? []) ? link : ""]),
  );
  return {
    ...saved,
    company: { ...saved.company, email: email(saved.company.email, committed.company.email) },
    seo: {
      title: saved.seo.title === TEMPLATE_SEO.title ? committed.seo.title : saved.seo.title,
      description: saved.seo.description === TEMPLATE_SEO.description ? committed.seo.description : saved.seo.description,
    },
    footer: { ...saved.footer, social },
    googleReviews: { ...saved.googleReviews, profileUrl: saved.googleReviews?.profileUrl || committed.googleReviews.profileUrl },
    forms: {
      ...saved.forms,
      endpoint: saved.forms.endpoint.trim() || committed.forms.endpoint,
      notifyEmail: email(saved.forms.notifyEmail, committed.forms.notifyEmail),
    },
  };
}
