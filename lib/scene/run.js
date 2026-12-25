// Dragging, pointing and the frame loop, the same for every model on the page.
// The loop runs only while the model is on screen and the tab is visible.
import { clamp, lerp } from './studio';

const { abs, exp, max, min } = Math;

/* `show` is the scene's side of it:
     isOpen()     something is open: the camera holds its angle and dragging only nudges it
     layout()     re-reads the page and aims the camera
     targets(dt)  decides where everything should be, once a frame
     pose(dt)     puts it there
     labels()     moves the HTML pinned to the model
     pick(event)  what is under the pointer, or null. `quiet` hits do nothing when pressed
     point(hit)   the pointer moved onto it, or off everything (null)
     press(hit)   it was clicked, or the space around the model was (null)
     resting()    the slow idle turn may run
     enter()      plays the opening, before the first frame */
export function runStage(studio, { stage, canvas, signal, calm, onLive }, show) {
  const { renderer, scene, camera, springs, view, placeCamera, size, clock, buildEnvironment } = studio;
  const on = (target, type, handler) => target.addEventListener(type, handler, { signal });

  let frame = 0, last = 0, seen = true, lost = false, live = false, slow = 0, quality = 2;
  function setQuality() {
    renderer.setPixelRatio(min(devicePixelRatio, quality)); renderer.setSize(size.w, size.h, false);
  }
  function invalidate() { if (!frame && seen && !lost && !document.hidden && !signal.aborted) { frame = requestAnimationFrame(draw); } }
  function step(dt) {
    if (clock.begun) clock.time += dt;
    show.targets(dt);
    for (let left = dt; left > 1e-5; left -= 1 / 120) { const h = min(left, 1 / 120); for (const s of springs) if (s !== view.turn) s.step(h); }
    if (!show.isOpen()) {
      if (!clock.drag) { const idle = show.resting() ? .16 : 0; view.turn.s += (idle - view.turn.s) * (1 - exp(-2.2 * dt)); view.turn.v += view.turn.s * dt; }
      view.turn.t = view.turn.v;
    } else {
      if (!clock.drag) view.offset = clamp(view.offset, -.75, .75);
      const goal = view.turn.t; view.turn.t = goal + view.offset;
      for (let left = dt; left > 1e-5; left -= 1 / 120) view.turn.step(min(left, 1 / 120));
      view.turn.t = goal;
    }
  }
  function draw(now) {
    frame = 0;
    const real = (now - last) / 1000, dt = clamp(real, 0, .05), { still } = clock;
    last = now;
    if (still) {
      if (show.isOpen()) view.turn.v = view.turn.t + clamp(view.offset, -.75, .75);
      for (let i = 0; i < 3; i++) { show.targets(0); springs.forEach((s) => { if (s !== view.turn) s.snap(); }); show.pose(0); }
    } else {
      step(dt);
    }
    placeCamera(); show.pose(still ? 0 : dt); show.labels();
    renderer.render(scene, camera);
    if (!live) { live = true; onLive(true); }
    if (still) return;
    // Trade sharpness for smoothness on slow machines
    slow = real < .2 ? lerp(slow, real, .05) : slow;
    if (slow > .027 && clock.time > 3 && quality > 1) { quality -= .5; slow = 0; setQuality(); }
    invalidate();
  }
  /** Reduced motion: a quick fade replaces every move. */
  function change(action) {
    if (!clock.still) { action(); invalidate(); return; }
    canvas.style.opacity = 0;
    setTimeout(() => { action(); springs.forEach((s) => s.snap()); invalidate(); canvas.style.opacity = ''; }, 170);
  }

  /* ---------- Pointing, tapping, turning ---------- */
  let tap = false;
  // The model leans towards the cursor, wherever on the screen that is
  on(window, 'pointermove', (e) => {
    if (e.pointerType !== 'mouse' || clock.still || clock.drag) return;
    const r = canvas.getBoundingClientRect(), much = show.isOpen() ? .4 : 1;
    view.lookX.t = -clamp((e.clientX - r.left - view.sx.v) / (r.width / 2), -1, 1) * .3 * much;
    view.lookY.t = clamp((e.clientY - r.top - view.sy.v) / (r.height / 2), -1, 1) * -.1 * much;
  });
  on(document.documentElement, 'pointerleave', () => { view.lookX.t = view.lookY.t = 0; });
  on(canvas, 'pointerdown', (e) => {
    if (e.button) return;
    clock.drag = { x: e.clientX, y: e.clientY, last: e.clientX, at: e.timeStamp, moved: false, speed: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  on(canvas, 'pointermove', (e) => {
    const { drag } = clock;
    if (drag) {
      if (!drag.moved && abs(e.clientX - drag.x) > 6) { drag.moved = true; drag.last = e.clientX; stage.toggleAttribute('data-dragging', true); show.point(null); }
      if (drag.moved) {
        const by = -(e.clientX - drag.last) * (size.wide ? .0062 : .0085), gone = max(1, e.timeStamp - drag.at) / 1000;
        drag.last = e.clientX; drag.at = e.timeStamp; drag.speed = lerp(drag.speed, by / gone, .4);
        if (!show.isOpen()) { view.turn.v += by; view.turn.t = view.turn.v; } else view.offset += by * (abs(view.offset) > .7 && by * view.offset > 0 ? .35 : 1);
        invalidate();
      }
    } else if (e.pointerType === 'mouse') {
      const hit = show.pick(e);
      stage.toggleAttribute('data-over', !!hit && !hit.quiet);
      show.point(hit);
    }
  });
  const release = (e) => {
    const { drag } = clock;
    if (!drag) return;
    tap = e.type === 'pointerup' && !drag.moved && abs(e.clientY - drag.y) < 8;
    clock.drag = null; stage.removeAttribute('data-dragging'); clock.quietUntil = clock.time + 5;
    if (drag.moved && !show.isOpen() && !clock.still) view.turn.s = clamp(drag.speed, -5, 5);
  };
  // A click can move the page. Doing that before the click has gone out would send
  // it to whatever slid under the finger.
  on(canvas, 'click', (e) => {
    if (!tap) return;
    tap = false;
    show.press(show.pick(e));
  });
  on(canvas, 'pointerup', release);
  on(canvas, 'pointercancel', release);
  on(canvas, 'pointerleave', () => { if (!clock.drag) show.point(null); });

  /* ---------- On and off screen ---------- */
  const wake = () => { last = performance.now(); invalidate(); };
  const onScreen = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting; clock.begun ||= entry.intersectionRatio >= .4;
    if (seen) wake();
  }, { threshold: [0, .4] });
  onScreen.observe(stage);
  on(document, 'visibilitychange', wake);
  const onResize = new ResizeObserver(() => {
    show.layout(); setQuality();
    if (clock.still || clock.time < .1) Object.values(view).forEach((s) => s.snap?.());
    // Resizing wipes the canvas, and this runs too late in the frame for the loop to refill it
    if (live) { placeCamera(); show.labels(); renderer.render(scene, camera); }
    invalidate();
  });
  onResize.observe(stage);
  on(calm, 'change', () => { clock.still = calm.matches; view.lookX.t = view.lookY.t = 0; springs.forEach((s) => s.snap()); wake(); });
  on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0; live = false; onLive(false); });
  on(canvas, 'webglcontextrestored', () => { lost = false; buildEnvironment(); wake(); });

  show.layout(); setQuality();
  Object.values(view).forEach((s) => s.snap?.());
  show.enter();
  wake();

  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    onScreen.disconnect(); onResize.disconnect();
    scene.traverse((node) => {
      node.geometry?.dispose();
      [node.material].flat().forEach((material) => { material?.map?.dispose(); material?.dispose(); });
    });
    scene.environment?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  });

  return { invalidate, change };
}
