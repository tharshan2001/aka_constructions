import type { FaqItem } from "@/lib/data/faq";
import type { ServicePage } from "@/lib/data/service-pages";

/**
 * Answers to what people search for before they pick a builder. Each guide must be useful on its own.
 * Official rules need a source and the date they were checked; never add a price that is not ours.
 */
export type Guide = {
  slug: string;
  name: string;
  title: string;
  description: string;
  heading: string;
  intro: string[];
  sections: ServicePage["sections"];
  faq: FaqItem[];
  /** Day the facts were last checked, YYYY-MM-DD. */
  checked: string;
  source?: { name: string; url: string };
};

export const guides: Guide[] = [
  {
    slug: "house-construction-cost-sri-lanka",
    name: "House construction costs",
    title: "House Construction Cost in Sri Lanka",
    description: "What decides the cost of building a house in Sri Lanka, what a price per square foot can leave out, and how to compare two quotes fairly.",
    heading: "What decides the cost of building a house in Sri Lanka",
    intro: [
      "Most people ask for a price per square foot first. It is a useful way to start, but two builders can quote the same rate and include very different things.",
      "We do not publish one rate, because it would be wrong for most houses. This guide shows what moves the price, and what to check before you compare quotes.",
    ],
    sections: [
      {
        heading: "What a price per square foot can leave out",
        body: "Ask about each of these before you compare one rate with another.",
        points: [
          { title: "Which area is counted", text: "Balconies, a garage, a roof terrace and stairs may be counted in full, in part or not at all. The same house can look cheaper just because more area is counted." },
          { title: "Work outside the house", text: "Boundary walls, gates, paving, drains, landscaping and a well are often separate." },
          { title: "Connections", text: "Electricity, water and sewer connections have their own charges. Ask who applies and who pays." },
          { title: "Fittings", text: "Pantry cupboards, wardrobes, light fittings, air conditioning and hot water may not be in the rate." },
          { title: "Plans and approvals", text: "Architect, engineer, soil test, survey and permit fees can be on top of the building price." },
          { title: "Taxes", text: "Check whether the price already includes them." },
        ],
      },
      {
        heading: "Where the money goes",
        points: [
          { title: "Foundation and structure", text: "Excavation, concrete, steel, columns, beams and slabs. Soft or filled ground and extra floors push this part up." },
          { title: "Walls and roof", text: "Brick or block work, plaster, roof frame and covering. A simple shape needs fewer corners, valleys and gutters." },
          { title: "Services", text: "Wiring, plumbing, drainage and waterproofing. It is hard to change once the walls are closed, so do not save here." },
          { title: "Finishes", text: "Tiles, doors, windows, bathrooms, kitchen and paint. You have the most control over this part." },
        ],
      },
      {
        heading: "Ways to lower the cost without a worse house",
        points: [
          { title: "Build less area", text: "A well planned smaller house costs less to build, cool and maintain than a larger one with wasted corridors." },
          { title: "Keep the shape simple", text: "Stack bathrooms above each other and line up walls between floors, so pipes and beams stay short." },
          { title: "Choose finishes before work starts", text: "Late choices cause delays and rework. Set an amount for tiles and fittings, then shop within it." },
          { title: "Plan for a second stage", text: "If you may add a floor later, design the foundation and columns for it now. Strengthening them afterwards costs far more." },
        ],
      },
    ],
    faq: [
      { question: "Can I get a price before I have drawings?", answer: "You can get a rough range from the floor area, the number of floors, the location and the level of finish. A price you can sign for needs drawings and a bill of quantities." },
      { question: "What is a bill of quantities (BOQ)?", answer: "It is a list of every item of work with its amount, rate and total. When every builder prices the same BOQ, you can see exactly where their quotes differ." },
      { question: "How much should I keep aside for extras?", answer: "Keep some money outside the contract for ground conditions and changes you decide on later. Agree the amount with your engineer or builder once they have seen the site, because the risk differs from plot to plot." },
    ],
    checked: "2026-12-26",
  },
  {
    slug: "building-permit-colombo",
    name: "Building permits in Colombo",
    title: "Building Permit in Colombo: Documents and Steps",
    description: "How to get a development permit for a house or building in Colombo: the documents to prepare, the online steps, and how long the permit is valid.",
    heading: "How to get a building permit in Colombo",
    intro: [
      "In a declared urban area such as Colombo you need written approval, called a development permit, before any building work starts.",
      "The steps and documents below come from the Urban Development Authority (UDA) application portal. Rules can change and some applications go through the local authority, so confirm yours before you pay for anything.",
    ],
    sections: [
      {
        heading: "Documents to prepare",
        body: "The main items the UDA lists. Your architect or engineer usually prepares the drawings and technical forms.",
        points: [
          { title: "Drawings", text: "Four hard copies signed by the applicant, a chartered engineer and a chartered architect. Inside the Colombo Municipal Council area, two more copies are needed." },
          { title: "Proof of the land", text: "The deed or title certificate, the approved subdivision plan, the receipt for this year's rates and a map showing the location." },
          { title: "Colombo Municipal Council extras", text: "A street line and building line certificate, and drainage and water clearance." },
          { title: "Proof of who you are", text: "National identity card or passport. A company also gives its business registration certificate." },
          { title: "If you are not the owner", text: "A power of attorney that lets you act for the owner." },
          { title: "If a building already stands there", text: "Its approved plans or certificate of conformity." },
          { title: "Other clearances", text: "The list also names fire, electricity, water, waste and sewerage clearances. Ask which ones apply to your building." },
        ],
      },
      {
        heading: "Steps for an online application",
        points: [
          { title: "1. Register and fill in the form", text: "Create an account on the UDA portal, start a building application and choose the correct local authority. A wrong choice sends it to the wrong office." },
          { title: "2. Pay the processing fee", text: "Fees follow a government gazette. Write your application number on the payment, or the application can be rejected." },
          { title: "3. Upload, then send the originals", text: "Submit the scanned documents, then deliver the hard copies by registered post, courier or hand." },
          { title: "4. Answer questions quickly", text: "The UDA asks for missing information through the portal. Complete applications then go to the planning committee." },
          { title: "5. Receive the decision", text: "It arrives through the portal, and the original documents are posted to you." },
        ],
      },
      {
        heading: "After you get the permit",
        points: [
          { title: "Watch the end date", text: "A permit is valid for one year. The UDA may extend it, by up to two years, if work has started but could not be finished because of unforeseen circumstances." },
          { title: "Build what was approved", text: "If you want to change the plan during the work, ask about an amended approval first." },
          { title: "Apply for the certificate of conformity", text: "It confirms that the finished building follows the approved plan. Keep it with your deed." },
        ],
      },
    ],
    faq: [
      { question: "Can I start the foundation while I wait for the permit?", answer: "No. In a declared urban area, building work needs written approval before it starts." },
      { question: "Is the permit from the UDA or from the municipal council?", answer: "It depends on the land and the building. The UDA gave local authorities the power to approve many applications, then took part of it back in 2017. Ask the UDA office or your local authority which one handles yours." },
      { question: "Can a builder apply for me?", answer: "Someone else can apply if you give them a power of attorney. In a design and build project, the drawings and the approval stage are planned together with the construction." },
    ],
    checked: "2026-12-26",
    source: { name: "UDA Online Application Portal", url: "https://applications.uda.lk/" },
  },
  {
    slug: "choose-construction-company-colombo",
    name: "Choosing a construction company",
    title: "How to Choose a Construction Company in Colombo",
    description: "How to compare construction companies in Colombo: what to check before you call, questions to ask at a meeting, and what the contract should say.",
    heading: "How to choose a construction company in Colombo",
    intro: [
      "The lowest price is easy to find. What is harder to see is whether the company will still answer the phone in the sixth month of your project.",
      "Use this list with every company you talk to, including us.",
    ],
    sections: [
      {
        heading: "Before you ask for a price",
        points: [
          { title: "Check the company is real", text: "Ask for the registered name and company number, and visit the office. The name on the quote, the contract and the bank account should match." },
          { title: "Match the work", text: "A company that builds warehouses may not suit a small house renovation. Ask for finished work of the same kind and size as yours." },
          { title: "See a finished building", text: "Photos hide a lot. Look at corners, window edges, bathroom slopes and damp marks, and talk to the owner if you can." },
          { title: "Give everyone the same information", text: "Send the same drawings and the same list of finishes, or the prices cannot be compared." },
        ],
      },
      {
        heading: "Questions to ask at the first meeting",
        points: [
          { title: "Who will run my site?", text: "Ask for the name of the person in charge, how often they are there and how many other sites they look after." },
          { title: "What is not included?", text: "This tells you more than the total. Get the answer in writing." },
          { title: "How are changes priced?", text: "Every change should have a written price and a new finish date before the work is done." },
          { title: "What could delay us?", text: "Rain, approvals and late choices are normal. A company that says nothing can go wrong has not looked closely." },
        ],
      },
      {
        heading: "What the contract should say",
        points: [
          { title: "Scope", text: "The drawings, the bill of quantities and the brand or quality of the main materials." },
          { title: "Payments", text: "Amounts linked to finished stages. Be careful with a large payment before anything is on site." },
          { title: "Time", text: "Start and finish dates, and what happens if either side causes a delay." },
          { title: "Faults after handover", text: "How long the company comes back to repair faults, and whether you keep part of the money until then." },
        ],
      },
    ],
    faq: [
      { question: "How many quotes should I get?", answer: "Three is usually enough to see the normal range. More than that takes a lot of time to compare properly." },
      { question: "One quote is much lower than the others. Is that good?", answer: "Compare it line by line first. A low total often means missing items, smaller amounts or cheaper materials, and those come back later as extra charges." },
      { question: "Should I buy the materials myself?", answer: "It can save money if you have time to order, check and store them. If materials arrive late or are wrong, the delay is then yours, so agree clearly who is responsible for what." },
    ],
    checked: "2026-12-26",
  },
];
