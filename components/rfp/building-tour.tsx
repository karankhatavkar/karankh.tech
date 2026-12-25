"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  ViewTransition,
} from "react";
import Link from "next/link";
import { X } from "lucide-react";

import {
  bids,
  floors,
  money,
  rankBids,
  rfis,
  rfpPage,
  scope,
  scopeKeys,
  totalOf,
  type ScopeKey,
} from "@/app/data/rfp";
import { profile } from "@/app/data/profile";
import { Button } from "@/components/ui/button";
import {
  floorAt,
  panelSpot,
  progressOf,
  TOUR_WIDE,
  type TourPage,
} from "@/lib/rfp/tour";
import { cn } from "@/lib/utils";

/** How long the scroll has to rest on a floor before it opens. A fast flick
 *  through the page passes the floors by instead of opening each one. */
const SETTLE_MS = 90;

const all = <T extends HTMLElement>(root: HTMLElement, selector: string) => [
  ...root.querySelectorAll<T>(selector),
];

// The building as a guided tour. The stage is pinned for a few screens while
// the page scrolls underneath it, and where the scroll stands decides which
// floor is open. That is ordinary scrolling with a sticky element, so the
// scrollbar, trackpad momentum, Page Down and reloads all behave normally.
// Tapping a floor or its marker moves the scroll to that floor instead of
// opening it directly, which keeps the scroll the only source of truth. The
// jump is invisible, because the stage is pinned.
//
// The markup alone is complete and readable. The 3D scene is a separate chunk
// that loads afterwards; until it runs, and wherever WebGL is missing, the
// `drawing` stands in and answers to the same floors.
export function BuildingTour({ drawing }: { drawing: React.ReactNode }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [open, setOpen] = useState<number | null>(null);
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
  /** The floor the scroll is heading for, which `open` follows. */
  const headingRef = useRef<number | null>(null);
  /** Set when a floor was opened from the keyboard, so focus goes with it. */
  const moveFocusRef = useRef(false);

  /** Every floor starts from the top, however it was reached. */
  const show = (floor: number | null) => {
    if (floor === 1) setQuestion(0);
    if (floor === 3) setBeamLanded(false);
    setOpen(floor);
  };

  const goTo = (floor: number | null, byKeyboard = false) => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;

    moveFocusRef.current = byKeyboard;
    headingRef.current = floor;
    show(floor);
    window.scrollTo({
      top:
        track.getBoundingClientRect().top +
        window.scrollY +
        progressOf(floor) * (track.offsetHeight - stage.offsetHeight),
      // Overrides the page's smooth scrolling, which would play every floor
      // on the way.
      behavior: "instant",
    });
  };

  const toggleScope = (key: ScopeKey) =>
    setAdded((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  // The scene outlives any one render, so it calls through this instead of
  // holding on to the first render's functions.
  const actionsRef = useRef({ goTo, show, toggleScope });
  useEffect(() => {
    actionsRef.current = { goTo, show, toggleScope };
  });

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const stop = new AbortController();
    const events = new EventTarget();
    eventsRef.current = events;

    import("@/lib/rfp/building-scene")
      .then(({ buildScene }) =>
        buildScene({
          stage,
          canvas,
          intro: stage.querySelector<HTMLElement>("[data-intro]")!,
          levels: all(stage, "[data-level]"),
          leaders: all(stage, "[data-leader]"),
          cards: all(stage, "[data-card]"),
          tags: all(stage, "[data-tag]"),
          page: pageRef.current,
          events,
          signal: stop.signal,
          calm: window.matchMedia("(prefers-reduced-motion: reduce)"),
          openFloor: (floor) => actionsRef.current.goTo(floor),
          toggleScope: (key) => actionsRef.current.toggleScope(key),
          onLive: (live) => {
            stage.toggleAttribute("data-live", live);
            if (!live) pinToDrawing(stage);
          },
          onBeamLanded: () => setBeamLanded(true),
        }),
      )
      .catch((error) =>
        console.warn("3D scene unavailable, keeping the drawing:", error),
      );

    return () => {
      stop.abort();
      stage.removeAttribute("data-live");
    };
  }, []);

  // The scroll position decides which floor is open.
  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!track || !stage) return;

    let settle = 0;
    const standing = () =>
      floorAt(
        -track.getBoundingClientRect().top /
          (track.offsetHeight - stage.offsetHeight),
      );

    const onScroll = () => {
      const floor = standing();
      if (floor === headingRef.current) return;
      headingRef.current = floor;
      window.clearTimeout(settle);
      settle = window.setTimeout(() => actionsRef.current.show(floor), SETTLE_MS);
    };

    // Turning a phone changes how long the tour is but not the scroll offset,
    // which would land on another floor. Stay on the one being read.
    const onResize = () => {
      const { top, bottom } = track.getBoundingClientRect();
      const pinned = top <= 0 && bottom >= stage.offsetHeight;
      if (pinned && standing() !== headingRef.current) {
        actionsRef.current.goTo(headingRef.current);
      }
      pinToDrawing(stage);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    if (open === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") actionsRef.current.goTo(null, true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Hand each change to the scene once the DOM it measures is up to date.
  const lastOpenRef = useRef<number | null>(null);
  useEffect(() => {
    const stage = stageRef.current;
    pageRef.current.open = open;
    eventsRef.current?.dispatchEvent(new Event("open"));
    if (!stage) return;

    pinToDrawing(stage);
    if (moveFocusRef.current) {
      moveFocusRef.current = false;
      const target =
        open === null
          ? all(stage, "[data-level]")[lastOpenRef.current ?? 0]
          : all(stage, "[data-card] h2")[open];
      target?.focus({ preventScroll: true });
    }
    lastOpenRef.current = open;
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

    const stage = stageRef.current;
    const goals = bids.map((bid) => totalOf(bid, added));
    if (!stage || goals.every((goal, i) => goal === page.shown[i])) return;

    const from = [...page.shown];
    const start = performance.now();
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const count = (now: number) => {
      const t = instant.matches ? 1 : Math.min(1, (now - start) / 700);
      const eased = 1 - (1 - Math.max(0, t)) ** 3;
      goals.forEach((goal, i) => {
        page.shown[i] = from[i] + (goal - from[i]) * eased;
        const price = stage.querySelector(`[data-price="${i}"]`);
        if (price) price.textContent = money(page.shown[i]);
      });
      if (t < 1) frame = requestAnimationFrame(count);
    };
    frame = requestAnimationFrame(count);
    return () => cancelAnimationFrame(frame);
  }, [added]);

  return (
    <div
      ref={trackRef}
      // One screen for the stage itself, plus the scroll that drives it. Only
      // where scripts run: without them there is nothing to scroll through.
      className="relative [@media(scripting:enabled)]:h-[420svh]"
    >
      <div
        ref={stageRef}
        data-stage
        data-open={open ?? undefined}
        className="group/stage sticky top-0 h-svh overflow-clip bg-background"
      >
        <div
          aria-hidden
          className="absolute inset-0 origin-center transition-opacity duration-500 [animation:tour-arrive_500ms_1.8s_backwards] group-data-live/stage:invisible group-data-live/stage:opacity-0"
        >
          <div className="absolute inset-x-[4%] top-[34%] bottom-[2%] tour-wide:top-[7%] tour-wide:bottom-[3%] tour-wide:left-[38%] tour-wide:right-[14%] group-data-open/stage:top-[12%] group-data-open/stage:bottom-[46%] tour-wide:group-data-open/stage:top-[14%] tour-wide:group-data-open/stage:bottom-[6%]">
            {drawing}
          </div>
        </div>

        <canvas
          ref={canvasRef}
          role="img"
          aria-label="A model of a four-storey building with a crane beside it, cut away so the rooms are visible. Drag sideways to turn it."
          className="absolute inset-0 size-full cursor-grab touch-pan-y opacity-0 transition-opacity duration-300 group-data-dragging/stage:cursor-grabbing group-data-live/stage:opacity-100 group-data-over/stage:cursor-pointer"
        />

        {/* Floors that lift past the top must not run into the header. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-background from-50% to-transparent opacity-0 transition-opacity duration-300 group-data-open/stage:opacity-100 tour-wide:h-24"
        />

        <header className="frame-x absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 py-6 font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase sm:tracking-[0.28em]">
          <Link
            href="/"
            transitionTypes={["nav-back"]}
            className="transition-colors hover:text-foreground"
          >
            <span aria-hidden>←</span> {profile.name}
          </Link>
          <a
            href={rfpPage.liveHref}
            target="_blank"
            rel="noopener noreferrer"
            data-track="project_click"
            data-track-label={`${rfpPage.name} · demo`}
            className="transition-colors hover:text-foreground"
          >
            Open demo <span aria-hidden>↗</span>
          </a>
        </header>

        <div
          data-intro
          className="pointer-events-none absolute inset-x-(--frame) top-20 transition-[opacity,translate,visibility] duration-300 group-data-open/stage:invisible group-data-open/stage:-translate-y-3 group-data-open/stage:opacity-0 tour-wide:top-1/2 tour-wide:right-auto tour-wide:w-[min(30rem,34vw)] tour-wide:-translate-y-1/2 tour-wide:group-data-open/stage:-translate-y-[calc(50%+0.75rem)]"
        >
          <p className="font-mono text-[11px] tracking-[0.28em] text-muted-foreground uppercase [@media(height<32rem)]:hidden">
            {rfpPage.eyebrow}
          </p>
          <h1 className="mt-3 font-[520] tracking-[-0.04em] tour-wide:mt-5">
            {/* The other end of the featured card's title on the home page:
                same name, so the browser moves the one into the other. */}
            <ViewTransition name="rfp-mark">
              <span className="block w-fit text-[clamp(32px,9.6vw,48px)] leading-[1.02] tour-wide:text-[clamp(34px,4.7vw,72px)]">
                {rfpPage.name}
              </span>
            </ViewTransition>
            <span className="mt-[0.45em] block text-[clamp(20px,5.6vw,28px)] leading-[1.15] text-balance tour-wide:text-[clamp(20px,2.2vw,34px)]">
              {rfpPage.deck.map((segment) => (
                <span
                  key={segment.text}
                  className={segment.muted ? "text-muted-foreground" : undefined}
                >
                  {segment.text}
                </span>
              ))}
            </span>
          </h1>
          <p className="mt-5 hidden max-w-[40ch] text-[clamp(14px,1.2vw,17px)] leading-relaxed text-pretty text-muted-foreground sm:block [@media(height<32rem)]:hidden">
            {rfpPage.support}
          </p>
          <div className="mt-7 hidden items-center gap-4 tour-wide:flex [@media(height<32rem)]:mt-4">
            <DemoButton className="pointer-events-auto" />
            <span className="font-mono text-xs text-muted-foreground">
              By invitation
            </span>
          </div>
          <p className="mt-4 font-mono text-[11px] leading-relaxed text-muted-foreground tour-wide:mt-9 [@media(scripting:none)]:hidden">
            Scroll to walk the floors <span aria-hidden>↓</span>
            <span className="opacity-0 transition-opacity duration-500 group-data-live/stage:opacity-100 group-data-turned/stage:opacity-0 [@media(height<32rem)]:hidden">
              <span aria-hidden> · </span>
              Drag to turn <span aria-hidden>↔</span>
            </span>
          </p>
        </div>

        <nav
          aria-label="Floors"
          className="pointer-events-none absolute inset-0 z-10 [@media(scripting:none)]:hidden"
        >
          {floors.map((floor) => (
            <i
              key={floor.code}
              data-leader
              aria-hidden
              className="absolute top-0 left-0 hidden h-px w-px origin-left bg-foreground group-data-live/stage:block"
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
              className="group/level pointer-events-auto absolute top-0 left-0 flex h-11 items-center gap-2.5 rounded-full text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full border border-foreground/20 bg-background font-mono text-[13px] transition-colors duration-200 group-hover/level:border-foreground group-aria-expanded/level:border-primary group-aria-expanded/level:bg-primary group-aria-expanded/level:text-primary-foreground group-data-hot/level:border-foreground"
              >
                {floor.code}
              </span>
              <span className="sr-only">{floor.where}: </span>
              {/* On a phone the names would cover the model, so the badge stands
                  alone and the card carries the name. Folded into the lift
                  panel, a name waits for the pointer or the keyboard. */}
              <span className="absolute right-full mr-2 rounded-full bg-background/85 text-[15px] font-medium tracking-tight whitespace-nowrap opacity-0 transition-opacity duration-150 tour-wide:group-hover/level:opacity-100 tour-wide:group-focus-visible/level:opacity-100 sm:group-not-data-open/stage:static sm:group-not-data-open/stage:mr-0 sm:group-not-data-open/stage:pr-3 sm:group-not-data-open/stage:opacity-100">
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

        <FloorCard index={0} open={open} onClose={goTo}>
          <CardLead>
            The document becomes a checklist of scope, dates and rules, ready
            for checking every bid.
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
          <div aria-live="polite" className="mt-3 rounded-lg border bg-muted/50 p-4">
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

        <FloorCard index={1} open={open} onClose={goTo}>
          <CardLead>
            One contractor asks, and every bidder gets the same answer. That way
            they all price the same job.
          </CardLead>
          <div aria-live="polite" className="rounded-lg border bg-muted/50 p-4">
            <p className="font-mono text-[11px] text-muted-foreground">
              {bids[rfis[question].who].name} asks
            </p>
            <p className="mt-1.5 text-[15px] leading-snug">
              {rfis[question].q}
            </p>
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

        <FloorCard index={2} open={open} onClose={goTo}>
          <BidTable added={added} />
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

        <FloorCard index={3} open={open} onClose={goTo}>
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
              className="hidden h-10 flex-1 group-data-live/stage:inline-flex motion-reduce:hidden!"
              onClick={() => eventsRef.current?.dispatchEvent(new Event("beam"))}
            >
              {beamLanded ? "Place it again" : "Place the beam"}
            </Button>
            <DemoButton className="h-10 flex-1" />
          </CardActions>
          <p className="mt-3 font-mono text-[11px] leading-relaxed text-muted-foreground [@media(height<44rem)]:hidden">
            Keystone’s missing scope brings its low bid to $1,302,000.
          </p>
        </FloorCard>
      </div>
    </div>
  );
}

/** Without 3D the markers sit beside the floors of the drawing instead. */
function pinToDrawing(stage: HTMLElement) {
  if (stage.hasAttribute("data-live")) return;

  const box = stage.getBoundingClientRect();
  const levels = all(stage, "[data-level]");
  const intro = stage.querySelector<HTMLElement>("[data-intro]");
  const wide = window.matchMedia(TOUR_WIDE).matches;
  const frame = intro?.offsetLeft ?? 0;
  const widest = Math.max(...levels.map((level) => level.offsetWidth));

  levels.forEach((level, i) => {
    let x = box.width - frame - widest;
    let y = 0;
    if (stage.dataset.open === undefined) {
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
function BidTable({ added }: { added: ReadonlySet<ScopeKey> }) {
  const listRef = useRef<HTMLOListElement>(null);
  const topsRef = useRef(new Map<string, number>());

  useLayoutEffect(() => {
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
  }, [added]);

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
  open,
  onClose,
  children,
}: {
  index: number;
  open: number | null;
  onClose: (floor: null, byKeyboard: boolean) => void;
  children: React.ReactNode;
}) {
  const { where, title } = floors[index];

  return (
    <section
      id={`floor-${index}`}
      data-card
      data-on={open === index || undefined}
      inert={open !== index}
      aria-labelledby={`floor-title-${index}`}
      className={cn(
        "absolute z-20 rounded-xl bg-card text-card-foreground shadow-lg ring-1 ring-foreground/10",
        // Stacked: a sheet over the lower part of the screen, held to the frame.
        "inset-x-3 bottom-3 max-h-[calc(100%-15rem)] max-w-[30rem] overflow-y-auto p-5 sm:inset-x-(--frame) sm:bottom-8 sm:p-6",
        "tour-wide:top-1/2 tour-wide:right-auto tour-wide:bottom-auto tour-wide:max-h-[calc(100%-5rem)] tour-wide:w-[min(25rem,44vw)] tour-wide:-translate-y-1/2",
        // A phone on its side: from under the header to the bottom edge.
        "tour-wide:[@media(height<32rem)]:top-14 tour-wide:[@media(height<32rem)]:max-h-[calc(100%-4.5rem)] tour-wide:[@media(height<32rem)]:translate-y-0",
        "invisible translate-x-0 scale-[0.985] opacity-0 transition-[opacity,scale,visibility] duration-200 motion-reduce:scale-100",
        // Visible from the first frame when it opens, so it can take focus.
        "data-on:visible data-on:scale-100 data-on:opacity-100 data-on:[transition-delay:150ms,150ms,0s] data-on:[transition-duration:400ms,400ms,0s]",
        "[@media(height<44rem)]:p-4",
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
            {where}
          </p>
          <h2
            id={`floor-title-${index}`}
            tabIndex={-1}
            className="mt-1.5 text-2xl leading-tight font-[520] tracking-[-0.03em] outline-none"
          >
            {title}
          </h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close this floor"
          className="-mt-1.5 -mr-1.5 size-10 text-muted-foreground"
          onClick={(event) => onClose(null, event.detail === 0)}
        >
          <X strokeWidth={1.75} aria-hidden />
        </Button>
      </div>
      {children}
    </section>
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

function CardActions({ children }: { children: React.ReactNode }) {
  return <div className="mt-4 flex gap-2">{children}</div>;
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

function DemoButton({ className }: { className?: string }) {
  return (
    <Button
      nativeButton={false}
      className={className}
      render={
        <a
          href={rfpPage.liveHref}
          target="_blank"
          rel="noopener noreferrer"
          data-track="project_click"
          data-track-label={`${rfpPage.name} · demo`}
        />
      }
    >
      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
      Open demo
    </Button>
  );
}
