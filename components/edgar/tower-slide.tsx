"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

import {
  companies,
  edgar,
  filingLabel,
  questions,
  type Question,
} from "@/app/data/edgar";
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
import { SEARCH, type TowerPage } from "@/lib/edgar/tower";
import { cn } from "@/lib/utils";

// The second featured project: EdgarBrief as a filing tower, one side per
// company, one drawer per year. Pick a question and the tower finds the pages it
// is answered from; the card that opens cites them, and each citation leads back
// to its drawer. Drawers can also be pulled out by hand, and dragging turns it.
export function TowerSlide() {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState<number | null>(null);
  /** The last question asked: its card stays put while the panel closes. */
  const [card, setCard] = useState(0);
  const [cite, setCite] = useState(0);

  // What the scene reads every frame, and how it hears that something changed.
  const pageRef = useRef<TowerPage>({ open: null, cite: 0 });
  const eventsRef = useRef<EventTarget | null>(null);
  /** Set when a question was picked from the keyboard, so focus goes with it. */
  const moveFocusRef = useRef(false);

  const ask = (question: number | null, byKeyboard = false) => {
    moveFocusRef.current = byKeyboard;
    if (question !== null) {
      setCard(question);
      setCite(0);
    }
    setOpen(question);
  };

  const picture = useScene(rootRef, async ({ signal, onLive }) => {
    const { buildScene } = await import("@/lib/edgar/tower-scene");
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
      tip: tipRef.current!,
      tags: all(stage, "[data-tag]"),
      page: pageRef.current,
      events,
      signal,
      calm: window.matchMedia("(prefers-reduced-motion: reduce)"),
      drawn: () => stage.querySelector("img") !== null,
      close: () => ask(null),
      showCitation: setCite,
      onLive,
    });
  });

  useEffect(() => {
    if (open === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !twinIsOpen()) ask(null, true);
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
          ? all(root, "[data-question]")[last ?? 0]
          : panel.querySelector<HTMLElement>("h2");
      target?.focus({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    pageRef.current.cite = cite;
    eventsRef.current?.dispatchEvent(new Event("cite"));
  }, [cite]);

  const question = questions[card];

  return (
    <ModelSlide
      id="edgarbrief"
      open={open}
      rootRef={rootRef}
      stageRef={stageRef}
      panelRef={panelRef}
      intro={
        <ModelIntro
          id="edgarbrief"
          number={2}
          project={edgar}
          line={["Five years of 10-Ks,", "one cited answer."]}
        >
          <ul className="mt-5 divide-y border-y tour-wide:[@media(height<44rem)]:mt-4 [@media(scripting:none)]:hidden">
            {questions.map(({ ask: text }, i) => (
              <li key={text}>
                <button
                  type="button"
                  data-question
                  aria-expanded={open === i}
                  aria-controls="edgarbrief-answer"
                  onClick={(event) => ask(i, event.detail === 0)}
                  className="group/ask flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-[15px] leading-snug font-medium tracking-[-0.01em] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {text}
                  <span
                    aria-hidden
                    className="text-muted-foreground transition-transform duration-200 group-hover/ask:translate-x-0.5 group-hover/ask:text-foreground motion-reduce:transition-none"
                  >
                    →
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center gap-3 tour-wide:[@media(height<44rem)]:mt-4">
            <DemoButton project={edgar} />
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <a
                  href={edgar.sourceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-track="project_click"
                  data-track-label={`${edgar.name} · source`}
                />
              }
            >
              Source
            </Button>
          </div>
          <p className="mt-6 text-[13px] tour-wide:[@media(height<44rem)]:mt-4 leading-snug font-medium [@media(scripting:none)]:hidden">
            Pick a question
            <span className="hidden group-data-live/tour:inline">
              , pull out a drawer, or drag to turn
            </span>
            .
          </p>
        </ModelIntro>
      }
      stage={
        <>
          {picture && (
            // eslint-disable-next-line @next/next/no-img-element -- already the size it is shown at
            <img
              src="/edgar/filing-tower.webp"
              alt=""
              className="absolute inset-y-[3%] right-0 left-0 mx-auto h-[94%] w-auto object-contain transition-opacity duration-500 group-data-live/tour:invisible group-data-live/tour:opacity-0 tour-wide:right-[5%] tour-wide:left-[42%] tour-wide:w-[53%]"
            />
          )}

          <canvas
            ref={canvasRef}
            role="img"
            aria-label="A model of a five-sided filing tower: one side for each of five companies, one drawer for each fiscal year from 2021 to 2025. Drag sideways to turn it."
            className="absolute inset-0 size-full cursor-grab touch-pan-y opacity-0 transition-opacity duration-300 group-data-dragging/stage:cursor-grabbing group-data-live/tour:opacity-100 group-data-over/stage:cursor-pointer"
          />

          <div aria-hidden className="pointer-events-none absolute inset-0">
            {[0, 1].map((k) => {
              const source =
                open === null ? null : questions[open].citations[k];
              return (
                <div
                  key={k}
                  data-tag
                  className="absolute top-0 left-0 rounded-md border bg-background px-2 py-1 font-mono text-[11px] whitespace-nowrap opacity-0 transition-colors duration-300 data-first:border-primary data-first:bg-primary data-first:text-primary-foreground"
                >
                  {source && filingLabel(source).replace(" · 10-K · ", " ")}
                </div>
              );
            })}
            <div
              ref={tipRef}
              className="absolute top-0 left-0 rounded-full bg-primary px-2.5 py-1 text-[13px] font-medium tracking-tight whitespace-nowrap text-primary-foreground opacity-0 transition-opacity duration-150"
            />
          </div>
        </>
      }
    >
      <ModelCard
        // A new question is a new card: it fades in and its search starts over.
        key={card}
        id="edgarbrief-answer"
        eyebrow={`Sample answer ${card + 1} of ${questions.length}`}
        title={question.ask}
        closeLabel="Close this answer"
        onClose={(byKeyboard) => ask(null, byKeyboard)}
      >
        <Answer
          // Asked again, it plays again.
          key={String(open === card)}
          question={question}
          cite={cite}
          onCite={setCite}
        />
        <CardActions>
          <Button
            variant="outline"
            className="h-10 flex-1"
            onClick={(event) =>
              ask((card + 1) % questions.length, event.detail === 0)
            }
          >
            Next question
          </Button>
          <DemoButton project={edgar} className="h-10 flex-1" />
        </CardActions>
      </ModelCard>
    </ModelSlide>
  );
}

function Answer({
  question,
  cite,
  onCite,
}: {
  question: Question;
  cite: number;
  onCite: (index: number) => void;
}) {
  const { answer, citations } = question;
  const source = citations[cite];

  return (
    <>
      {/* The model acts these out, so they are the first to go on a phone. */}
      <ol className="space-y-1 font-mono text-[11px] leading-relaxed text-muted-foreground max-sm:[@media(height<52rem)]:hidden [@media(height<44rem)]:hidden">
        <Step at={SEARCH.open}>20 matches by meaning, 20 by wording</Step>
        <Step at={SEARCH.merge}>Merged into the best 10 passages</Step>
        <Step at={SEARCH.cite}>
          {citations.length ? `${citations.length} cited` : "None proves it"}
        </Step>
      </ol>

      <InStep at={SEARCH.answer} className="mt-3 sm:mt-4">
        <p className="text-base leading-snug sm:text-[17px] font-medium tracking-[-0.01em] text-pretty">
          {answer.map(({ text, cite: index }) => (
            <span key={text}>
              {text}
              {index !== undefined && (
                <>
                  {" "}
                  <button
                    type="button"
                    aria-label={`Show source ${index + 1}, ${companies[citations[index].company].name}`}
                    aria-pressed={cite === index}
                    onClick={() => onCite(index)}
                    className="relative inline-grid size-5 -translate-y-px place-items-center rounded-full border border-foreground/30 align-middle font-mono text-[11px] leading-none transition-colors outline-none after:absolute after:-inset-3 hover:border-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  >
                    {index + 1}
                  </button>
                </>
              )}{" "}
            </span>
          ))}
        </p>

        <div
          aria-live="polite"
          className="mt-3 rounded-lg border bg-muted/50 p-3 sm:mt-4 sm:p-4"
        >
          <p className="font-mono text-[11px] text-muted-foreground">
            {source
              ? `Source ${cite + 1}: ${filingLabel(source)} · ${source.item}`
              : "No citation"}
          </p>
          <p className="mt-1.5 text-sm leading-snug">
            {source
              ? source.passage
              : "No passage proves it, so it says that instead of guessing."}
          </p>
        </div>
      </InStep>
    </>
  );
}

/** Appears when the scene gets to it, or straight away when no scene is running. */
function InStep({
  at,
  className,
  children,
}: {
  at: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{ "--at": `${at}s` } as React.CSSProperties}
      className={cn(
        "motion-safe:animate-[tour-reply_400ms_backwards] motion-safe:group-data-live/tour:[animation-delay:var(--at)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Step({ at, children }: { at: number; children: React.ReactNode }) {
  return (
    <li>
      <InStep at={at} className="flex items-center gap-2">
        <Check className="size-3 shrink-0 text-foreground" aria-hidden />
        {children}
      </InStep>
    </li>
  );
}
