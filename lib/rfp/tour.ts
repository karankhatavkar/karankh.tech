import type { ScopeKey } from "@/app/data/rfp";

// What the tour's markup (components/rfp/building-tour.tsx) and its 3D scene
// (building-scene.js) have to agree on.

/** Text beside the model, rather than stacked above it. The same query as the
 *  `tour-wide` variant in `app/globals.css`; change them together. */
export const TOUR_WIDE =
  "(width >= 64rem) and (aspect-ratio >= 1), (width >= 40rem) and (aspect-ratio >= 4/3)";

/** The tour's live state. React owns it; the scene reads it every frame. */
export type TourPage = {
  open: number | null;
  clause: ScopeKey;
  question: number;
  added: ReadonlySet<ScopeKey>;
  /** Each bid's price as currently displayed, mid count-up included. */
  shown: number[];
};

export type TourHandle = {
  /** Carries the theme tokens, and `data-over` / `-dragging` / `-turned`. */
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  intro: HTMLElement;
  levels: HTMLElement[];
  leaders: HTMLElement[];
  cards: HTMLElement[];
  tags: HTMLElement[];
  page: TourPage;
  /** `open`, `clause`, `question`, `bids` and `beam`, sent after `page` changes. */
  events: EventTarget;
  /** Aborting it stops the loop and frees the GPU. */
  signal: AbortSignal;
  calm: MediaQueryList;
  openFloor: (floor: number | null) => void;
  toggleScope: (key: ScopeKey) => void;
  onLive: (live: boolean) => void;
  onBeamLanded: () => void;
};

/* Scrolling through the tour: the stage stays pinned while the page moves, first
   past the whole building, then past one stretch per floor. */
const OVERVIEW = 0.45;
export const FLOOR_COUNT = 4;
const STEPS = OVERVIEW + FLOOR_COUNT;

/** `progress` runs 0 to 1 over the pinned stretch. */
export function floorAt(progress: number): number | null {
  const step = progress * STEPS - OVERVIEW;
  return step < 0 ? null : Math.min(FLOOR_COUNT - 1, Math.floor(step));
}

/** The progress at which a floor is squarely open. */
export const progressOf = (floor: number | null) =>
  floor === null ? 0 : (OVERVIEW + floor + 0.5) / STEPS;

/* Where a floor's marker rests while any floor is open: a lift panel beside the
   model on wide screens, a row under the header where the card takes the lower
   half. Returns the marker's left edge and vertical centre. */
export const BADGE = 36;
export function panelSpot(
  index: number,
  { w, h, wide, frame }: { w: number; h: number; wide: boolean; frame: number },
) {
  return wide
    ? { x: w - frame - BADGE, y: h / 2 + (1.5 - index) * 52 }
    : { x: frame + index * 44, y: 84 };
}
