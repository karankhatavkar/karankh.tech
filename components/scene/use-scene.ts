"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/** How long the scene may take, once its slide is on screen, before the
 *  stand-in picture goes up in its place. */
const PICTURE_AFTER_MS = 3000;

/** How long a slide that is only next in line waits before it builds its scene.
 *  Building takes a moment of the main thread, and by then the opening of the
 *  slide before it has played. */
const PATIENCE_MS = 2500;

type Running = { signal: AbortSignal; onLive: (live: boolean) => void };

/** Runs a slide's 3D scene: loads it once the page has settled and the slide is
 *  next in line, at once if someone gets there sooner, and frees it on the way
 *  out. While the scene is up the root carries `data-live`. Returns whether the
 *  stand-in picture is needed. `start` resolves to false where WebGL 2 is missing. */
export function useScene(
  rootRef: RefObject<HTMLElement | null>,
  start: (running: Running) => Promise<boolean>,
) {
  const [picture, setPicture] = useState(false);
  const startRef = useRef(start);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const stop = new AbortController();
    const { signal } = stop;
    let slow = 0;
    let patience = 0;
    let idle = 0;
    let started = false;

    const run = () => {
      if (started || signal.aborted) return;
      started = true;
      startRef
        .current({
          signal,
          onLive: (live) => {
            root.toggleAttribute("data-live", live);
            if (!live) setPicture(true);
          },
        })
        .then((running) => {
          if (!running && !signal.aborted) setPicture(true);
        })
        .catch((error) => {
          console.warn("3D scene unavailable, using the picture:", error);
          if (!signal.aborted) setPicture(true);
        });
    };

    // Safari has no requestIdleCallback.
    const hasIdle = "requestIdleCallback" in window;
    const whenIdle = () => {
      if (hasIdle) idle = window.requestIdleCallback(run, { timeout: 2000 });
      else run();
    };

    const next = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        next.disconnect();
        patience = window.setTimeout(whenIdle, PATIENCE_MS);
      },
      // Reaches the slide after this one, but not the one after that.
      { rootMargin: "90% 0px" },
    );
    const here = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        here.disconnect();
        run();
        slow = window.setTimeout(() => {
          if (!root.hasAttribute("data-live")) setPicture(true);
        }, PICTURE_AFTER_MS);
      },
      // Slides are a screen tall, so the next one touches the edge of this one,
      // and touching already counts as intersecting.
      { rootMargin: "-2px 0px" },
    );

    here.observe(root);
    const settled = () => next.observe(root);
    if (document.readyState === "complete") settled();
    else window.addEventListener("load", settled, { once: true, signal });

    return () => {
      stop.abort();
      next.disconnect();
      here.disconnect();
      window.clearTimeout(slow);
      window.clearTimeout(patience);
      if (hasIdle) window.cancelIdleCallback(idle);
      root.removeAttribute("data-live");
    };
  }, [rootRef]);

  return picture;
}
