import { featuredProjects } from "./projects";

// Content for /projects/rfp-bid-manager: the invented tender the building tour
// plays through, and the write-up underneath it. The tour's markup, its state
// and the 3D scene all read the tender from here, so prices and rankings agree.

export type ScopeKey = "permits" | "after" | "freight";

export const scope: Record<
  ScopeKey,
  { name: string; cost: number; section: string; text: string }
> = {
  permits: {
    name: "Permits",
    cost: 38000,
    section: "01 41 26",
    text: "The contractor obtains and pays for all permits.",
  },
  after: {
    name: "After-hours",
    cost: 64000,
    section: "01 14 00",
    text: "Noisy work happens between 6 pm and 6 am.",
  },
  freight: {
    name: "Freight",
    cost: 52000,
    section: "01 65 00",
    text: "The price includes freight to the site.",
  },
};

export const scopeKeys = Object.keys(scope) as ScopeKey[];

export type Bid = { name: string; bid: number; out: ScopeKey[] };

export const bids: Bid[] = [
  {
    name: "Keystone Build",
    bid: 1148000,
    out: ["permits", "after", "freight"],
  },
  { name: "Northline Interiors", bid: 1196000, out: ["permits", "freight"] },
  { name: "Harbor & Sons", bid: 1239500, out: [] },
];

/** `short` is the answer as it fits in a speech bubble inside the model. */
export const rfis = [
  {
    who: 0,
    q: "Who pays for permits?",
    a: "The contractor does. Include them in the price.",
    short: "The contractor",
  },
  {
    who: 1,
    q: "Is night work included?",
    a: "Yes. Price it at after-hours rates.",
    short: "Yes, price it",
  },
  {
    who: 2,
    q: "Who pays for freight?",
    a: "The contractor does, up to the loading dock.",
    short: "The contractor",
  },
];

export const money = (amount: number) =>
  `$${Math.round(amount).toLocaleString("en-US")}`;

/** What a bid costs once the scope in `added` is priced into it. */
export const totalOf = (bid: Bid, added: ReadonlySet<ScopeKey>) =>
  bid.bid +
  bid.out.reduce((sum, key) => sum + (added.has(key) ? scope[key].cost : 0), 0);

export const rankBids = (added: ReadonlySet<ScopeKey>) =>
  [...bids].sort((a, b) => totalOf(a, added) - totalOf(b, added));

export type Floor = {
  code: string;
  where: string;
  title: string;
  /** The write-up's version of the same floor: what the app does there. */
  detail: string;
  /** What it runs on, in the site's mono caption voice. */
  runsOn: string[];
};

// Ground up. Order is load-bearing: it is the order of the storeys in the
// model, the scroll steps of the tour, and the rows of the write-up.
export const floors: Floor[] = [
  {
    code: "G",
    where: "Ground floor",
    title: "Read the RFP",
    detail:
      "PDF, Excel and Word go in, and tables stay tables. The model drafts the project description and pulls out the requirements every bid gets checked against.",
    runsOn: ["pdfplumber", "Gemini"],
  },
  {
    code: "1",
    where: "1st floor",
    title: "Answer the RFIs",
    detail:
      "Questions from every contractor land in one table, sorted by discipline and by who has to answer. Related ones get grouped. A draft answer only appears when the RFP actually contains it.",
    runsOn: ["Gemini", "rule-based fallback"],
  },
  {
    code: "2",
    where: "2nd floor",
    title: "Tally the bids",
    detail:
      "No two contractors price a job the same way. Each proposal is mapped onto one shared set of sections, with inclusions and exclusions listed, and you check the result before it is imported.",
    runsOn: ["structured output", "human review"],
  },
  {
    code: "R",
    where: "Roof",
    title: "Recommend the award",
    detail:
      "Rules score each vendor on price, timeline, question quality and completeness. Next to that sits a written memo with risk flags and a named vendor. Both export to Excel and PDF.",
    runsOn: ["rule-based scoring", "XlsxWriter", "ReportLab"],
  },
];

const project = featuredProjects.find(({ name }) => name === "RFP Bid Manager")!;

export const rfpPage = {
  path: project.page!.href,
  /** Last change to this page's content, for the sitemap. Same rule as
   *  `site.homeUpdated`: bumped by hand, never a build date. */
  updated: "2026-12-25",
  name: project.name,
  eyebrow: project.eyebrow,
  liveHref: project.liveHref,
  description:
    "A construction tender from RFP to award, shown as a 3D building you walk through floor by floor. How RFP Bid Manager reads RFPs, answers RFIs and compares bids.",
  // Second display deck, same treatment as the home hero: key terms in full
  // ink, connective words muted.
  deck: [
    { text: "A construction tender, ", muted: true },
    { text: "from RFP to award.", muted: false },
  ],
  support:
    "Built for owner’s representatives. Every floor of the building is one stage of the job.",
  problem: {
    label: "The problem",
    statement: "The lowest number isn’t always the lowest bid.",
    body: "An owner’s rep sends one RFP to several contractors and gets back a pile of questions, plus prices that don’t cover the same work. In the sample tender above, the cheapest bid left out $154,000 of scope. Price that in and it becomes the most expensive of the three. The app makes that visible before anyone signs.",
  },
  build: { label: "Floor by floor" },
  decisions: {
    label: "How it holds up",
    items: [
      {
        title: "A person signs off",
        detail:
          "Parsed proposals go through a review step before they count as bids. The memo names a vendor. The award stays a human decision.",
      },
      {
        title: "Answers have a shape",
        detail:
          "Every model call returns JSON against a fixed schema, so its output drops into the same tables a person would fill in by hand.",
      },
      {
        title: "It works without the model",
        detail:
          "Question parsing, duplicate checks and vendor scoring all have rule-based versions that keep running when the model can’t.",
      },
    ],
  },
  stack: [
    "Next.js",
    "Python",
    "FastAPI",
    "Gemini",
    "pdfplumber",
    "XlsxWriter",
    "ReportLab",
    "three.js",
  ],
  closing: {
    heading: "See the real thing.",
    body: "The app is live. Sign-in is by invitation, so email me for access.",
  },
};
