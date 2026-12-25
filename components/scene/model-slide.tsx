"use client";

import { Fragment, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";

import type { FeaturedProject } from "@/app/data/projects";
import { Button } from "@/components/ui/button";
import { MODEL_WIDE } from "@/lib/scene/wide";
import { cn } from "@/lib/utils";

export const all = <T extends HTMLElement>(
  root: HTMLElement,
  selector: string,
) => [...root.querySelectorAll<T>(selector)];

// A featured project on a screen of its own: its text on the left, a 3D model to
// play with on the right, and under it on narrow screens. Opening part of the
// model puts a card in the text's place, or folds one open under the model.
//
// The text and the cards are ordinary markup and complete without the model,
// which is a separate chunk (see `useScene`), so the page never waits for it.
export function ModelSlide({
  id,
  open,
  rootRef,
  stageRef,
  panelRef,
  intro,
  stage,
  children,
}: {
  id: string;
  /** Which part of the model is open. */
  open: number | null;
  rootRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  intro: ReactNode;
  stage: ReactNode;
  /** The cards. */
  children: ReactNode;
}) {
  return (
    <div
      ref={rootRef}
      data-open={open ?? undefined}
      className="group/tour relative flex flex-1 flex-col overflow-hidden bg-background tour-wide:min-h-[max(30rem,100svh)]"
    >
      {/* The divider every section has on the continuous page. */}
      <div
        aria-hidden
        className="absolute inset-x-(--frame) top-0 z-10 border-t slides:hidden"
      />

      {/* Not positioned, so that on wide screens the stage below fills the
          whole slide and the text lies on top of it. */}
      <section
        id={id}
        aria-labelledby={`${id}-heading`}
        className="frame-x flex flex-1 flex-col justify-center py-16 sm:py-20 tour-wide:py-8 slides:py-10"
      >
        {/* On wide screens an open card takes the place of the text. It is
            visible again the moment the card closes, so it can take focus. */}
        <div
          data-intro
          className="relative z-10 transition-[opacity,visibility] [transition-duration:300ms,0s] group-data-open/tour:duration-300 tour-wide:w-[min(30rem,34vw)] tour-wide:group-data-open/tour:invisible tour-wide:group-data-open/tour:opacity-0"
        >
          {intro}
        </div>

        <div className="mt-2 tour-wide:m-0 [@media(scripting:none)]:hidden">
          <div
            ref={stageRef}
            className="group/stage relative -mx-(--frame) h-[clamp(19rem,50svh,46rem)] group-data-open/tour:h-[clamp(15rem,38svh,46rem)] tour-wide:absolute tour-wide:inset-0 tour-wide:mx-0 tour-wide:h-auto!"
          >
            {stage}
          </div>

          {/* Stacked, the panel folds open underneath the model. Beside it, the
              panel stands where the text was. */}
          <div
            ref={panelRef}
            inert={open === null}
            className={cn(
              "grid grid-rows-[0fr] transition-[grid-template-rows] duration-400 ease-[cubic-bezier(0.32,0.72,0,1)] group-data-open/tour:grid-rows-[1fr] motion-reduce:transition-none",
              "tour-wide:invisible tour-wide:absolute tour-wide:top-1/2 tour-wide:left-(--frame) tour-wide:z-20 tour-wide:block tour-wide:w-[min(25rem,39vw)] tour-wide:-translate-y-1/2 tour-wide:opacity-0 tour-wide:transition-[opacity,visibility] tour-wide:duration-200",
              // Visible from the first frame when it opens, so it can take focus.
              "tour-wide:group-data-open/tour:visible tour-wide:group-data-open/tour:opacity-100 tour-wide:group-data-open/tour:[transition-delay:150ms,0s] tour-wide:group-data-open/tour:[transition-duration:400ms,0s]",
            )}
          >
            <div className="-mx-1 min-h-0 overflow-hidden px-1 tour-wide:m-0 tour-wide:overflow-visible tour-wide:p-0">
              {children}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/** What the project is, then (as children) what to do with the model. */
export function ModelIntro({
  id,
  project,
  number,
  line,
  children,
}: {
  id: string;
  project: FeaturedProject;
  /** Its place among the featured projects, from 1. */
  number: number;
  /** The line under the name: a quiet first half, then the point. */
  line: [string, string];
  children: ReactNode;
}) {
  return (
    <>
      <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
        Featured {number}/2 · {project.eyebrow}
      </p>
      <h2
        id={`${id}-heading`}
        className="mt-4 text-[clamp(32px,4vw,48px)] leading-[1.05] font-[520] tracking-[-0.04em]"
      >
        {project.name}
      </h2>
      <p className="mt-3 text-[clamp(20px,2.2vw,30px)] leading-[1.15] font-[520] tracking-[-0.03em] text-balance">
        {/* Each half stays whole: "10-Ks" would otherwise break at its hyphen. */}
        <span className="inline-block text-muted-foreground">{line[0]}</span>{" "}
        <span className="inline-block">{line[1]}</span>
      </p>
      <p className="mt-5 max-w-[46ch] text-[15px] leading-relaxed text-pretty text-muted-foreground sm:text-base tour-wide:[@media(height<44rem)]:text-sm">
        {project.summary}
      </p>
      <p className="mt-4 font-mono text-[11px] leading-relaxed tracking-wider text-balance text-muted-foreground uppercase">
        {project.tech.map((name, i) => (
          // The dot belongs to the word before it, so no line starts with one.
          <Fragment key={name}>
            <span className="whitespace-nowrap">
              {name}
              {i < project.tech.length - 1 && " ·"}
            </span>{" "}
          </Fragment>
        ))}
      </p>
      {children}
    </>
  );
}

export function ModelCard({
  id,
  eyebrow,
  title,
  closeLabel,
  hidden,
  onClose,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  closeLabel: string;
  hidden?: boolean;
  onClose: (byKeyboard: boolean) => void;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-card
      hidden={hidden}
      aria-labelledby={`${id}-title`}
      className={cn(
        "my-1 max-w-[30rem] rounded-xl bg-card p-5 text-card-foreground ring-1 ring-foreground/10 sm:p-6",
        "tour-wide:m-0 tour-wide:max-h-[calc(100svh-5rem)] tour-wide:overflow-y-auto tour-wide:shadow-lg",
        // Runs again whenever `hidden` comes off, so cards cross-fade.
        "motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in",
        "max-sm:[@media(height<52rem)]:p-4 [@media(height<44rem)]:p-4",
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
            {eyebrow}
          </p>
          <h2
            id={`${id}-title`}
            tabIndex={-1}
            className="mt-1.5 text-2xl leading-tight max-sm:[@media(height<52rem)]:text-xl font-[520] tracking-[-0.03em] text-balance outline-none"
          >
            {title}
          </h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={closeLabel}
          className="-mt-1.5 -mr-1.5 size-10 text-muted-foreground"
          onClick={(event) => onClose(event.detail === 0)}
        >
          <X strokeWidth={1.75} aria-hidden />
        </Button>
      </div>
      {children}
    </section>
  );
}

export function CardActions({ children }: { children: ReactNode }) {
  return <div className="mt-4 flex gap-2">{children}</div>;
}

export function DemoButton({
  project,
  className,
}: {
  project: FeaturedProject;
  className?: string;
}) {
  return (
    <Button
      nativeButton={false}
      className={className}
      render={
        <a
          href={project.liveHref}
          target="_blank"
          rel="noopener noreferrer"
          data-track="project_click"
          data-track-label={`${project.name} · demo`}
        />
      }
    >
      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
      Open demo
    </Button>
  );
}

/** Stacked, the model and the card under it may not both be on screen. Scrolls
 *  by as little as it takes, and never past the top of the model. */
export function bringIntoView(stage: HTMLElement, panel: HTMLElement) {
  const wide = window.matchMedia(MODEL_WIDE).matches;
  const top = (wide ? panel : stage).getBoundingClientRect().top - 12;
  const bottom =
    panel.getBoundingClientRect().top +
    (panel.firstElementChild?.scrollHeight ?? 0) +
    12;
  const by = Math.min(top, Math.max(0, bottom - window.innerHeight));
  if (by) window.scrollBy({ top: by });
}

/** While the twin's panel is up, Escape is for the twin. */
export const twinIsOpen = () =>
  document.querySelector("[data-twin-panel]") !== null;
