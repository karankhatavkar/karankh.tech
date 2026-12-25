import { featuredProjects } from "./projects";

// What the filing tower on the home page plays through. The corpus is the real
// one: the 10-Ks of five companies for five fiscal years, 25 filings. The
// questions are cut down from the project's own brief, and the figures are the
// ones the companies reported, but the answers are written here, not generated.
// The live demo is the thing that searches.

export type Company = { ticker: string; name: string };

/** In order around the tower. Apple and NVIDIA share a corner because one
 *  question needs both of them in view. */
export const companies: Company[] = [
  { ticker: "AAPL", name: "Apple" },
  { ticker: "NVDA", name: "NVIDIA" },
  { ticker: "MSFT", name: "Microsoft" },
  { ticker: "GOOGL", name: "Alphabet" },
  { ticker: "AMZN", name: "Amazon" },
];

/** Bottom drawer to top. */
export const years = [2021, 2022, 2023, 2024, 2025];

/** One drawer of the tower: an index into `companies` and one into `years`. */
export type Filing = { company: number; year: number };

export type Citation = Filing & {
  /** Where in the 10-K the passage sits. */
  item: string;
  passage: string;
};

export type Question = {
  ask: string;
  /** Each part may end on the citation that backs it, by index. */
  answer: { text: string; cite?: number }[];
  /** Empty when the filings cannot answer. */
  citations: Citation[];
  /** The drawers that get searched, cited ones included. */
  searched: Filing[];
};

const everyYear = (company: number): Filing[] =>
  years.map((_, year) => ({ company, year }));

export const questions: Question[] = [
  {
    ask: "How did Apple’s revenue mix change?",
    answer: [
      {
        text: "In fiscal 2021, iPhone was 52% of net sales and Services 19%.",
        cite: 0,
      },
      { text: "By fiscal 2025, iPhone was 50% and Services 26%.", cite: 1 },
    ],
    citations: [
      {
        company: 0,
        year: 0,
        item: "Item 7",
        passage:
          "Net sales of $365.8B: iPhone $192.0B, Services $68.4B, the rest Mac, iPad and wearables.",
      },
      {
        company: 0,
        year: 4,
        item: "Item 7",
        passage:
          "Net sales of $416.2B: iPhone $209.6B, Services $109.2B, the rest Mac, iPad and wearables.",
      },
    ],
    searched: everyYear(0),
  },
  {
    ask: "When did AWS carry the rest of Amazon?",
    answer: [
      {
        text: "Most of all in 2022: AWS earned $22.8B while both other segments lost money.",
        cite: 0,
      },
      { text: "In 2023 only International still did.", cite: 1 },
    ],
    citations: [
      {
        company: 4,
        year: 1,
        item: "Item 7",
        passage:
          "Operating income 2022: AWS $22.8B, North America a loss of $2.8B, International a loss of $7.7B.",
      },
      {
        company: 4,
        year: 2,
        item: "Item 7",
        passage:
          "Operating income 2023: AWS $24.6B, North America $14.9B, International a loss of $2.7B.",
      },
    ],
    searched: everyYear(4),
  },
  {
    ask: "Do Apple and NVIDIA run their own factories?",
    answer: [
      {
        text: "Mostly not. Outside partners do substantially all of Apple’s manufacturing.",
        cite: 0,
      },
      {
        text: "NVIDIA has its chips made by foundries such as TSMC.",
        cite: 1,
      },
    ],
    citations: [
      {
        company: 0,
        year: 4,
        item: "Item 1A",
        passage:
          "Names the partners’ main locations: China mainland, India, Japan, South Korea, Taiwan and Vietnam.",
      },
      {
        company: 1,
        year: 4,
        item: "Item 1A",
        passage:
          "Lists its dependence on third parties to manufacture, assemble and test its products as a risk.",
      },
    ],
    searched: [
      { company: 0, year: 2 },
      { company: 0, year: 3 },
      { company: 0, year: 4 },
      { company: 1, year: 2 },
      { company: 1, year: 3 },
      { company: 1, year: 4 },
    ],
  },
  {
    ask: "Did generative AI raise anyone’s margins?",
    answer: [
      {
        // Its answer when this question was put to the real system (June 2026,
        // docs/pilot-readiness.md in the EdgarBrief repo).
        text: "The filings do not contain evidence that generative AI has definitively improved margins.",
      },
    ],
    citations: [],
    searched: companies.flatMap((_, company) => [
      { company, year: 3 },
      { company, year: 4 },
    ]),
  },
];

/** How the app itself labels a source. */
export const filingLabel = ({ company, year }: Filing) =>
  `${companies[company].ticker} · 10-K · FY${years[year]}`;

export const edgar = featuredProjects.find(
  ({ name }) => name === "EdgarBrief",
)!;
