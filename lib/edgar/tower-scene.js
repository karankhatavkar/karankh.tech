// EdgarBrief as a filing tower, drawn entirely in code with three.js. Five sides
// for five companies, five drawers up each side for five fiscal years: the 25
// 10-Ks the app really searches. Ask it something and the tower turns that company
// to the front, two searchers on rolling ladders pull pages (one goes by meaning,
// one by wording, the way the app runs two searches), both piles become one on the
// desk, and the pages the answer rests on stand up beside it, each tied to its
// drawer. When the filings hold no answer, every page goes back.
//
// Loaded on demand by components/edgar/tower-slide.tsx, which owns the state
// (`page`). It is built from the same kit as the RFP building and just as
// monochrome; its one colour is the lamp on top, green while an answer is backed.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { companies, questions, years } from '@/app/data/edgar';
import { SEARCH } from '@/lib/edgar/tower';
import { runStage } from '@/lib/scene/run';
import { clamp, dice, lerp, openStudio, smooth, vec } from '@/lib/scene/studio';
import { MODEL_WIDE } from '@/lib/scene/wide';

const { sin, cos, PI, min, max, abs, round, floor } = Math;

export async function buildScene(tower) {
  const studio = await openStudio(tower);
  if (!studio) return false;
  const {
    colour, flat, contact, paint, mergePainted, Kit, shadowed, contactSheet, instanced,
    drawing, css, font, label, Spring, signs, Sign, crowdOf, setInstance,
    scene, camera, view, project, size, measure, edges, clock,
  } = studio;
  const { canvas, intro, panel, tip, tags, page, events, signal, close, showCitation } = tower;
  const random = dice();

  /* ---------- Measures (1 unit is roughly 1 metre) ---------- */
  const SIDES = companies.length, TIERS = years.length, TURN = PI * 2 / SIDES;
  const FACE = 2.9;                       // centre to the middle of a side
  const CORNER = FACE / cos(PI / SIDES);  // centre to a corner
  const TIER = 1.72, FOOT = .75, TOP = FOOT + TIERS * TIER;
  const OUT = 2, PLINTH = 7.7, RAIL = 4.15;
  const DESK = { z: 5.35, w: 4.9, d: 1.6, h: .92 };
  const ASIDE = { x: 3.65, y: 4.5, z: 4.1 }; // where a cited page stands
  const tierY = (tier) => FOOT + (tier + .5) * TIER;
  const around = (angle, r, y) => vec(sin(angle) * r, y, cos(angle) * r);
  const wrapTo = (angle, near) => angle + PI * 2 * round((near - angle) / (PI * 2));

  /* ---------- Plinth, floor and furniture ---------- */
  {
    const kit = new Kit(), group = new THREE.Group();
    kit.turntable(PLINTH);
    const ring = (a, b, y, name) => { const g = new THREE.RingGeometry(a, b, 96, 1); g.rotateX(-PI / 2); kit.put(g, name, 0, y, 0); };
    ring(0, PLINTH - .45, .008, 'boards');
    for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; kit.bar(around(a, CORNER + 1.2, .014), around(a, PLINTH - .47, .014), .02, 'haze', { r: 0 }); }
    // Rail the ladders run on
    for (const r of [RAIL - .16, RAIL + .16]) { const g = new THREE.TorusGeometry(r, .035, 6, 96); g.rotateX(PI / 2); kit.put(g, 'slate', 0, .05, 0); }
    for (let i = 0; i < 60; i++) { const a = i / 60 * PI * 2; kit.box(.46, .03, .1, sin(a) * RAIL, .012, cos(a) * RAIL, 'steel', { ry: a + PI / 2, r: 0 }); }
    kit.shade(CORNER * 1.35, CORNER * 1.35, 0, 0, { y: .02, blur: 1.2, a: .42 });

    // The desk both piles land on
    kit.box(6.1, .02, 2.5, 0, .012, DESK.z - .02, 'paper', { r: 0 }).box(5.8, .012, 2.2, 0, .026, DESK.z - .02, 'haze', { r: 0 });
    kit.box(DESK.w, .1, DESK.d, 0, DESK.h - .1, DESK.z, 'wood', { r: .035 }).shade(DESK.w - .2, DESK.d - .1, 0, DESK.z, { y: .042, blur: .45, a: .4 });
    for (const s of [-1, 1]) kit.box(.75, DESK.h - .14, DESK.d - .3, s * (DESK.w / 2 - .5), .04, DESK.z, 'wall', { r: .03 }).box(.76, .02, DESK.d - .29, s * (DESK.w / 2 - .5), .42, DESK.z, 'steel', { r: 0 });
    // A tray for each search, and a mat for the merged pile
    for (const s of [-1, 1]) {
      kit.box(1.06, .03, 1.24, s * 1.5, DESK.h, DESK.z, 'graphite', { r: .012 });
      for (const q of [-1, 1]) kit.box(.03, .16, 1.24, s * 1.5 + q * .53, DESK.h, DESK.z, 'graphite', { r: 0 });
      kit.box(1.06, .16, .03, s * 1.5, DESK.h, DESK.z - .62, 'graphite', { r: 0 }).shade(1, 1.2, s * 1.5, DESK.z, { y: DESK.h + .004, blur: .12 });
    }
    kit.box(1.16, .015, 1.36, 0, DESK.h, DESK.z, 'accent', { r: 0 });
    // Reading lamp and a mug
    const lx = -2.25, lz = DESK.z - .55;
    kit.can(.15, .17, .04, lx, DESK.h, lz, 'slate').bar(vec(lx, DESK.h, lz), vec(lx - .1, 1.85, lz - .1), .04, 'slate').bar(vec(lx - .1, 1.85, lz - .1), vec(lx + .42, 2.1, lz + .2), .04, 'slate');
    kit.can(.07, .24, .22, lx + .46, 1.93, lz + .22, 'accent', { rz: -.25 }).can(.2, .2, .02, lx + .45, 1.92, lz + .22, 'lamp', { rz: -.25, glows: true });
    kit.can(.075, .065, .16, 2.2, DESK.h, DESK.z + .5, 'accent').shade(.13, .13, 2.2, DESK.z + .5, { y: DESK.h + .004, blur: .07 });

    // Boxes that still have to be filed, a cart, a chair to read in, plants
    const boxed = (x, y, z, ry) => { kit.box(.95, .62, .7, x, y, z, 'wall', { ry, r: .03 }).box(1.0, .14, .75, x, y + .54, z, 'trim', { ry, r: .02 }).box(.34, .16, .02, x + sin(ry) * .36, y + .2, z + cos(ry) * .36, 'slate', { ry, r: 0 }); };
    boxed(-5.75, .01, 1.3, 1.2); boxed(-5.65, .01, 2.35, 1.45); boxed(-5.7, .71, 1.75, 1.25);
    kit.shade(1, 2, -5.7, 1.8, { blur: .3 });
    boxed(2.3, .01, -5.9, -2.8); boxed(1.25, .01, -6.15, 3.0); boxed(1.8, .71, -6, -3); kit.shade(2, .9, 1.75, -6, { blur: .3 });
    const cx = 5.8, cz = -1.6;
    for (const y of [.3, .86]) kit.box(.85, .05, 1.7, cx, y, cz, 'wood', { r: .015 });
    for (const s of [-1, 1]) for (const q of [-1, 1]) kit.box(.05, 1.12, .05, cx + s * .4, .1, cz + q * .82, 'slate', { r: 0 }).can(.09, .09, .06, cx + s * .4, .09, cz + q * .82, 'ink', { rz: PI / 2, sides: 12, centre: true });
    for (const y of [.35, .91]) for (let i = 0; i < 11; i++) kit.box(.6, .4 + random(0, .14), .09, cx, y, cz - .68 + i * .135, ['paper', 'accent', 'haze', 'paper', 'slate', 'pale'][floor(random(0, 6))], { r: .01 });
    kit.shade(.9, 1.7, cx, cz, { blur: .25 });
    const hx = -4.4, hz = -4.1;
    kit.box(1.15, .4, 1.1, hx, .1, hz, 'slate', { ry: .8, r: .12, smooth: 3 }).box(1.15, 1.0, .3, hx - sin(.8) * .46, .15, hz - cos(.8) * .46, 'slate', { ry: .8, r: .12, smooth: 3 });
    for (const s of [-1, 1]) kit.box(.24, .66, 1.05, hx + cos(.8) * s * .56, .1, hz - sin(.8) * s * .56, 'graphite', { ry: .8, r: .1, smooth: 3 });
    kit.shade(1.3, 1.3, hx, hz, { blur: .35, a: .4 });
    kit.can(.19, .21, .04, -5.6, .01, -3.0, 'slate').can(.022, .022, 1.9, -5.6, .04, -3.0, 'slate', { sides: 8 }).can(.18, .32, .4, -5.6, 1.86, -3.0, 'wall').can(.29, .29, .02, -5.6, 1.855, -3.0, 'lamp', { glows: true }).shade(.4, .4, -5.6, -3.0);
    kit.pot(5.35, 2.95, .95).pot(-5.0, 4.25, .85).pot(4.6, -4.35, 1.05).pot(-1.4, -6.3, .8);
    kit.addTo(group);
    scene.add(group, contactSheet([{ w: 12.6, d: 12.6, x: 0, y: -1.02, z: 0, blur: 2.8, a: .5 }], contact));
  }

  /* ---------- The tower ---------- */
  const body = new THREE.Group();
  scene.add(body);
  {
    const kit = new Kit();
    // A pentagon with one side square to the front
    const block = (r, h, y, name) => {
      const g = new THREE.CylinderGeometry(r, r, h, SIDES, 1, false, -PI / SIDES).toNonIndexed();
      g.computeVertexNormals(); g.translate(0, h / 2, 0);
      kit.put(g, name, 0, y, 0);
    };
    block(CORNER + .2, .3, 0, 'graphite'); block(CORNER + .1, FOOT - .3, .3, 'trim');
    block(CORNER, TOP - FOOT, FOOT, 'haze');
    block(CORNER + .22, .1, TOP, 'trim'); block(CORNER + .1, .95, TOP + .1, 'wall'); block(CORNER + .3, .14, TOP + 1.05, 'trim');
    for (let c = 0; c < SIDES; c++) {
      const a = c * TURN;
      kit.can(.13, .13, TOP - FOOT, sin(a + TURN / 2) * CORNER * .985, FOOT, cos(a + TURN / 2) * CORNER * .985, 'wall', { sides: 12 });
      // What shows behind an open drawer
      for (let t = 0; t < TIERS; t++) kit.box(3.76, TIER - .2, .02, sin(a) * FACE, tierY(t) - (TIER - .2) / 2, cos(a) * FACE, 'slate', { ry: a, r: 0 });
      const name = label(companies[c].name, 3.7, .78, 'ink', { size: .74 });
      const at = around(a, (CORNER + .1) * cos(PI / SIDES) + .012, TOP + .575); name.position.copy(at); name.rotation.y = a;
      body.add(name);
    }
    // On the roof: the lamp's mast, and boxes nobody has opened in years
    const roof = TOP + 1.19;
    kit.can(.62, .7, .16, 0, roof, 0, 'slate', { sides: 32 }).can(.07, .09, .72, 0, roof + .14, 0, 'slate', { sides: 12 }).can(.36, .3, .1, 0, roof + .82, 0, 'graphite', { sides: 28 });
    for (const [x, z, ry] of [[1.55, .7, .3], [1.5, -.75, -.2], [-1.6, .4, 1.3]]) kit.box(.95, .6, .7, x, roof, z, 'wall', { ry, r: .03 }).box(1, .14, .75, x, roof + .52, z, 'trim', { ry, r: .02 }).shade(.9, .7, x, z, { y: roof + .012 });
    kit.pot(-.7, -1.6, .7, roof);
    kit.addTo(body);
  }
  const lamp = (() => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.34, 28, 20), new THREE.MeshBasicMaterial({ toneMapped: false }));
    bulb.position.y = TOP + 2.36; body.add(bulb);
    const light = new THREE.PointLight(0xffffff, 0, 7, 1.7); light.position.y = TOP + 2.5; body.add(light);
    const lit = colour.status.clone().multiplyScalar(1 / .62); // unlit material, so the token as it is
    light.color.copy(lit);
    return { bulb, light, lit, on: new Spring(0, 60, .7) };
  })();
  const spin = new Spring(0, 26, .86);

  /* ---------- 25 drawers ---------- */
  const drawers = companies.flatMap((_, c) => years.map((year, t) => ({
    c, t, id: c * TIERS + t, angle: c * TURN,
    out: new Spring(0, 74, .72), hot: new Spring(0, 130, 1),
  })));
  const drawerOf = ({ company, year }) => drawers[company * TIERS + year];
  const { fronts, trays } = (() => {
    const inside = new Kit(), depth = 2;
    inside.box(3.4, .06, depth, 0, -.62, -depth / 2, 'steel', { r: 0 });
    for (const s of [-1, 1]) inside.box(.06, .86, depth, s * 1.7, -.62, -depth / 2, 'steel', { r: 0 });
    inside.box(3.4, .86, .06, 0, -.62, -depth + .03, 'steel', { r: 0 });
    for (let i = 0; i < 12; i++) {
      const z = -.16 - i * .145, tall = .92 + random(0, .12);
      inside.box(3.12, tall, .045, 0, -.56, z, ['paper', 'pale', 'paper', 'haze', 'paper', 'graphite'][i % 6], { r: 0 });
      inside.box(.52, .13, .045, -1.2 + (i % 4) * .8, -.56 + tall, z, ['slate', 'paper', 'accent'][i % 3], { r: 0 });
    }
    // Handle and the frame its label sits in, just in front of the drawer's face
    inside.box(1.15, .1, .1, 0, -.46, .3, 'slate', { r: .03 });
    for (const s of [-.5, .5]) inside.box(.07, .07, .2, s, -.445, .2, 'slate', { r: 0 });
    inside.box(2.3, .62, .03, 0, .02, .155, 'steel', { r: .01 }).box(2.18, .5, .03, 0, .08, .165, 'paper', { r: 0 });
    const trays = instanced(mergePainted(inside.parts), paint, drawers.length);
    const fronts = instanced(new RoundedBoxGeometry(3.9, TIER - .12, .16, 2, .045), new THREE.MeshStandardMaterial({ roughness: .8 }), drawers.length);
    drawers.forEach((d) => {
      d.label = label(`${companies[d.c].ticker} ${years[d.t]}`, 2.1, .46, 'ink', { size: .74 });
      body.add(d.label);
    });
    body.add(fronts, trays);
    return { fronts, trays };
  })();
  /** A drawer's mouth in the room, `lift` above its middle. */
  const mouth = (d, lift = .5) => around(spin.v + d.angle, FACE + d.out.v * OUT * .55, tierY(d.t) + lift);

  /* ---------- Two ladders on the rail, one searcher on each ---------- */
  const ladders = [0, 1].map((i) => {
    const kit = new Kit(), group = new THREE.Group(), h = TOP + .35;
    for (const s of [-1, 1]) kit.box(.07, h, .09, s * .34, .1, 0, 'accent', { r: 0 });
    for (let k = 1; k < 26; k++) kit.box(.66, .05, .06, 0, .1 + k * .355, 0, 'accent', { r: 0 });
    for (const s of [-1, 1]) kit.can(.12, .12, .07, s * .34, .13, .1, 'ink', { rz: PI / 2, sides: 14, centre: true }).can(.12, .12, .07, s * .34, .13, -.1, 'ink', { rz: PI / 2, sides: 14, centre: true });
    for (const s of [-1, 1]) kit.bar(vec(s * .34, h - .1, 0), vec(s * .34, h + .1, -.42), .06, 'slate');
    kit.addTo(group); scene.add(group);
    return { group, at: new Spring((i ? 1 : -1) * TURN / 2, 13, .92), up: new Spring([2.6, 5.4][i], 16, .95), wait: 2 + i * 1.7, lap: 0 };
  });
  const LEAN = .05;

  /* ---------- People ---------- */
  const people = [
    { x: 3.35, z: 5.45, ry: -PI / 2 - .25, c: 'accent', lean: .06, looks: .5 }, // you, with a question
    { c: 'slate', looks: .35 }, { c: 'steel', looks: .35 },                     // by meaning, by wording
    { x: 4.95, z: -1.6, ry: PI / 2 + .3, c: 'foliage', looks: .3 },
    { x: -4.55, z: 2.0, ry: -1.9, c: 'haze', lean: .12, looks: .4 },
    { x: -4.32, z: -4.02, y: .42, ry: .8, c: 'pale', looks: .3 },
  ].map((p, i) => ({ x: 0, y: 0, z: 0, ry: 0, lean: 0, phase: i * 1.7, hop: new Spring(0, 160, .28), ...p }));
  const crowd = crowdOf(people);
  const [you, ...searchers] = people;

  /* ---------- Pages ---------- */
  // Fourteen come out for a question, seven a search. Ten end up in one pile, as in the app.
  const PAGES = 14, KEPT = 10;
  const sheets = [0, 1].map((byWording) => {
    const kit = new Kit();
    // A darker sheet behind gives it an outline against all that white
    kit.box(.9, .01, 1.14, 0, 0, 0, 'slate', { r: 0 }).box(.82, .018, 1.06, 0, 0, 0, 'paper', { r: 0 });
    for (let i = 0; i < 7; i++) kit.box([.62, .56, .6, .4, .62, .58, .3][i], .004, .035, [0, -.03, -.01, -.11, 0, -.02, -.16][i], .018, -.36 + i * .12, 'steel', { r: 0 });
    // The word that was looked for
    if (byWording) kit.box(.26, .006, .075, .1, .019, 0, 'accent', { r: 0 });
    const mesh = instanced(mergePainted(kit.parts), paint, PAGES / 2); scene.add(mesh);
    return mesh;
  });
  const pile = { x: 0, y: DESK.h + .02, z: DESK.z };
  const trayX = [-1.5, 1.5];

  // The cited ones, large enough to read
  const cites = [0, 1].map((k) => {
    const group = new THREE.Group(), w = 1.95, h = 2.5;
    const edge = new THREE.MeshStandardMaterial({ roughness: .8 });
    const card = shadowed(new THREE.Mesh(new RoundedBoxGeometry(w + .12, h + .12, .07, 2, .035), edge));
    const face = drawing(390, 500, (c, cw, ch) => drawPassage(c, cw, ch, k));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: face.texture, toneMapped: false }));
    sheet.position.z = .037;
    group.add(card, sheet); scene.add(group);
    return { group, card, edge, face, chosen: new Spring(0, 110, .7) };
  });
  function drawPassage(c, w, h, k) {
    c.fillStyle = css('paper'); c.fillRect(0, 0, w, h);
    const cite = page.open === null ? null : questions[page.open].citations[k];
    if (!cite) return;
    c.fillStyle = css('ink'); c.beginPath(); c.arc(64, 68, 34, 0, 7); c.fill();
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = css('paper'); c.font = font(42); c.fillText(k + 1, 64, 71);
    c.textAlign = 'left'; c.fillStyle = css('ink'); c.font = font(46); c.fillText(companies[cite.company].ticker, 116, 52);
    c.fillStyle = css('slate'); c.font = font(30, 400); c.fillText(`10-K ${years[cite.year]}`, 116, 92);
    c.fillStyle = css('steel'); for (let i = 0; i < 9; i++) if (i < 3 || i > 5) c.fillRect(32, 152 + i * 36, [322, 300, 326, 0, 0, 0, 318, 330, 190][i], 11);
    c.fillStyle = css('ink'); c.fillRect(22, 250, w - 44, 106);
    c.fillStyle = css('paper'); for (let i = 0; i < 3; i++) c.fillRect(40, 268 + i * 28, [300, 276, 170][i], 11);
  }
  // A dotted thread ties each to the drawer it came from
  const DOTS = 22;
  const dots = instanced(new THREE.SphereGeometry(.05, 10, 8), flat('accent'), DOTS * 2, false);
  scene.add(dots);

  /* ---------- Bubbles ---------- */
  const searchSigns = ['By meaning', 'By wording'].map((text, i) => new Sign(scene, text, { x: [-1.95, 1.75][i], y: DESK.h + .5, z: DESK.z, h: .5, lean: [.22, -.22][i], fill: ['paper', 'graphite'][i], ink: ['ink', 'paper'][i], most: 1.2 }));
  const wonders = new Sign(scene, '?', { x: you.x, y: 1.55, z: you.z, h: .6, most: 1.3 });
  const backed = new Sign(scene, '✓', { x: you.x, y: 1.55, z: you.z, h: .6, most: 1.3, fill: 'graphite', ink: 'paper' });
  const unproven = new Sign(scene, 'Not in the filings', { x: you.x, y: 1.55, z: you.z, h: .56, lean: .2, most: 1.6, fill: 'graphite', ink: 'paper' });

  /* ---------- View ---------- */
  const facing = () => view.turn.v + view.lookX.v;
  const wideLayout = matchMedia(MODEL_WIDE);
  function layout() {
    measure(intro, wideLayout.matches);
    const { w, h, wide, frame } = size, open = page.open !== null;
    // 15.6 units tall, more of them below eye level than above; 15.4 across the plinth.
    // The cited pages stand 4.7 to either side.
    if (wide) {
      const left = edges(open ? panel : intro).right + 28, right = w - frame * (open ? .45 : .6), top = open ? 26 : 22, bottom = h - 24;
      // The plinth's far edge may slip in below the text
      const across = open ? 11 : 13.2, scale = min((bottom - top) / 15.6, (right - left) / across);
      view.scale.t = scale; view.sx.t = left + (right - left) / 2 + (open ? 0 : (15.4 - across) / 2 * scale * .3);
      view.sy.t = (top + bottom) / 2 - .5 * scale;
    } else {
      const scale = open ? min(h / 14.4, w / 11.4) : min((h - 8) / 15.6, (w - 16) / 15.4);
      view.scale.t = scale; view.sx.t = w / 2; view.sy.t = h * .5 + (open ? .35 : -.5) * scale;
    }
    view.y.t = 5.05; view.rise.t = open ? .27 : .3;
  }

  /* ---------- What happens when ---------- */
  const pulled = new Set(); // drawers someone left open
  let asked = null, askedAt = 0, hovered = null, peeking = null, taught = false, shut = 0;
  function change() {
    askedAt = clock.time; asked = page.open === null ? null : questions[page.open];
    pulled.clear(); hovered = null; view.offset = 0;
    if (asked) {
      taught = clock.begun = true;
      // The side (or the corner between two) that holds the answer turns to the front
      const sides = [...new Set(asked.citations.map((cite) => cite.company))];
      const middle = sides.length ? sides.reduce((sum, c) => sum + c, 0) / sides.length : 0;
      view.turn.t = wrapTo(.12, view.turn.v);
      spin.t = sides.length ? wrapTo(-middle * TURN, spin.v) : wrapTo(0, spin.v) + PI * 2; // no proof anywhere: it goes all the way round
      ladders.forEach((ladder, i) => { ladder.lap = 0; ladder.at.t = wrapTo((sides.length === 2 ? [0, TURN] : [-TURN / 2, TURN / 2])[i], ladder.at.v); ladder.up.t = .3; });
      cites.forEach((cite) => cite.face.redraw());
      you.hop.s += 2.4;
    } else view.turn.s = 0;
    layout();
  }
  on('open', () => run.change(change));
  on('cite', () => run.change(() => {}));
  function on(type, handler) { events.addEventListener(type, handler, { signal }); }

  /** Which side faces the viewer most. */
  const front = () => ((round((facing() - spin.v) / TURN) % SIDES) + SIDES) % SIDES;
  const since = () => (clock.still ? 99 : clock.time - askedAt);
  const proof = () => !!asked?.citations.length;

  function targets(dt) {
    const t = since(), { time, still } = clock;
    // Until someone asks or opens a drawer, drawers slide out in turn to show that they do
    const beat = time - clock.quietUntil, idle = !taught && !still && !asked && hovered === null && !clock.drag && beat > 0;
    const was = peeking;
    if (!idle) peeking = null;
    else if (beat % 1.5 < 1.05) { if (peeking === null) peeking = front() * TIERS + floor(beat / 1.5) % TIERS; } else peeking = null;
    if (peeking !== null && peeking !== was) searchers[peeking % 2].hop.s += 1.2;

    const reading = asked && t > SEARCH.open && (t < SEARCH.cite + 1.5 || proof());
    const cited = asked && t > SEARCH.cite - .1 ? asked.citations.map(drawerOf) : [];
    drawers.forEach((d) => {
      const wanted = reading && asked.searched.some((s) => drawerOf(s) === d), order = (d.t + d.c) * .05;
      const which = cited.indexOf(d);
      let out = 0, hot = 0;
      if (time < shut - (TIERS - d.t) * .13 - d.c * .05) out = 1; // the opening: they all roll shut
      if (wanted && t > SEARCH.open + order) out = proof() && t > SEARCH.merge ? .16 : .8;
      if (which >= 0) { out = 1; hot = which === page.cite ? 1 : .55; }
      if (pulled.has(d.id)) out = 1;
      if (peeking === d.id) { out = .55; hot = 1; }
      if (hovered?.id === d.id) { out = max(out, .4); hot = 1; }
      d.out.t = out; d.hot.t = hot;
    });

    // Ladders: to the drawers when something is asked, otherwise on their rounds
    ladders.forEach((ladder, i) => {
      if (asked) {
        const goals = proof() ? asked.citations.map(({ year }) => year) : [3, 4], goal = tierY(goals[i % goals.length]) - 1.1;
        ladder.up.t = t > .45 || still ? max(.3, goal) : .3;
        if (!proof() && !still) ladder.at.t = wrapTo(0, spin.t) + (i ? 1 : -1) * TURN / 2 + (t < 3.2 ? (i ? -1 : 1) * smooth(t / 3.2) * PI * 2 : 0);
      } else if (!still && !ladder.lap && (ladder.wait -= dt) < 0) {
        ladder.wait = random(3.5, 6.5);
        if (random() < .45) {
          const step = (random() < .5 ? -1 : 1) * TURN, other = ladders[1 - i];
          if (abs(wrapTo(ladder.at.t + step - other.at.t, 0)) > .6) ladder.at.t += step; // never into the other one
        }
        ladder.up.t = max(.3, tierY(floor(random(0, TIERS))) - 1.1);
      }
      if (ladder.lap) { ladder.lap = max(0, ladder.lap - dt); }
    });

    const loop = still ? 2 : time % 9;
    wonders.show.t = !asked && loop > 1 && loop < 6.5 || asked && t < SEARCH.cite ? 1 : 0;
    backed.show.t = proof() && t > SEARCH.answer ? 1 : 0;
    unproven.show.t = asked && !proof() && t > SEARCH.answer ? 1 : 0;
    searchSigns.forEach((s, i) => { s.show.t = asked && t > SEARCH.open + i * .2 && t < SEARCH.merge + .2 ? 1 : 0; });
    lamp.on.t = proof() && t > SEARCH.answer ? 1 : 0;
    cites.forEach((cite, k) => { cite.chosen.t = page.cite === k ? 1 : 0; });
  }

  const spot = vec(0, 0, 0), from = vec(0, 0, 0), to = vec(0, 0, 0), bend = vec(0, 0, 0), tint = new THREE.Color();
  function pose() {
    const t = clock.still ? 0 : clock.time, s = since();
    body.rotation.y = spin.v;
    drawers.forEach((d) => {
      const r = FACE + max(-.02, d.out.v) * OUT, x = sin(d.angle), z = cos(d.angle), y = tierY(d.t), hot = clamp(d.hot.v);
      setInstance(fronts, d.id, x * (r + .08), y, z * (r + .08), 0, d.angle, 0, 1, 1, 1);
      fronts.setColorAt(d.id, tint.copy(colour.wall).lerp(colour.accent, hot));
      setInstance(trays, d.id, x * r, y, z * r, 0, d.angle, 0, 1, 1, 1);
      d.label.position.set(x * (r + .188), y + .33, z * (r + .188)); d.label.rotation.y = d.angle;
    });
    for (const mesh of [fronts, trays]) mesh.instanceMatrix.needsUpdate = true;
    fronts.instanceColor.needsUpdate = true;
    fronts.boundingSphere = trays.boundingSphere = null;

    ladders.forEach((ladder, i) => {
      const a = ladder.at.v, p = searchers[i], up = max(.3, ladder.up.v);
      ladder.group.position.copy(around(a, RAIL, 0)); ladder.group.rotation.set(-LEAN, a, 0, 'YXZ');
      const r = RAIL + .3 - up * sin(LEAN);
      crowd.stand(Object.assign(p, { ry: a + PI, lean: .05 }), i + 1, sin(a) * r, up, cos(a) * r, t, clamp(abs(ladder.up.s) * .5) * sin(t * 13) * .09);
    });
    people.forEach((p, i) => { if (i !== 1 && i !== 2) crowd.stand(p, i, p.x, p.y + .02, p.z, t); });
    crowd.update();

    // Pages: drawer to tray, tray to the one pile, and back again if they prove nothing
    const cited = asked?.citations.length ?? 0;
    for (let i = 0; i < PAGES; i++) {
      const arm = i % 2, k = floor(i / 2);
      let scale = 0, rx = 0, ry = 0;
      if (asked) {
        const d = drawerOf(asked.searched[i % asked.searched.length]);
        const p1 = clamp((s - SEARCH.open - .3 - i * .055) / .75), kept = i < KEPT;
        const p2 = kept ? clamp((s - SEARCH.merge - i * .035) / .45) : 0;
        const p4 = asked && !cited ? clamp((s - SEARCH.cite - .15 - (PAGES - i) * .05) / .7) : 0;
        const e1 = smooth(p1), e2 = smooth(p2), e4 = smooth(p4);
        from.copy(mouth(d));
        spot.set(trayX[arm], DESK.h + .04 + k * .022, DESK.z);
        to.set(pile.x, pile.y + (KEPT - i) * .022, pile.z);
        spot.lerp(to, e2); spot.y += sin(p2 * PI) * .5;
        const home = clamp(1 - e1 + e4);
        spot.lerp(from, home); spot.y += sin(home * PI) * 1.1;
        rx = home * PI / 2 * .95; ry = lerp((k * .9 % .3) - .13, spin.v + d.angle, home);
        scale = p1 > 0 && p4 < 1 ? min(1, p1 * 5, (1 - p4) * 5) : 0;
        if (i < cited) scale *= 1 - clamp((s - SEARCH.cite - i * .15) * 6); // this one stands up instead
      }
      setInstance(sheets[arm], k, spot.x, spot.y, spot.z, rx, ry, 0, scale, scale, scale);
    }
    for (const mesh of sheets) mesh.instanceMatrix.needsUpdate = true;

    cites.forEach((cite, k) => {
      const has = k < cited, rise = has ? smooth((s - SEARCH.cite - k * .15) / .75) : 0;
      cite.group.visible = rise > .001;
      const side = cited === 1 ? 1 : k ? 1 : -1, chosen = clamp(cite.chosen.v), bob = sin(t * 1.1 + k * 2) * .05;
      cite.group.position.set(lerp(0, side * ASIDE.x, rise), lerp(pile.y + .2, ASIDE.y + chosen * .12 + bob, rise), lerp(DESK.z, ASIDE.z, rise));
      cite.group.quaternion.copy(camera.quaternion);
      cite.group.scale.setScalar(max(.001, rise * (.94 + chosen * .12)));
      cite.edge.color.copy(colour.steel).lerp(colour.accent, chosen);
      // The thread
      const grown = has ? clamp((s - SEARCH.cite - .45 - k * .15) / .6) : 0;
      if (has) {
        from.copy(mouth(drawerOf(asked.citations[k]), .35)); to.set(-side * 1.06 * cite.group.scale.x, .5, 0).applyQuaternion(camera.quaternion).add(cite.group.position); // the edge towards the tower
        bend.copy(from).lerp(to, .5); bend.z += 1.1; bend.y += .5;
      }
      for (let n = 0; n < DOTS; n++) {
        const q = (n + 1) / (DOTS + 1), a = (1 - q) * (1 - q), b = 2 * q * (1 - q), size = q < grown ? .6 + chosen * .5 : 0;
        setInstance(dots, k * DOTS + n, from.x * a + bend.x * b + to.x * q * q, from.y * a + bend.y * b + to.y * q * q, from.z * a + bend.z * b + to.z * q * q, 0, 0, 0, size, size, size);
      }
    });
    dots.instanceMatrix.needsUpdate = true;

    const boost = max(1, 52 / view.scale.v);
    for (const sign of signs) {
      const k = max(0, sign.show.v) * min(boost, sign.most);
      sign.group.visible = k > .01; sign.group.scale.setScalar(k); sign.group.quaternion.copy(camera.quaternion);
    }
    lamp.bulb.material.color.copy(colour.haze).lerp(lamp.lit, clamp(lamp.on.v)); lamp.light.intensity = max(0, lamp.on.v) * 9;
  }

  /* ---------- HTML pinned to the model: names of drawers and cited pages ---------- */
  function placeLabels() {
    const d = hovered ?? (peeking === null ? null : drawers[peeking]);
    tip.style.opacity = d ? 1 : 0;
    if (d) {
      if (tip.dataset.of !== `${d.id}`) { tip.dataset.of = d.id; tip.textContent = `${companies[d.c].name}, fiscal ${years[d.t]}`; }
      const p = project(around(spin.v + d.angle, FACE + d.out.v * OUT, tierY(d.t) + TIER / 2 + .1)), half = tip.offsetWidth / 2 + 8;
      tip.style.transform = `translate(${clamp(p.x, half, size.w - half).toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
    const s = since();
    tags.forEach((tag, k) => {
      const seen = asked && k < asked.citations.length && s > SEARCH.answer ? 1 : 0;
      tag.style.opacity = seen;
      if (!seen) return;
      const { x, y, z } = cites[k].group.position, half = tag.offsetWidth / 2 + 8, p = project(spot.set(x, y - 1.42 * cites[k].group.scale.x, z));
      tag.style.transform = `translate(${clamp(p.x, half, size.w - half).toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, 0)`;
      tag.toggleAttribute('data-first', page.cite === k);
    });
  }

  /* ---------- Pointing and tapping ---------- */
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), box = new THREE.Box3(), normal = vec(0, 0, 0);
  function pick(event) {
    const r = canvas.getBoundingClientRect();
    pointer.set((event.clientX - r.left) / r.width * 2 - 1, 1 - (event.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pointer, camera);
    for (const [k, cite] of cites.entries()) if (cite.group.visible && ray.intersectObject(cite.card).length) return { cite: k };
    const hit = ray.intersectObjects([fronts, trays])[0];
    if (hit) {
      const d = drawers[hit.instanceId];
      // A drawer on the far side can only be reached past the tower, so it does not count
      if (normal.set(sin(spin.v + d.angle), 0, cos(spin.v + d.angle)).dot(ray.ray.direction) < 0) {
        const nearer = ladderUnder(hit.distance);
        return nearer ?? { drawer: d };
      }
    }
    return ladderUnder(Infinity);
  }
  function ladderUnder(limit) {
    for (const ladder of ladders) {
      const found = ray.intersectObject(ladder.group, true)[0];
      if (found && found.distance < limit) return { ladder };
      const person = searchers[ladders.indexOf(ladder)], a = ladder.at.v;
      box.min.set(sin(a) * RAIL - .4, ladder.up.v, cos(a) * RAIL - .4); box.max.set(sin(a) * RAIL + .4, ladder.up.v + 1.7, cos(a) * RAIL + .4);
      if (ray.ray.intersectBox(box, normal) && normal.distanceTo(ray.ray.origin) < limit) return { ladder, person };
    }
    return null;
  }
  function point(hit) {
    const next = hit?.drawer ?? null;
    if (next === hovered) return;
    if (next && !clock.still) searchers[next.id % 2].hop.s += 1.6;
    hovered = next; clock.quietUntil = clock.time + 5; run.invalidate();
  }
  function press(hit) {
    if (!hit) { if (asked) close(); return; } // a tap beside the tower clears the desk
    if (hit.cite !== undefined) { showCitation(hit.cite); return; }
    if (hit.ladder) {
      if (clock.still) return;
      const other = ladders[1 - ladders.indexOf(hit.ladder)];
      // Both go, or one would run into the other
      for (const ladder of [hit.ladder, other]) { ladder.at.t += PI * 2; ladder.lap = 2.5; ladder.wait = 4; }
      searchers.forEach((p) => { p.hop.s += 2.4; });
      return;
    }
    taught = true;
    if (!pulled.delete(hit.drawer.id)) {
      pulled.add(hit.drawer.id);
      // The nearer ladder brings its searcher over for a look
      if (!asked && !clock.still) {
        const goal = spin.v + hit.drawer.angle, [i, side] = [0, 1].flatMap((n) => [-1, 1].map((s) => [n, s])).sort(([n, s], [m, q]) => gap(n, s) - gap(m, q))[0];
        function gap(n, s) { return abs(wrapTo(goal + s * TURN / 2 - ladders[n].at.t, 0)); }
        const stop = wrapTo(goal + side * TURN / 2, ladders[i].at.t);
        if (abs(wrapTo(stop - ladders[1 - i].at.t, 0)) > .6) ladders[i].at.t = stop;
        ladders[i].up.t = max(.3, tierY(hit.drawer.t) - 1.1); ladders[i].wait = 5;
      }
    }
    run.invalidate();
  }

  /* ---------- Opening: every drawer stands open, then they roll shut ---------- */
  function enter() {
    if (!clock.still && !tower.drawn()) { shut = 1.7; drawers.forEach((d) => { d.out.v = d.out.t = 1; }); }
    if (page.open !== null) change();
  }

  const run = runStage(studio, tower, {
    isOpen: () => page.open !== null,
    resting: () => hovered === null, // the slow turn pauses while someone is choosing a drawer
    layout, targets, pose, labels: placeLabels, pick, point, press, enter,
  });
  return true;
}
