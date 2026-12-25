import { featuredProjects } from "./projects";

// The invented tender that the building on the home page plays through. The floor
// cards, their state and the 3D scene all read it from here, so prices and
// rankings agree.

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

export type Floor = { code: string; where: string; title: string };

// Ground up. Order is load-bearing: it is the order of the storeys in the model.
export const floors: Floor[] = [
  { code: "G", where: "Ground floor", title: "Read the RFP" },
  { code: "1", where: "1st floor", title: "Answer the RFIs" },
  { code: "2", where: "2nd floor", title: "Tally the bids" },
  { code: "R", where: "Roof", title: "Recommend the award" },
];

export const rfp = featuredProjects.find(
  ({ name }) => name === "RFP Bid Manager",
)!;
