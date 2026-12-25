export type Project = {
  name: string;
  description: string;
  tech: string[];
  href: string;
};

export type FeaturedProject = {
  name: string;
  /** What kind of thing it is. The slide puts "Featured 1/2" in front. */
  eyebrow: string;
  summary: string;
  tech: string[];
  liveHref: string;
  /** Omitted when the repo stays private. */
  sourceHref?: string;
  /** Stands in for the source button when there is nothing to link to. */
  sourceNote?: string;
};

// The two builds the page leads with, in the order it shows them. Each has a
// slide of its own with a 3D model to play with (`components/rfp`,
// `components/edgar`); both are live, so a reader can go press the thing rather
// than take the copy's word for it.
export const featuredProjects: FeaturedProject[] = [
  {
    name: "RFP Bid Manager",
    eyebrow: "Agentic SaaS",
    summary:
      "An agent for owner's reps running construction bids. It reads the RFP, pulls scattered contractor questions into one table, and recommends a vendor.",
    tech: ["Next.js", "FastAPI", "LangGraph", "Gemini", "pdfplumber", "ReportLab"],
    liveHref: "https://rfp-bid-manager-karankh.vercel.app/",
    sourceNote: "Private repo",
  },
  {
    name: "EdgarBrief",
    eyebrow: "RAG system",
    summary:
      "Ask about SEC filings in plain language. Every answer cites the passage it came from, and it tells you when the filings can't answer the question.",
    tech: ["Python", "FastAPI", "LangGraph", "PydanticAI", "pgvector", "RAGAS", "Gemini"],
    liveHref: "https://edgarbrief.karankh.tech/",
    sourceHref: "https://github.com/karankhatavkar/edgarbrief",
  },
];

// The supporting repos, rendered as DEPTH's index. Order is load-bearing and
// runs most-to-least adjacent to the RAG/agent work — agent build, then
// transformers/NLP, then attention and interpretability, then the generative
// and time-series work. The slide numbers these 01–06, so reordering here
// silently re-ranks them on the page.
export const projects: Project[] = [
  {
    name: "Founder's Court",
    description:
      "A Claude Agent Skill that runs a startup idea through five stages and stops at the first one it fails. Each stage scores out of 10, nothing under 7 passes, and about a quarter of ideas clear it. One verdict, a full case report, no coaching.",
    tech: ["Claude", "Agent Skills"],
    href: "https://github.com/karankhatavkar/founders-court",
  },
  {
    name: "BioBERT Medical NER",
    description:
      "Fine-tunes BioBERT for token-level clinical NER on the MACCROBAT2018 case reports: about 40 entity types across 78 BIO tags, scored on entity-level F1. Runs on Apple Silicon (MPS) out of the box.",
    tech: ["PyTorch", "Hugging Face"],
    href: "https://github.com/karankhatavkar/biobert-medical-ner",
  },
  {
    name: "Alzheimer's Detection from EEG",
    description:
      "Detects Alzheimer's, FTD, and MCI from EEG two ways: time-frequency spectrograms classified by attention CNNs (CBAM, SE, self-attention), and PSD features run through Random Forest and XGBoost. Saliency maps and SHAP explain both. A methods comparison, not a benchmark.",
    tech: ["CNN", "Attention", "XGBoost", "SHAP"],
    href: "https://github.com/karankhatavkar/alzheimer-eeg-classification",
  },
  {
    name: "VAE Image Restoration",
    description:
      "Convolutional VAEs on three datasets. MNIST for generative modeling with a walkable 2D latent space; COCO and CelebA for polygon-mask inpainting, scored with PSNR and SSIM.",
    tech: ["TensorFlow", "VAE", "CNN"],
    href: "https://github.com/karankhatavkar/variational-autoencoders-image-restoration",
  },
  {
    name: "Predictive Maintenance",
    description:
      "Remaining-useful-life on NASA IMS bearings and PHM 2010 tool wear, always tested on a machine the model never saw in training. Traditional ML (Random Forest, XGBoost) and deep nets (CNN-LSTM, TCN, wavelet-CNN) compared under that leave-one-out constraint.",
    tech: ["PyTorch", "XGBoost", "CNN-LSTM", "TCN"],
    href: "https://github.com/karankhatavkar/predictive-maintenance-bearing-tool-wear",
  },
  {
    name: "Acoustic RUL",
    description:
      "Predicts the remaining life of an AK-47 recoil spring from gunshot audio: as the spring fatigues, the gap between muzzle blast and bolt closure stretches. A digital-twin simulator turns a handful of seed recordings into thousands of run-to-failure trajectories, then XGBoost, a 2D CNN on scalograms, and a 1D CNN on raw audio each predict RUL.",
    tech: ["Digital Twin", "XGBoost", "CNN"],
    href: "https://github.com/karankhatavkar/ak47-acoustic-rul",
  },
];
