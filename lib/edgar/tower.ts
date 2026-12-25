// What the slide's markup (components/edgar/tower-slide.tsx) and its 3D scene
// (tower-scene.js) have to agree on.

/** The tower's live state. React owns it; the scene reads it every frame. */
export type TowerPage = {
  /** The question being answered. */
  open: number | null;
  /** Which of its citations the card is showing. */
  cite: number;
};

export type TowerHandle = {
  /** The box the canvas fills. Carries `data-over` and `data-dragging`. */
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  /** On wide screens the model keeps clear of these two, whichever is showing. */
  intro: HTMLElement;
  panel: HTMLElement;
  /** Names the drawer under the pointer. */
  tip: HTMLElement;
  /** One per cited page, in order. */
  tags: HTMLElement[];
  page: TowerPage;
  /** `open` and `cite`, sent after `page` changes. */
  events: EventTarget;
  /** Aborting it stops the loop and frees the GPU. */
  signal: AbortSignal;
  calm: MediaQueryList;
  /** Whether the stand-in picture is already on screen. */
  drawn: () => boolean;
  close: () => void;
  showCitation: (index: number) => void;
  onLive: (live: boolean) => void;
};

/* When each part of a search happens, in seconds after the question. The card
   writes its steps to the same clock (see `--at` in the slide). */
export const SEARCH = {
  /** The drawers open. */
  open: 0.9,
  /** Both piles become one. */
  merge: 2.5,
  /** The cited pages rise out of it, or everything goes back. */
  cite: 3.4,
  /** The answer is there to read. */
  answer: 3.9,
} as const;
