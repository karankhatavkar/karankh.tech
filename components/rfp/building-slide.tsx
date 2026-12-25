"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

import {
  bids,
  floors,
  money,
  rankBids,
  rfis,
  rfp,
  scope,
  scopeKeys,
  totalOf,
  type ScopeKey,
} from "@/app/data/rfp";
import {
  all,
  bringIntoView,
  CardActions,
  DemoButton,
  ModelCard,
  ModelIntro,
  ModelSlide,
  twinIsOpen,
} from "@/components/scene/model-slide";
import { useScene } from "@/components/scene/use-scene";
import { Button } from "@/components/ui/button";
import { panelSpot, type TourPage } from "@/lib/rfp/tour";
import { MODEL_WIDE } from "@/lib/scene/wide";
import { cn } from "@/lib/utils";

// Stands in for the model where WebGL is missing or the scene is slow to load.
// Its own chunk, because most visitors never need it.
const BuildingPoster = dynamic(
  () => import("./building-poster").then((module) => module.BuildingPoster),
  { ssr: false },
);

// The first featured project, straight after the intro: the RFP app as a
// four-storey building, one stage of a tender per floor. Point at a floor and it
// slides out, click it and its card opens, drag to turn.
export function BuildingSlide() {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState<number | null>(null);
  /** The last floor opened: its card stays put while the panel closes. */
  const [card, setCard] = useState(0);
  const [clause, setClause] = useState<ScopeKey>("permits");
  const [question, setQuestion] = useState(0);
  const [added, setAdded] = useState<ReadonlySet<ScopeKey>>(new Set());
  const [beamLanded, setBeamLanded] = useState(false);

  // What the scene reads every frame, and how it hears that something changed.
  const pageRef = useRef<TourPage>({
    open: null,
    clause: "permits",
    question: 0,
    added: new Set(),
    shown: bids.map(({ bid }) => bid),
  });
  const eventsRef = useRef<EventTarget | null>(null);
  /** Set when a floor was opened from the keyboard, so focus goes with it. */
  const moveFocusRef = useRef(false);

  /** Every floor starts from the top, however it was reached. */
  const goTo = (floor: number | null, byKeyboard = false) => {
    moveFocusRef.current = byKeyboard;
    if (floor === 1) setQuestion(0);
    if (floor === 3) setBeamLanded(false);
    if (floor !== null) setCard(floor);
    setOpen(floor);
  };

  const toggleScope = (key: ScopeKey) =>
    setAdded((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  // The scene outlives any one render, so it calls through this instead of
  // holding on to the first render's functions.
  const actionsRef = useRef({ goTo, toggleScope });
  useEffect(() => {
    actionsRef.current = { goTo, toggleScope };
  });

  const drawing = useScene(rootRef, async ({ signal, onLive }) => {
    const { buildScene } = await import("@/lib/rfp/building-scene");
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage || signal.aborted) return false;

    const events = new EventTarget();
    eventsRef.current = events;
    return buildScene({
      stage,
      canvas: canvasRef.current!,
      panel: panelRef.current!,
      intro: root.querySelector<HTMLElement>("[data-intro]")!,
      levels: all(stage, "[data-level]"),
      leaders: all(stage, "[data-leader]"),
      tags: all(stage, "[data-tag]"),
      page: pageRef.current,
      events,
      signal,
      calm: window.matchMedia("(prefers-reduced-motion: reduce)"),
      drawn: () => stage.querySelector("svg") !== null,
      openFloor: (floor) => actionsRef.current.goTo(floor),
      toggleScope: (key) => actionsRef.current.toggleScope(key),
      onLive,
      onBeamLanded: () => setBeamLanded(true),
    });
  });

  // Without 3D the floor markers follow the drawing instead.
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!drawing || !root || !stage) return;

    const pin = () => pinToDrawing(root, stage);
    const resized = new ResizeObserver(pin);
    resized.observe(stage);
    // The drawing is a chunk of its own, so it lands after this runs.
    const arrived = new MutationObserver(pin);
    arrived.observe(stage, { childList: true, subtree: true });
    pin();
    return () => {
      resized.disconnect();
      arrived.disconnect();
    };
  }, [drawing, open]);

  useEffect(() => {
    if (open === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || twinIsOpen()) return;
      actionsRef.current.goTo(null, true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Hand each change to the scene once the DOM it measures is up to date.
  const lastOpenRef = useRef<number | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const panel = panelRef.current;
    const last = lastOpenRef.current;
    pageRef.current.open = open;
    eventsRef.current?.dispatchEvent(new Event("open"));
    lastOpenRef.current = open;
    if (!root || !stage || !panel) return;

    if (open !== null && last === null) bringIntoView(stage, panel);
    if (moveFocusRef.current) {
      moveFocusRef.current = false;
      const target =
        open === null
          ? all(stage, "[data-level]")[last ?? 0]
          : all(panel, "h2")[open];
      target?.focus({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    pageRef.current.clause = clause;
    eventsRef.current?.dispatchEvent(new Event("clause"));
  }, [clause]);

  useEffect(() => {
    pageRef.current.question = question;
    eventsRef.current?.dispatchEvent(new Event("question"));
  }, [question]);

  // Prices count to their new totals. Written straight to the DOM: sixty
  // renders a second to change three numbers would be waste, and the tags over
  // the 3D stacks read the same running values.
  useEffect(() => {
    const page = pageRef.current;
    page.added = added;
    eventsRef.current?.dispatchEvent(new Event("bids"));

    const panel = panelRef.current;
    const goals = bids.map((bid) => totalOf(bid, added));
    if (!panel || goals.every((goal, i) => goal === page.shown[i])) return;

    const from = [...page.shown];
    const start = performance.now();
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const count = (now: number) => {
      const t = instant.matches ? 1 : Math.min(1, (now - start) / 700);
      const eased = 1 - (1 - Math.max(0, t)) ** 3;
      goals.forEach((goal, i) => {
        page.shown[i] = from[i] + (goal - from[i]) * eased;
        const price = panel.querySelector(`[data-price="${i}"]`);
        if (price) price.textContent = money(page.shown[i]);
      });
      if (t < 1) frame = requestAnimationFrame(count);
    };
    frame = requestAnimationFrame(count);
    return () => cancelAnimationFrame(frame);
  }, [added]);

  return (
    <ModelSlide
      id="rfp"
      open={open}
      rootRef={rootRef}
      stageRef={stageRef}
      panelRef={panelRef}
      intro={
        <ModelIntro
          id="rfp"
          number={1}
          project={rfp}
          line={["A construction tender,", "from RFP to award."]}
        >
          <div className="mt-6 flex items-center gap-4">
            <DemoButton project={rfp} />
            <span className="font-mono text-xs text-muted-foreground">
              By invitation · {rfp.sourceNote}
            </span>
          </div>
          <p className="mt-8 text-[13px] leading-snug font-medium [@media(scripting:none)]:hidden">
            Pick a floor
            <span className="hidden group-data-live/tour:inline">
              , drag to turn
              <span className="motion-reduce:hidden">, or tap the crane</span>
            </span>
            . The 2nd shows why the lowest bid isn’t the cheapest.
          </p>
        </ModelIntro>
      }
      stage={
        <>
          {drawing && (
            <div
              aria-hidden
              className="absolute inset-0 transition-opacity duration-500 group-data-live/tour:invisible group-data-live/tour:opacity-0"
            >
              <div className="absolute inset-y-[2%] right-[18%] left-[4%] group-data-open/tour:top-[16%] group-data-open/tour:right-[4%] tour-wide:top-[9%] tour-wide:right-[20%] tour-wide:bottom-[9%] tour-wide:left-[42%] tour-wide:group-data-open/tour:top-[14%] tour-wide:group-data-open/tour:right-[12%] tour-wide:group-data-open/tour:left-[42%]">
                <BuildingPoster />
              </div>
            </div>
          )}

          <canvas
            ref={canvasRef}
            role="img"
            aria-label="A model of a four-storey building with a crane beside it, cut away so the rooms are visible. Drag sideways to turn it."
            className="absolute inset-0 size-full cursor-grab touch-pan-y opacity-0 transition-opacity duration-300 group-data-dragging/stage:cursor-grabbing group-data-live/tour:opacity-100 group-data-over/stage:cursor-pointer"
          />

          {/* Floors that lift past the top fade out instead of being cut off. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-linear-to-b from-background from-50% to-transparent opacity-0 transition-opacity duration-300 group-data-open/tour:opacity-100 tour-wide:h-24"
          />

          <nav
            aria-label={`${rfp.name}, floor by floor`}
            className={cn(
              "pointer-events-none absolute inset-0 z-10 transition-opacity duration-500",
              // Nothing to point at until the model or the drawing is up.
              !drawing && "opacity-0 group-data-live/tour:opacity-100",
            )}
          >
            {floors.map((floor) => (
              <i
                key={floor.code}
                data-leader
                aria-hidden
                className="absolute top-0 left-0 hidden h-px w-px origin-left bg-foreground group-data-live/tour:block"
              />
            ))}
            {floors.map((floor, i) => (
              <button
                key={floor.code}
                type="button"
                data-level
                aria-expanded={open === i}
                aria-controls={`floor-${i}`}
                onClick={(event) =>
                  goTo(open === i ? null : i, event.detail === 0)
                }
                className="group/level pointer-events-auto absolute top-0 left-0 flex h-11 items-center gap-1 rounded-full text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span
                  aria-hidden
                  className="grid size-9 shrink-0 place-items-center rounded-full border border-foreground/20 bg-background font-mono text-[13px] transition-colors duration-200 group-hover/level:border-foreground group-aria-expanded/level:border-primary group-aria-expanded/level:bg-primary group-aria-expanded/level:text-primary-foreground group-data-hot/level:border-primary group-data-hot/level:bg-primary group-data-hot/level:text-primary-foreground"
                >
                  {floor.code}
                </span>
                <span className="sr-only">{floor.where}: </span>
                {/* Where there is no room for the names, the badge stands alone
                  and the name shows next to it while its floor moves. */}
                <span
                  className={cn(
                    "absolute right-full mr-2 rounded-full bg-background/90 px-2.5 py-1 text-[15px] font-medium tracking-tight whitespace-nowrap opacity-0 transition-opacity duration-150",
                    "tour-wide:group-hover/level:opacity-100 group-focus-visible/level:opacity-100 group-aria-expanded/level:opacity-0! group-not-data-open/tour:group-data-hot/level:opacity-100",
                    "tour-names:group-not-data-open/tour:static tour-names:group-not-data-open/tour:mr-0 tour-names:group-not-data-open/tour:px-2 tour-names:group-not-data-open/tour:opacity-100",
                  )}
                >
                  {floor.title}
                </span>
              </button>
            ))}
          </nav>

          <div aria-hidden className="pointer-events-none absolute inset-0">
            {bids.map((bid) => (
              <div
                key={bid.name}
                data-tag
                className="absolute top-0 left-0 grid justify-items-center rounded-md border bg-background px-2 py-1 text-xs whitespace-nowrap opacity-0 transition-colors duration-300 data-first:border-primary data-first:bg-primary data-first:text-primary-foreground tour-wide:px-3 tour-wide:py-1.5"
              >
                <span>{bid.name.split(" ")[0]}</span>
                <b className="hidden font-mono text-[13px] font-medium tabular-nums tour-wide:block tour-wide:[@media(height<32rem)]:hidden" />
              </div>
            ))}
          </div>
        </>
      }
    >
      <FloorCard index={0} card={card} onClose={goTo}>
        <CardLead>
          The document becomes a checklist of scope, dates and rules, ready for
          checking every bid.
        </CardLead>
        <div
          role="group"
          aria-label="Scope found in the sample RFP"
          className="grid grid-cols-3 gap-2"
        >
          {scopeKeys.map((key) => (
            <Button
              key={key}
              variant={clause === key ? "default" : "outline"}
              aria-pressed={clause === key}
              onClick={() => setClause(key)}
              className="h-10 px-2 text-[13px] font-normal"
            >
              {scope[key].name}
            </Button>
          ))}
        </div>
        <div
          aria-live="polite"
          className="mt-3 rounded-lg border bg-muted/50 p-4"
        >
          <p className="font-mono text-[11px] text-muted-foreground">
            Sample RFP, section {scope[clause].section}
          </p>
          <p className="mt-1.5 text-[15px] leading-snug">
            {scope[clause].text}
          </p>
        </div>
        <CardActions>
          <NextFloor onClick={(byKeyboard) => goTo(1, byKeyboard)} />
        </CardActions>
      </FloorCard>

      <FloorCard index={1} card={card} onClose={goTo}>
        <CardLead>
          One contractor asks, and every bidder gets the same answer. That way
          they all price the same job.
        </CardLead>
        <div aria-live="polite" className="rounded-lg border bg-muted/50 p-4">
          <p className="font-mono text-[11px] text-muted-foreground">
            {bids[rfis[question].who].name} asks
          </p>
          <p className="mt-1.5 text-[15px] leading-snug">{rfis[question].q}</p>
          {/* Keyed, so the reply arrives again with every question: after
                the one asking, in step with the model. */}
          <div
            key={`${question}-${open === 1}`}
            className="mt-4 border-t pt-4 motion-safe:[animation:tour-reply_400ms_1.5s_backwards]"
          >
            <p className="font-mono text-[11px] text-muted-foreground">
              Your answer, sent to all three
            </p>
            <p className="mt-1.5 text-[15px] leading-snug">
              {rfis[question].a}
            </p>
          </div>
        </div>
        <CardActions>
          <Button
            variant="outline"
            className="h-10 flex-1"
            onClick={() => setQuestion((question + 1) % rfis.length)}
          >
            Next question
          </Button>
          <NextFloor onClick={(byKeyboard) => goTo(2, byKeyboard)} />
        </CardActions>
      </FloorCard>

      <FloorCard index={2} card={card} onClose={goTo}>
        <BidTable added={added} showing={card === 2} />
        <div
          role="group"
          aria-label="Add scope that bids left out"
          className="mt-3 grid grid-cols-3 gap-2"
        >
          {scopeKeys.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={added.has(key)}
              onClick={() => toggleScope(key)}
              className="rounded-lg border px-2.5 py-2 text-left text-[13px] leading-tight transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-foreground"
            >
              {scope[key].name}
              <span className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] leading-none text-muted-foreground tabular-nums">
                <Swatch priced={added.has(key)} />
                {money(scope[key].cost)}
              </span>
            </button>
          ))}
        </div>
        <p
          aria-live="polite"
          className="mt-3 min-h-[2.6em] text-[15px] leading-snug font-medium text-balance"
        >
          {verdict(added)}
        </p>
        <CardActions>
          <Button
            className="h-10 flex-1"
            onClick={() =>
              setAdded(
                new Set(added.size === scopeKeys.length ? [] : scopeKeys),
              )
            }
          >
            {added.size === scopeKeys.length
              ? "Take it out again"
              : "Add missing scope"}
          </Button>
          <NextFloor
            variant="outline"
            onClick={(byKeyboard) => goTo(3, byKeyboard)}
          />
        </CardActions>
        <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted-foreground [@media(height<44rem)]:hidden">
          Sample bids. Stacks start at $1M, a block is $50,000.
        </p>
      </FloorCard>

      <FloorCard index={3} card={card} onClose={goTo}>
        <CardLead>
          You get a named vendor and the reasons for it. The award stays your
          decision.
        </CardLead>
        <dl className="divide-y border-y text-[15px]">
          {[
            ["Vendor", "Harbor & Sons"],
            ["Bid", "$1,239,500"],
            ["Scope left out", "None"],
            ["Saved against Keystone", "$62,500"],
          ].map(([term, value]) => (
            <div
              key={term}
              className="flex items-baseline justify-between gap-4 py-2.5"
            >
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="text-right font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <CardActions>
          <Button
            variant="outline"
            className="hidden h-10 flex-1 group-data-live/tour:inline-flex motion-reduce:hidden!"
            onClick={() => eventsRef.current?.dispatchEvent(new Event("beam"))}
          >
            {beamLanded ? "Place it again" : "Place the beam"}
          </Button>
          <DemoButton project={rfp} className="h-10 flex-1" />
        </CardActions>
        <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted-foreground [@media(height<44rem)]:hidden">
          Keystone’s missing scope brings its low bid to $1,302,000.
        </p>
      </FloorCard>
    </ModelSlide>
  );
}

/** Without 3D the markers sit beside the floors of the drawing instead. */
function pinToDrawing(root: HTMLElement, stage: HTMLElement) {
  if (root.hasAttribute("data-live")) return;

  const box = stage.getBoundingClientRect();
  const levels = all(stage, "[data-level]");
  const intro = root.querySelector("[data-intro]")!.getBoundingClientRect();
  const wide = window.matchMedia(MODEL_WIDE).matches;
  const frame = intro.left - box.left;
  const widest = Math.max(...levels.map((level) => level.offsetWidth));

  levels.forEach((level, i) => {
    let x = box.width - frame - widest;
    let y = 0;
    if (root.dataset.open === undefined) {
      const slab = stage
        .querySelector(`svg .p${i} .slab`)
        ?.getBoundingClientRect();
      if (slab) y = slab.top - box.top + slab.height / 2;
    } else {
      ({ x, y } = panelSpot(i, { w: box.width, h: box.height, wide, frame }));
    }
    level.style.transform = `translate(${x}px, ${y - level.offsetHeight / 2}px)`;
  });
}

function verdict(added: ReadonlySet<ScopeKey>) {
  const [best, next] = rankBids(added);
  const lead = money(totalOf(next, added) - totalOf(best, added));

  if (added.size === scopeKeys.length) {
    return `With everything in, ${best.name} costs least by ${lead}.`;
  }
  if (added.size > 0) return `${best.name} is lowest so far, by ${lead}.`;

  const missing = best.out.reduce((sum, key) => sum + scope[key].cost, 0);
  return `${best.name} looks cheapest, but it left out ${money(missing)} of work.`;
}

/** Outlined while the scope is missing, hatched like its block once priced. */
function Swatch({ priced }: { priced: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2.5 shrink-0 rounded-[2px] border border-foreground",
        priced && "hatch",
      )}
    />
  );
}

// Rows slide to their new rank instead of swapping, so it is visible which bid
// overtook which.
function BidTable({
  added,
  showing,
}: {
  added: ReadonlySet<ScopeKey>;
  showing: boolean;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const topsRef = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    if (!showing) return; // rows of a hidden card all measure as zero
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const row of all<HTMLLIElement>(listRef.current!, "li")) {
      const name = row.dataset.bid!;
      const before = topsRef.current.get(name);
      const shift = before === undefined ? 0 : before - row.offsetTop;
      if (shift && !calm) {
        row.animate(
          [{ transform: `translateY(${shift}px)` }, { transform: "none" }],
          { duration: 520, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
        );
      }
      topsRef.current.set(name, row.offsetTop);
    }
  }, [added, showing]);

  return (
    <ol ref={listRef} className="grid gap-1">
      {rankBids(added).map((bid, place) => {
        const missing = bid.out.filter((key) => !added.has(key)).length;

        return (
          <li
            key={bid.name}
            data-bid={bid.name}
            className={cn(
              "grid min-h-12 grid-cols-[1.5rem_1fr_auto] items-center gap-2.5 rounded-lg px-3 py-1.5 transition-colors duration-300 [@media(height<44rem)]:min-h-10 [@media(height<44rem)]:py-1",
              place === 0
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-foreground",
            )}
          >
            <span className="font-mono text-[13px] tabular-nums opacity-70">
              {place + 1}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[15px] leading-tight font-medium">
                {bid.name}
              </span>
              <span className="mt-0.5 block text-xs leading-tight opacity-70">
                {bid.out.length === 0
                  ? "Nothing left out"
                  : missing > 0
                    ? `${missing} left out`
                    : "Now complete"}
              </span>
            </span>
            {/* Counted up by the tour from here on; see the `added` effect. */}
            <span
              data-price={bids.indexOf(bid)}
              className="font-mono text-sm tabular-nums"
            >
              {money(bid.bid)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function FloorCard({
  index,
  card,
  onClose,
  children,
}: {
  index: number;
  card: number;
  onClose: (floor: null, byKeyboard: boolean) => void;
  children: React.ReactNode;
}) {
  const { where, title } = floors[index];

  return (
    <ModelCard
      id={`floor-${index}`}
      eyebrow={where}
      title={title}
      closeLabel="Close this floor"
      hidden={card !== index}
      onClose={(byKeyboard) => onClose(null, byKeyboard)}
    >
      {children}
    </ModelCard>
  );
}

/** First to go on a short phone, where the model needs the room more. */
function CardLead({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-4 text-sm leading-relaxed text-pretty text-muted-foreground [@media(height<44rem)]:hidden">
      {children}
    </p>
  );
}

function NextFloor({
  onClick,
  variant,
}: {
  onClick: (byKeyboard: boolean) => void;
  variant?: "outline";
}) {
  return (
    <Button
      variant={variant}
      className="h-10 flex-1"
      onClick={(event) => onClick(event.detail === 0)}
    >
      Next floor
    </Button>
  );
}
