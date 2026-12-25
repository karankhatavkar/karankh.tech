import type { ScopeKey } from "@/app/data/rfp";

// What the slide's markup (components/rfp/building-slide.tsx) and its 3D scene
// (building-scene.js) have to agree on.

/** Text beside the model, rather than stacked above it. The same query as the
 *  `tour-wide` variant in `app/globals.css`; change them together. */
export const TOUR_WIDE =
  "(width >= 64rem) and (aspect-ratio >= 1), (width >= 40rem) and (aspect-ratio >= 4/3)";

/** The building's live state. React owns it; the scene reads it every frame. */
export type TourPage = {
  open: number | null;
  clause: ScopeKey;
  question: number;
  added: ReadonlySet<ScopeKey>;
  /** Each bid's price as currently displayed, mid count-up included. */
  shown: number[];
};

export type TourHandle = {
  /** The box the canvas fills. Carries `data-over` and `data-dragging`. */
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  /** On wide screens the model keeps clear of these two, whichever is showing. */
  intro: HTMLElement;
  panel: HTMLElement;
  levels: HTMLElement[];
  leaders: HTMLElement[];
  tags: HTMLElement[];
  page: TourPage;
  /** `open`, `clause`, `question`, `bids` and `beam`, sent after `page` changes. */
  events: EventTarget;
  /** Aborting it stops the loop and frees the GPU. */
  signal: AbortSignal;
  calm: MediaQueryList;
  /** Whether the stand-in drawing is already on screen. */
  drawn: () => boolean;
  openFloor: (floor: number | null) => void;
  toggleScope: (key: ScopeKey) => void;
  onLive: (live: boolean) => void;
  onBeamLanded: () => void;
};

/* Where a floor's marker rests while any floor is open: a lift panel beside the
   model on wide screens, a row along the stage's upper edge where the card sits
   underneath. Returns the marker's left edge and vertical centre. */
export const BADGE = 36;
export function panelSpot(
  index: number,
  { w, h, wide, frame }: { w: number; h: number; wide: boolean; frame: number },
) {
  return wide
    ? { x: w - frame - BADGE, y: h / 2 + (1.5 - index) * 52 }
    : { x: frame + index * 44, y: 26 };
}
