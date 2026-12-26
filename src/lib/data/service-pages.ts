import type { FaqItem } from "@/lib/data/faq";
import type { Service } from "@/lib/data/services";

/**
 * One page per kind of work, named the way people search ("house builders in Colombo"). Each page must help someone
 * who lands on it: keep the text different on every page, and state only what the company really does.
 */
export type ServicePage = {
  slug: string;
  /** Short name for menus and links. */
  name: string;
  /** Page title in Google, before the company name. */
  title: string;
  description: string;
  heading: string;
  intro: string[];
  /** Must match a service in the quote form to preselect it; anything else is sent as a note. */
  quote: string;
  sections: { heading: string; body?: string; points: { title: string; text: string }[] }[];
  faq: FaqItem[];
};

export const servicePages: ServicePage[] = [
  {
    slug: "house-builders-colombo",
    name: "House builders",
    title: "House Builders in Colombo, Sri Lanka",
    description: "Looking for house builders in Colombo? See what a new house price depends on, the approvals you need and how the work runs. Get a free quote.",
    heading: "House builders in Colombo",
    intro: [
      "AKA Construction Works builds new houses in and around Colombo. You can come to us with finished drawings and ask for a building price, or start with only a plot of land and have us handle the design as well.",
      "Every plot and family is different, so we price each house from its own drawings instead of quoting one figure for everyone.",
    ],
    quote: "Residential Construction",
    sections: [
      {
        heading: "What the price of a house depends on",
        body: "Two houses with the same floor area can cost very different amounts. These are the main reasons.",
        points: [
          { title: "Floor area and number of floors", text: "More floors on a small plot save land, but need stronger foundations, columns and a staircase." },
          { title: "The ground", text: "Low or filled land, common around Colombo, can need deeper foundations. A soil test before the design is finished avoids surprises." },
          { title: "Finishes", text: "Tiles, windows, kitchen, bathrooms and roofing are where two similar houses differ most." },
          { title: "Access to the site", text: "Narrow lanes mean smaller deliveries and more handling, which adds time and cost." },
        ],
      },
      {
        heading: "Before you start building",
        points: [
          { title: "Have the land papers and survey plan ready", text: "The architect needs the exact boundaries, and the approval application asks for them." },
          { title: "Get the development permit first", text: "It comes from your local authority, such as the Colombo Municipal Council, or from the Urban Development Authority, depending on the land and the building." },
          { title: "Agree the price from a bill of quantities", text: "It lists every item and amount, so you can compare builders fairly and see what a change will cost." },
          { title: "Link payments to finished stages", text: "Foundation, structure, roof, then finishes. You pay for work you can see." },
        ],
      },
    ],
    faq: [
      { question: "Can you build from drawings I already have?", answer: "Yes. Send us the drawings with the site location and we will prepare a quote from them. If something needs an engineer's or architect's attention, it is best to settle it before work starts." },
      { question: "Can you help if I have land but no plan?", answer: "Yes. With design and build, the design and the construction are handled together, so the house is planned around your budget from the beginning." },
      { question: "How long does it take to build a house?", answer: "It depends on the size, the ground, the finishes and the weather, and approvals come before any work on site. We give a timeline with your quote, once we have seen the drawings and the site." },
    ],
  },
  {
    slug: "commercial-construction-colombo",
    name: "Commercial and industrial",
    title: "Commercial Building Contractors in Colombo",
    description: "Commercial and industrial building contractors in Colombo for offices, shops, warehouses and factories. See how to prepare a brief, then get a free quote.",
    heading: "Commercial and industrial building contractors in Colombo",
    intro: [
      "AKA Construction Works builds commercial and industrial buildings from its office in Colombo: places where people work, sell, store and make things.",
      "For a business, the opening date matters as much as the price. That is why we ask early about how you will use the building and when you need to move in.",
    ],
    quote: "Commercial Construction",
    sections: [
      {
        heading: "What each kind of building needs",
        points: [
          { title: "Offices", text: "Open floors that can be divided later, enough power and data points, cooling, lifts and parking." },
          { title: "Shops and showrooms", text: "A clear front, wide spans without columns, easy deliveries and good lighting." },
          { title: "Warehouses", text: "Clear height, a floor strong enough for racking and forklifts, loading bays and room for trucks to turn." },
          { title: "Factories", text: "Floors and foundations for machinery, drainage, ventilation, heavier power supply and space to expand." },
        ],
      },
      {
        heading: "What to send us for a useful quote",
        points: [
          { title: "Location and land size", text: "What may be built depends on the zone, the road width and the plot." },
          { title: "How the space will be used", text: "The number of people, the vehicles, and any machines or heavy storage." },
          { title: "Drawings, if you have them", text: "Even a sketch helps. If you have none, we can take on the design too." },
          { title: "Your opening date", text: "We can then tell you early whether the programme is realistic." },
        ],
      },
    ],
    faq: [
      { question: "Do commercial buildings need different approvals from houses?", answer: "Usually more of them. On top of the development permit, larger or public buildings can need fire safety clearance, and some industries need an environmental licence. Confirm what applies to your site with the local authority or the Urban Development Authority." },
      { question: "Can the work be done in stages?", answer: "Often, yes. A building can be planned so that one part opens while another is finished. It has to be decided at the design stage, because access, safety and services must be separated." },
      { question: "Can one company handle both the design and the construction?", answer: "Yes, that is called design and build. You deal with one company for both, and the cost is checked while the design is still easy to change." },
    ],
  },
  {
    slug: "house-renovation-colombo",
    name: "Renovation",
    title: "House Renovation in Colombo",
    description: "House renovation and remodelling in Colombo. What to check in an older building first, how to plan the work and how to avoid extra costs. Free quote.",
    heading: "House renovation and remodelling in Colombo",
    intro: [
      "AKA Construction Works renovates and remodels existing houses and buildings in Colombo, from changing how the rooms work to bringing an older property up to date.",
      "Renovation is different from new building: some problems only show once walls and ceilings are opened. A careful look at the start is what keeps the cost under control.",
    ],
    quote: "Renovation & Remodeling",
    sections: [
      {
        heading: "What to check first in an older building",
        points: [
          { title: "Damp and leaks", text: "Repair the roof, gutters and pipes before spending on paint, floors or ceilings." },
          { title: "Wiring and plumbing", text: "Old wiring may not be safe for air conditioning and modern kitchens. Replacing it is cheapest while the walls are open." },
          { title: "Which walls carry weight", text: "An engineer should confirm this before any wall is moved or removed." },
          { title: "Foundations, if you want another floor", text: "The existing foundations and columns must be able to carry it. This has to be checked by an engineer first." },
        ],
      },
      {
        heading: "How to keep a renovation on budget",
        points: [
          { title: "Decide everything before work starts", text: "Changes made halfway through are the most common reason for extra cost." },
          { title: "Ask for an itemised price", text: "It should show what is removed, what is repaired and what is new." },
          { title: "Keep some money aside", text: "Older buildings nearly always hide something. Plan for it instead of being surprised by it." },
          { title: "Plan where you will live", text: "Working room by room lets you stay, but takes longer than an empty house." },
        ],
      },
    ],
    faq: [
      { question: "Do I need approval to renovate my house?", answer: "Painting, tiling and similar repairs normally do not need a permit. Changing the structure, adding floor area or changing how the building is used usually does. Check with your local authority before you begin." },
      { question: "Is it cheaper to renovate or rebuild?", answer: "If the foundations, structure and roof are sound, renovating usually costs less. When several of those need replacing, a new building can be the better value. An inspection of the building will tell you which case yours is." },
      { question: "Can you quote from photos?", answer: "Photos and measurements help us understand the work, but a price you can rely on needs a visit, because the condition of the building decides so much of the cost." },
    ],
  },
  {
    slug: "design-and-build-colombo",
    name: "Design and build",
    title: "Design and Build Contractors in Colombo",
    description: "Design and build in Colombo: one company for the plans, the approvals stage and the construction. See how it works, and when it suits you. Free quote.",
    heading: "Design and build in Colombo",
    intro: [
      "With design and build, one company is responsible for both the drawings and the construction. AKA Construction Works offers it for houses, commercial buildings and industrial buildings.",
      "The person drawing the plan and the person pricing it work together, so you find out early if an idea will not fit the budget.",
    ],
    quote: "Design & Build",
    sections: [
      {
        heading: "How it works, step by step",
        points: [
          { title: "Consultation", text: "We listen to what you need, look at the land and talk about the budget." },
          { title: "Planning and design", text: "The layout, structure and materials are worked out, and changed while changes are still cheap." },
          { title: "Pre-construction", text: "Permits, resources and the site are prepared before building begins." },
          { title: "Construction and handover", text: "The building goes up, is checked, and is handed over to you." },
        ],
      },
      {
        heading: "Which way suits you?",
        points: [
          { title: "Design and build", text: "Good when you want one point of contact and a cost that is watched from the first sketch." },
          { title: "Separate architect and builder", text: "Good when you already have an architect, or want several builders to price the same finished drawings." },
          { title: "Project management", text: "Good when several parties are involved and you want someone to look after time, cost and quality for you." },
        ],
      },
    ],
    faq: [
      { question: "Is design and build more expensive?", answer: "Not necessarily. You pay for a design either way. What changes is that the builder's knowledge of costs is used while the design is being made, which can avoid expensive redrawing later." },
      { question: "Can I still choose the materials and the look?", answer: "Yes. You approve the design and the main materials before construction starts. It is best to settle them early, because late changes affect both the price and the time." },
      { question: "What do I need for a first meeting?", answer: "The location and size of the land, the survey plan if you have it, a rough budget, and a list of the rooms or spaces you need. Pictures of buildings you like are useful too." },
    ],
  },
];

/** The dashboard can rename services, but the icon says what kind of work each one is. */
const PAGE_FOR_ICON: Record<Service["icon"], string> = {
  home: "house-builders-colombo",
  building: "commercial-construction-colombo",
  factory: "commercial-construction-colombo",
  renovation: "house-renovation-colombo",
  design: "design-and-build-colombo",
  shield: "design-and-build-colombo",
};

export const servicePath = (service: Service) => `/services/${PAGE_FOR_ICON[service.icon]}/`;
