// The RFP building: a four-storey tender, drawn entirely in code with three.js.
// Loaded on demand by components/rfp/building-slide.tsx, when a visitor gets
// close to it. The slide owns the state (`page`); this file only draws it, and
// calls back into the slide when someone taps the model.
//
// It is the building from the app's own landing page, repainted as an architect's
// card model: every colour is one of the site's theme tokens or a mix of two, so
// it stays monochrome like the rest of karankh.tech. Scope a bid left out is
// hatched, the way a drawing marks work that is not in the contract. The one
// colour is the flag on the last beam, in the site's status green.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bids as BIDS, money, rankBids, rfis as RFIS, scope as SCOPE } from '@/app/data/rfp';
import { BADGE, panelSpot } from '@/lib/rfp/tour';
import { runStage } from '@/lib/scene/run';
import { clamp, dice, lerp, openStudio, smooth, vec } from '@/lib/scene/studio';
import { MODEL_WIDE } from '@/lib/scene/wide';

const { sin, cos, PI, min, max, abs, hypot, atan2 } = Math;

export async function buildScene(tour) {
  const studio = await openStudio(tour);
  if (!studio) return false;
  const {
    colour, paint, flat, contact, hatched, mergePainted, Kit, shadowed, contactSheet, instanced,
    drawing, css, font, label, Spring, signs, Sign, crowdOf, setInstance,
    scene, camera, view, project, size, measure, edges, clock,
  } = studio;
  const { canvas, intro, panel, signal, events, levels, leaders, tags, page, openFloor, toggleScope, onBeamLanded } = tour;
  const ranking = () => rankBids(page.added);
  const on = (target, type, handler) => target.addEventListener(type, handler, { signal });
  const random = dice();

  /* ---------- Measures (1 unit is roughly 1 metre) ---------- */
  const W = 8.4, D = 7.2;            // floor plate
  const STOREY = 3, SLAB = .3, ROOM = STOREY - SLAB;
  const SLIDE = [6.3, 6.3, 6.3, 3];  // how far each drawer comes out
  const LIFT = 3.3;                  // how far the floors above rise
  const PLINTH = 9.3, ROAD = 8.1;
  const CRANE = { x: -6.3, z: 2.4, jib: 13.7 };
  const HOIST = { x: 5.05, z: -2.2 };
  const BEST_ANGLE = [.66, .6, .33, .62];
  const floorY = (i) => SLAB + i * STOREY;

  /* ---------- Floors ---------- */
  const floors = [0, 1, 2, 3].map(() => {
    const group = new THREE.Group();
    const edge = new THREE.MeshStandardMaterial({ roughness: .8 });
    const slab = shadowed(new THREE.Mesh(new RoundedBoxGeometry(W + .3, SLAB, D + .3, 2, .07), edge));
    slab.position.y = -SLAB / 2;
    group.add(slab);
    scene.add(group);
    return {
      group, edge, kit: new Kit(),
      lift: new Spring(0, 70, .62), out: new Spring(0, 46, .68), nudge: new Spring(0, 120, .5), hot: new Spring(0, 120, 1), drop: new Spring(0, 46, .84), landed: true,
    };
  });
  floors.forEach(({ kit }, i) => {
    if (i === 3) return;
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box(.28, ROOM, .28, x * (W / 2 - .14), 0, z * (D / 2 - .14), 'wall', { r: .03 });
    kit.box(W - .1, .02, D - .1, 0, 0, 0, ['boards', 'carpet', 'site'][i], { r: 0 });
    kit.shade(W - .7, .1, 0, -D / 2 + .1, { y: .024, blur: .5, a: .3 }).shade(.1, D - .7, -W / 2 + .1, 0, { y: .024, blur: .5, a: .3 });
  });

  /* Ground: the plan room */
  const plan = (() => {
    const { kit, group } = floors[0];
    // Pigeonhole shelves full of document rolls
    const x0 = -3.55, cell = .82, cols = 7, z = -2.98, depth = .72;
    kit.box(cols * cell + .1, .1, depth, x0 + cols * cell / 2, .02, z, 'wall');
    for (let r = 0; r <= 3; r++) kit.box(cols * cell + .1, .06, depth, x0 + cols * cell / 2, .12 + r * .7, z, 'wall', { r: .015 });
    for (let c = 0; c <= cols; c++) kit.box(.06, 2.16, depth, x0 + c * cell, .1, z, 'wall', { r: .015 });
    kit.box(cols * cell, 2.1, .04, x0 + cols * cell / 2, .12, z - depth / 2 + .03, 'haze', { r: 0 });
    const rollColours = ['paper', 'paper', 'pale', 'paper', 'accent', 'haze', 'paper', 'pale'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < cols; c++) {
      if ((r * 7 + c) % 6 === 4) { // a few cells hold binders instead
        for (let b = 0; b < 5; b++) kit.box(.11, .46 + random(0, .08), .5, x0 + c * cell + .16 + b * .125, .18 + r * .7, z + .06, ['graphite', 'haze', 'accent', 'trim', 'slate'][(b + c) % 5], { r: .012 });
        continue;
      }
      const n = 4 + Math.floor(random(0, 4)), rad = .1;
      for (let k = 0; k < n; k++) {
        const row = k < 3 ? 0 : k < 5 ? 1 : 2, col = k < 3 ? k : k < 5 ? k - 2.5 : k - 5 + 1;
        const px = x0 + c * cell + .19 + col * .215, py = .28 + r * .7 + row * .178, reach = random(-.02, .12);
        kit.can(rad, rad, .66, px, py, z + reach, rollColours[Math.floor(random(0, 8))], { rx: PI / 2, sides: 12, centre: true });
        kit.can(rad * .5, rad * .5, .01, px, py, z + reach + .333, 'slate', { rx: PI / 2, sides: 10, centre: true });
      }
    }
    kit.shade(cols * cell, depth, x0 + cols * cell / 2, z, { y: .026, blur: .3 });
    // Drawing table
    const t = { x: .15, z: .55, w: 4.5, d: 2.5, h: .92 };
    kit.box(t.w, .09, t.d, t.x, t.h - .09, t.z, 'wood', { r: .03 });
    for (const s of [-1, 1]) {
      const lx = t.x + s * (t.w / 2 - .55);
      for (const q of [-1, 1]) kit.bar(vec(lx, .82, t.z + q * .3), vec(lx, .03, t.z + q * .85), .09, 'slate');
      kit.box(.1, .08, 1.3, lx, .3, t.z, 'slate').box(.14, .08, 1.7, lx, .76, t.z, 'slate');
    }
    kit.box(t.w - 1.1, .07, .07, t.x, .34, t.z, 'slate').shade(t.w - .3, t.d - .4, t.x, t.z, { y: .026, blur: .5, a: .36 });
    // The RFP itself, a mug, a scale rule, pencils
    kit.box(.68, .04, .9, 1.95, t.h, 1.12, 'graphite', { ry: -.18, r: .012 }).box(.64, .22, .84, 1.96, t.h + .03, 1.12, 'paper', { ry: -.18, r: .01 }).box(.68, .04, .9, 1.95, t.h + .24, 1.12, 'graphite', { ry: -.18, r: .012 }).box(.06, .26, .9, 1.625, t.h + .01, 1.06, 'graphite', { ry: -.18, r: .012 }).shade(.6, .8, 1.95, 1.15, { y: t.h + .004, blur: .1 });
    kit.can(.085, .075, .19, -1.86, t.h, 1.35, 'accent').can(.07, .07, .01, -1.86, t.h + .185, 1.35, 'ink').box(.03, .1, .05, -1.96, t.h + .04, 1.35, 'accent').shade(.14, .14, -1.86, 1.35, { y: t.h + .004, blur: .08 });
    kit.box(1.05, .035, .1, -.75, t.h, 1.6, 'pale', { ry: .06, r: .01 });
    for (let i = 0; i < 3; i++) kit.can(.016, .016, .42, .45 + i * .1, t.h + .016, 1.58 + i * .02, ['accent', 'slate', 'foliage'][i], { rz: PI / 2, ry: .3 + i * .22, sides: 6, centre: true });
    // Task lamp
    kit.can(.17, .2, .05, -1.85, t.h, -.4, 'slate').bar(vec(-1.85, t.h, -.4), vec(-2.3, 1.62, -.5), .045, 'slate').bar(vec(-2.3, 1.62, -.5), vec(-1.95, 2.2, -.3), .045, 'slate');
    kit.can(.08, .27, .27, -1.88, 1.95, -.26, 'accent', { rz: .3 }).can(.23, .23, .02, -1.86, 1.935, -.26, 'lamp', { rz: .3, glows: true });
    // Plan chest with one drawer left open
    kit.box(1.0, .1, 2.1, -3.45, .02, .75, 'slate').box(1.0, .92, 2.1, -3.45, .1, .75, 'haze', { r: .03 }).shade(1.1, 2.1, -3.4, .75, { y: .026, blur: .3 });
    for (let i = 0; i < 5; i++) {
      const open = i === 3 ? .42 : 0;
      kit.box(open + .03, .14, 1.98, -2.95 + open / 2, .15 + i * .17, .75, 'wall', { r: .012 });
      if (open) kit.box(open - .06, .02, 1.84, -2.94 + open / 2, .15 + i * .17 + .13, .75, 'paper', { r: 0 });
      for (const s of [-.5, .5]) kit.box(.04, .035, .26, -2.92 + open, .2 + i * .17, .75 + s, 'slate', { r: .01 });
    }
    kit.pot(-3.5, 1.45, .62, 1.02);
    for (let i = 0; i < 4; i++) kit.box(.62, .02, .85, -3.45, 1.02 + i * .022, .35, i % 2 ? 'pale' : 'paper', { ry: i * .07 - .1, r: 0 });
    // Plotter printing a sheet
    kit.box(1.7, .3, .42, 3.05, .78, -2.4, 'wall', { r: .06 }).box(1.7, .06, .46, 3.05, 1.06, -2.4, 'slate', { r: .02 }).box(.3, .1, .3, 3.7, 1.1, -2.4, 'slate', { r: .02 });
    for (const s of [-.7, .7]) kit.box(.08, .78, .1, 3.05 + s, .02, -2.4, 'slate').box(.1, .06, .7, 3.05 + s, .02, -2.4, 'slate');
    kit.box(1.25, .66, .012, 3.05, .2, -2.13, 'paper', { rx: -.12, r: 0 }).box(.9, .02, .014, 3.05, .62, -2.155, 'accent', { rx: -.12, r: 0 }).box(.6, .02, .014, 2.9, .5, -2.14, 'accent', { rx: -.12, r: 0 });
    kit.shade(1.7, .6, 3.05, -2.35, { y: .026, blur: .25 });
    // Bin of rolls, stool
    kit.can(.24, .2, .55, 3.35, .02, .2, 'slate', { sides: 18 }).shade(.45, .45, 3.35, .2, { y: .026 });
    for (let i = 0; i < 5; i++) kit.can(.055, .055, .95, 3.35 + cos(i * 1.3) * .1, .1, .2 + sin(i * 1.3) * .1, ['paper', 'pale', 'paper', 'accent', 'paper'][i], { rz: -cos(i * 1.3) * .16, rx: sin(i * 1.3) * .16, sides: 10 });
    kit.can(.24, .24, .07, 1.15, .62, 2.35, 'accent').can(.035, .035, .6, 1.15, .04, 2.35, 'slate').can(.22, .24, .04, 1.15, .02, 2.35, 'slate').shade(.4, .4, 1.15, 2.35, { y: .026 });

    const cover = label('RFP', .56, .3, 'paper', { size: .86 });
    cover.rotation.set(-PI / 2, 0, -.18); cover.position.set(1.96, t.h + .286, 1.12); group.add(cover);

    // Blueprint: a strip that unrolls from the middle, its loose ends still curled
    const sheet = drawing(1536, 960, drawPlan);
    const length = 3.3, width = 2.05, steps = 90;
    const geometry = new THREE.PlaneGeometry(1, 1, steps, 1);
    const position = geometry.attributes.position, uv = geometry.attributes.uv;
    function unroll(amount) {
      const flatHalf = length / 2 * clamp(amount, .16, .97), radius = .055 + .075 * (1 - clamp(amount));
      for (let i = 0; i <= steps; i++) {
        const s = (i / steps - .5) * length, over = max(0, abs(s) - flatHalf), turn = over / radius;
        const r = radius * (1 - .016 * turn), side = Math.sign(s);
        const x = side * (min(abs(s), flatHalf) + r * sin(turn)), y = radius - r * cos(turn) + .008;
        for (const row of [0, 1]) { position.setXYZ(row * (steps + 1) + i, x, y, (row - .5) * width); uv.setXY(row * (steps + 1) + i, s / length + .5, 1 - row); }
      }
      position.needsUpdate = true; geometry.computeVertexNormals();
    }
    const paper = shadowed(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: sheet.texture, side: THREE.DoubleSide, roughness: .9 })));
    paper.frustumCulled = false;
    paper.position.set(-.1, t.h, t.z + .02);
    group.add(paper);
    // Reading light that travels over the sheet
    const reader = new THREE.Mesh(new THREE.BoxGeometry(.035, .02, width - .1), new THREE.MeshBasicMaterial({ toneMapped: false }));
    reader.position.set(0, t.h + .05, t.z + .02); group.add(reader);
    return { unroll, reader, spread: new Spring(.35, 26, .6), top: t.h };
  })();

  function drawPlan(c, w, h) {
    c.fillStyle = css('accent'); c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = css('paper');
    c.globalAlpha = .14; c.lineWidth = 2;
    for (let x = 0; x < w; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.globalAlpha = 1;
    c.lineWidth = 4; c.strokeRect(30, 30, w - 60, h - 60);
    c.lineWidth = 13; c.strokeRect(190, 170, 980, 600);
    c.lineWidth = 9; c.beginPath();
    for (const [a, b, x, y] of [[520, 170, 520, 380], [520, 480, 520, 770], [190, 480, 400, 480], [850, 170, 850, 470], [850, 580, 850, 770], [850, 470, 1040, 470], [1140, 470, 1170, 470]]) { c.moveTo(a, b); c.lineTo(x, y); }
    c.stroke();
    c.lineWidth = 4;
    for (const [x, y, a, b] of [[520, 380, 0, PI / 2], [400, 480, -PI / 2, 0], [850, 580, PI, PI * 1.5], [1040, 470, 0, PI / 2]]) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, 100, a, b); c.closePath(); c.stroke(); }
    for (let i = 0; i < 9; i++) c.strokeRect(570 + i * 26, 196, 26, 120); // stair
    c.strokeRect(250, 560, 190, 130); c.strokeRect(930, 580, 170, 100);  // desks
    for (const x of [190, 520, 850, 1170]) { c.setLineDash([26, 10, 6, 10]); c.beginPath(); c.moveTo(x, 116); c.lineTo(x, 820); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(x, 90, 26, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(190, 850); c.lineTo(1170, 850); c.stroke();
    for (const x of [190, 520, 850, 1170]) { c.beginPath(); c.moveTo(x - 14, 864); c.lineTo(x + 14, 836); c.stroke(); }
    c.strokeRect(1240, 170, 230, 720); c.strokeRect(1240, 760, 230, 130);
    c.font = font(46); c.fillText('Level 2', 1262, 842);
    c.lineWidth = 7; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(1264, 215 + i * 42); c.lineTo(1264 + [180, 150, 170, 90][i % 4], 215 + i * 42); c.stroke(); }
  }

  /* 1st floor: the meeting room */
  const TABLE = { x: -.35, z: .7, w: 4.4, d: 1.75, h: .86 };
  const seats = [{ x: -3.0, z: .7, ry: PI / 2 }, { x: -1.45, z: -.57, ry: 0 }, { x: .35, z: -.57, ry: 0 }]; // Keystone, Northline, Harbor
  const HOST = { x: 2.75, z: .1, ry: -PI / 2 + .25 };
  let answers = 0; // questions ticked off on the screen
  const meeting = (() => {
    const { kit, group } = floors[1];
    kit.box(6.3, .022, 3.9, -.35, .021, .7, 'paper', { r: 0 }).box(6.0, .012, 3.6, -.35, .036, .7, 'haze', { r: 0 });
    kit.box(TABLE.w, .1, TABLE.d, TABLE.x, TABLE.h - .1, TABLE.z, 'wall', { r: .05, smooth: 2 });
    for (const s of [-1, 1]) kit.box(.12, .72, 1.0, TABLE.x + s * 1.45, .05, TABLE.z, 'slate', { r: .03 }).box(.4, .05, 1.2, TABLE.x + s * 1.45, .04, TABLE.z, 'slate', { r: .02 });
    kit.shade(TABLE.w - .2, TABLE.d - .2, TABLE.x, TABLE.z, { y: .046, blur: .5, a: .34 });
    const chair = (x, z, ry) => {
      const c = cos(ry), s = sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
      const [bx, bz] = at(0, -.3);
      kit.box(.58, .08, .56, x, .46, z, 'accent', { ry, r: .035 }).box(.56, .62, .07, bx, .56, bz, 'accent', { ry, rx: -.1, r: .03 });
      for (const [dx, dz] of [[-.22, -.2], [.22, -.2], [-.22, .2], [.22, .2]]) { const [lx, lz] = at(dx, dz); kit.can(.022, .022, .44, lx, .03, lz, 'slate', { sides: 6 }); }
      kit.shade(.5, .5, x, z, { y: .047, blur: .2, a: .3 });
    };
    seats.forEach((s) => chair(s.x, s.z, s.ry));
    chair(-1.45, 2.07, PI + .2); chair(.35, 2.13, PI - .35); chair(2.0, .85, -PI / 2);
    // Laptops, mugs, a jug
    for (const [x, z, ry] of [[-2.2, .45, PI / 2], [.75, .1, 0]]) {
      kit.box(.44, .025, .3, x, TABLE.h, z, 'steel', { ry, r: .01 });
      const fx = x + sin(ry) * .16, fz = z + cos(ry) * .16;
      kit.box(.44, .3, .02, fx, TABLE.h + .02, fz, 'steel', { ry, rx: .22, r: .008 });
    }
    for (const [x, z, name] of [[-1.95, 1.05, 'accent'], [-.75, .05, 'foliage'], [1.35, .45, 'slate']]) kit.can(.06, .055, .13, x, TABLE.h, z, name).shade(.1, .1, x, z, { y: TABLE.h + .004, blur: .06 });
    kit.can(.09, .11, .26, -.35, TABLE.h, .97, 'pale').shade(.2, .2, -.35, .97, { y: TABLE.h + .004, blur: .08 });
    // Credenza, plants, floor lamp, coat stand
    kit.box(.62, .62, 2.3, -3.6, .1, -1.6, 'wood', { r: .03 }).box(.5, .08, 2.1, -3.6, .02, -1.6, 'slate').shade(.6, 2.3, -3.55, -1.6, { y: .026, blur: .25 });
    for (let i = 0; i < 3; i++) kit.box(.02, .5, .7, -3.28, .16, -2.35 + i * .75, 'wall', { r: 0 }).box(.03, .14, .03, -3.26, .36, -2.1 + i * .75, 'slate', { r: 0 });
    kit.pot(-3.6, -2.3, .5, .72).can(.1, .12, .3, -3.6, .72, -1.2, 'steel').can(.045, .045, .09, -3.55, .72, -.9, 'wall').can(.045, .045, .09, -3.62, .72, -.78, 'wall');
    kit.can(.2, .22, .04, 3.55, .02, -2.95, 'slate').can(.022, .022, 1.75, 3.55, .04, -2.95, 'slate', { sides: 8 }).can(.17, .3, .36, 3.55, 1.72, -2.95, 'wall').can(.27, .27, .02, 3.55, 1.715, -2.95, 'lamp', { glows: true }).can(.15, .15, .02, 3.55, 2.075, -2.95, 'lamp', { glows: true }).shade(.4, .4, 3.55, -2.95, { y: .026 });
    kit.pot(-3.55, 2.9, .85, .02).pot(2.55, -3.05, .7, .02);
    // Screen listing the questions
    kit.box(2.9, 1.62, .08, -.45, .92, -3.3, 'slate', { r: .03 });
    const board = drawing(1120, 600, (c, w, h) => {
      c.fillStyle = css('screen'); c.fillRect(0, 0, w, h);
      c.fillStyle = css('ink'); c.textBaseline = 'middle';
      RFIS.forEach(({ q }, i) => {
        const y = 120 + i * 180, done = i < answers;
        c.font = font(66, 600); c.fillText(q, 170, y + 4);
        c.lineWidth = 14; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle;
        c.beginPath(); c.arc(90, y, 42, 0, 7); if (!done) c.stroke();
        else { c.fill(); c.strokeStyle = css('screen'); c.beginPath(); c.moveTo(70, y + 2); c.lineTo(85, y + 17); c.lineTo(112, y - 14); c.stroke(); }
      });
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.76, 1.48), new THREE.MeshBasicMaterial({ map: board.texture, toneMapped: false }));
    face.position.set(-.45, 1.73, -3.255); group.add(face);
    // Paper planes carry each answer to every bidder, who files it on a pile
    const dart = new THREE.BufferGeometry();
    const nose = [0, 0, .3], tail = [0, .02, -.24], keel = [0, -.12, -.24], left = [-.2, .06, -.24], right = [.2, .06, -.24];
    dart.setAttribute('position', new THREE.Float32BufferAttribute([nose, left, tail, nose, tail, right, nose, tail, keel].flat(), 3));
    dart.computeVertexNormals();
    const planes = instanced(dart, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }), 3);
    const piles = instanced(new RoundedBoxGeometry(.34, .035, .44, 1, .008), new THREE.MeshStandardMaterial({ roughness: .9 }), 9);
    scene.add(planes, piles);
    return { board, planes, piles, since: 0 };
  })();
  const pileSpots = [[-2.2, .87], [-1.5, .17], [.15, .17]];

  /* 2nd floor: the tally */
  const COUNTER = { z: -.05, h: .72, w: 7.1, d: 2.0 };
  const stackX = [-2.3, 0, 2.3], CRATE = 1.24, BASE = .52, LEFT_OUT_Z = 2.3;
  const tally = (() => {
    const { kit, group } = floors[2];
    kit.box(COUNTER.w, .12, COUNTER.d, 0, COUNTER.h - .12, COUNTER.z, 'wood', { r: .04 });
    for (const s of [-1, 1]) kit.box(.16, .6, 1.6, s * 3.1, .02, COUNTER.z, 'slate', { r: .03 });
    kit.box(6.1, .1, .12, 0, .3, COUNTER.z, 'slate').shade(COUNTER.w - .3, COUNTER.d - .2, 0, COUNTER.z, { y: .026, blur: .5, a: .36 });
    stackX.forEach((x) => {
      kit.box(CRATE + .1, BASE, CRATE + .1, x, COUNTER.h, COUNTER.z, 'trim', { r: .04 }).shade(CRATE + .1, CRATE + .1, x, COUNTER.z, { y: COUNTER.h + .004, blur: .16 });
      // Pallet for whatever the bid left out
      for (const s of [-.5, 0, .5]) kit.box(.12, .07, 1.2, x + s, .02, LEFT_OUT_Z, 'wood', { r: .01 });
      for (let k = 0; k < 5; k++) kit.box(1.32, .035, .2, x, .09, LEFT_OUT_Z - .52 + k * .26, 'boards', { r: .01 });
      kit.shade(1.3, 1.25, x, LEFT_OUT_Z, { y: .026, blur: .22, a: .34 });
      const first = label('First $1M', 1.2, .3, 'mark', { size: .72 }); first.position.set(x, COUNTER.h + .2, COUNTER.z + CRATE / 2 + .056); group.add(first);
      // A torn edge, the usual sign for a shortened axis
      for (let k = 0; k < 8; k++) kit.bar(vec(x - .67 + k * .1675, COUNTER.h + .40 + (k % 2) * .06, COUNTER.z + CRATE / 2 + .052), vec(x - .67 + (k + 1) * .1675, COUNTER.h + .40 + ((k + 1) % 2) * .06, COUNTER.z + CRATE / 2 + .052), .022, 'mark');
    });
    // Shelves of binders, planter, ladder, calculator
    kit.box(2.6, .07, .42, -2.55, 1.15, -3.2, 'wall').box(2.6, .07, .42, -2.55, 1.85, -3.2, 'wall').box(2.6, .07, .42, 2.55, 1.15, -3.2, 'wall').box(2.6, .07, .42, 2.55, 1.85, -3.2, 'wall');
    for (const bx of [-3.75, 1.35]) for (const y of [1.22, 1.92]) for (let i = 0; i < 17; i++) {
      if ((i * 5 + bx * 4 + y * 10 | 0) % 7 === 0) continue;
      kit.box(.115, .4 + random(0, .12), .3, bx + .1 + i * .14, y, -3.2, ['accent', 'haze', 'graphite', 'paper', 'pale', 'slate', 'haze'][Math.floor(random(0, 7))], { r: .012 });
    }
    kit.box(1.5, .82, .5, 2.75, .02, -3.05, 'wall', { r: .03 }).box(1.5, .82, .5, -2.75, .02, -3.05, 'wall', { r: .03 }).shade(1.5, .5, 2.75, -3.05, { y: .026 }).shade(1.5, .5, -2.75, -3.05, { y: .026 });
    kit.pot(0, -3.1, .8, .02);
    kit.box(.3, .05, .4, 3.35, COUNTER.h, .2, 'slate', { ry: -.2, r: .015 }).box(.22, .02, .09, 3.33, COUNTER.h + .045, .08, 'lawn', { ry: -.2, r: 0 });
    for (let i = 0; i < 9; i++) kit.box(.05, .02, .045, 3.29 + (i % 3) * .07, COUNTER.h + .045, .19 + Math.floor(i / 3) * .065, 'paper', { ry: -.2, r: 0 });
    for (const s of [-.24, .24]) kit.bar(vec(-3.75, .02, -1.2 + s), vec(-3.95, 2.35, -1.2 + s * .8), .055, 'steel');
    for (let i = 1; i < 8; i++) kit.bar(vec(-3.75 - i * .025, i * .29, -1.44), vec(-3.75 - i * .025, i * .29, -.96), .04, 'steel');

    // Neutral courses of $50,000, plus whatever is left over at the top
    const courses = BIDS.map(({ bid }) => { const out = []; for (let rest = (bid - 1e6) / 1000; rest > 0; rest -= 50) out.push(min(50, rest)); return out; });
    const count = courses.flat().length;
    const blocks = instanced(new RoundedBoxGeometry(CRATE, 1, CRATE, 2, .07), new THREE.MeshStandardMaterial({ roughness: .85 }), count);
    scene.add(blocks);
    // Hatched blocks: scope a bid left out
    const extras = BIDS.flatMap((bid, b) => bid.out.map((key, i) => {
      const mesh = shadowed(new THREE.Mesh(new RoundedBoxGeometry(CRATE, 1, CRATE, 2, .07), hatched));
      const text = label(SCOPE[key].name, 1.14, .3, 'ink', { size: .7, plate: true });
      group.add(mesh, text);
      return { bid: b, key, mesh, text, cost: SCOPE[key].cost / 1000, moved: new Spring(0, [58, 38, 26][i], .72), side: new Spring(0, 120, .4) };
    }));
    return { courses, blocks, extras, scale: new Spring(.0041, 60, .55), lead: BIDS.map(() => new Spring(0, 60, 1)), tops: [0, 0, 0] };
  })();

  /* Roof: the garden, one beam short of finished */
  const FRAME = { x: .2, z: .1, w: 4.2, d: 2.7, h: 1.95 };
  {
    const { kit } = floors[3];
    for (const s of [-1, 1]) kit.box(W + .3, .34, .16, 0, 0, s * (D / 2 + .07), 'wall', { r: .04 }).box(.16, .34, D + .3, s * (W / 2 + .07), 0, 0, 'wall', { r: .04 });
    kit.box(W, .03, D, 0, 0, 0, 'lawn', { r: 0 });
    for (let i = 0; i < 12; i++) kit.box(5.4, .06, .28, FRAME.x, .02, -1.65 + i * .32, 'boards', { r: .012 });
    // Steel frame, missing its front beam
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box(.16, FRAME.h - .16, .16, FRAME.x + x * (FRAME.w / 2 - .08), .08, FRAME.z + z * (FRAME.d / 2), 'steel', { r: .02 }).box(.34, .05, .34, FRAME.x + x * (FRAME.w / 2 - .08), .08, FRAME.z + z * (FRAME.d / 2), 'slate', { r: .012 });
    kit.box(FRAME.w, .2, .16, FRAME.x, FRAME.h - .2, FRAME.z - FRAME.d / 2, 'steel', { r: .02 });
    for (const x of [-1, 1]) kit.box(.16, .2, FRAME.d - .1, FRAME.x + x * (FRAME.w / 2 - .08), FRAME.h - .2, FRAME.z, 'steel', { r: .02 });
    for (let i = 0; i < 7; i++) kit.box(.09, .12, FRAME.d - .5, FRAME.x - 1.5 + i * .5, FRAME.h - .02, FRAME.z - .14, 'wall', { r: .015 });
    // Planters
    const planter = (x, z, w, d) => {
      kit.box(w, .42, d, x, .02, z, 'wall', { r: .05 }).box(w - .14, .04, d - .14, x, .41, z, 'slate', { r: 0 }).shade(w, d, x, z, { y: .035, blur: .22 });
      const along = max(w, d), n = Math.round(along / .4);
      for (let i = 0; i < n; i++) { const o = -along / 2 + .28 + i * (along - .56) / max(1, n - 1), r = random(.2, .3); kit.ball(r, x + (w > d ? o : random(-.06, .06)), .5 + r * .3, z + (w > d ? random(-.06, .06) : o), i % 3 === 1 ? 'lawn' : 'foliage', { sides: 12, rings: 8 }); }
    };
    planter(-3.6, -.6, .8, 4.2); planter(.1, -3.05, 5.4, .75); planter(3.75, -1.2, .7, 2.6);
    kit.tree(-3.5, .4, 2.55, 1.9).tree(3.55, .03, -3.0, 2.1).tree(-3.55, .4, -2.9, 1.8);
    kit.box(.85, .4, .85, -3.5, .02, 2.55, 'wall', { r: .05 }).shade(.85, .85, -3.5, 2.55, { y: .035 });
    // Table, benches, solar panels
    kit.box(1.7, .07, .75, FRAME.x, .62, FRAME.z - .25, 'wood', { r: .02 }).box(.1, .56, .5, FRAME.x - .6, .07, FRAME.z - .25, 'slate').box(.1, .56, .5, FRAME.x + .6, .07, FRAME.z - .25, 'slate').shade(1.6, .7, FRAME.x, FRAME.z - .25, { y: .085 });
    for (const s of [-1, 1]) kit.box(1.6, .06, .3, FRAME.x, .38, FRAME.z - .25 + s * .72, 'wood', { r: .02 }).box(.08, .32, .24, FRAME.x - .6, .07, FRAME.z - .25 + s * .72, 'slate').box(.08, .32, .24, FRAME.x + .6, .07, FRAME.z - .25 + s * .72, 'slate').shade(1.5, .24, FRAME.x, FRAME.z - .25 + s * .72, { y: .085, blur: .14 });
    // Lights strung on poles
    const poles = [vec(-4, 1.75, 3.4), vec(0, 1.75, 3.42), vec(4, 1.75, 3.4), vec(4.02, 1.75, .3)];
    poles.forEach((p) => kit.can(.025, .025, p.y - .3, p.x, .3, p.z, 'slate', { sides: 6 }));
    for (let i = 0; i < 3; i++) {
      let before = poles[i];
      for (let k = 1; k <= 8; k++) {
        const p = poles[i].clone().lerp(poles[i + 1], k / 8); p.y -= .42 * 4 * (k / 8) * (1 - k / 8);
        kit.bar(before, p, .014, 'slate'); if (k < 8) kit.ball(.055, p.x, p.y - .05, p.z, 'lamp', { glows: true, sides: 8, rings: 6 });
        before = p;
      }
    }
  }

  floors.forEach((f) => f.kit.addTo(f.group));

  /* The last beam, with the evergreen builders tie to it when a building tops out */
  const beam = (() => {
    const kit = new Kit(), group = new THREE.Group();
    kit.box(FRAME.w + .1, .3, .2, 0, 0, 0, 'accent', { r: .025 });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) kit.can(.03, .03, .02, s * (FRAME.w / 2 - .12), .08 + i * .13, .1, 'steel', { rx: PI / 2, sides: 8 });
    kit.can(.05, .05, .2, -.95, .3, 0, 'wood', { sides: 8 });
    for (let i = 0; i < 3; i++) kit.can(.02, .33 - i * .08, .42, -.95, .4 + i * .23, 0, i % 2 ? 'lawn' : 'foliage', { sides: 14 });
    kit.can(.018, .018, .95, .95, .3, 0, 'steel', { sides: 6 }).ball(.035, .95, 1.27, 0, 'steel', { sides: 8, rings: 6 });
    kit.addTo(group);
    const flag = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(.62, .36, 10, 1), flat('status').clone()));
    flag.material.side = THREE.DoubleSide; flag.position.set(1.28, 1.04, 0);
    const name = label('Harbor & Sons', 2.5, .28, 'paper', { size: .8 }), back = name.clone();
    name.position.set(0, .15, .104); back.position.set(0, .15, -.104); back.rotation.y = PI;
    group.add(flag, name, back); scene.add(group);
    return { group, flag, base: flag.geometry.attributes.position.array.slice(), down: 0, landed: false };
  })();

  /* ---------- Tower crane: its upper half climbs when the roof lifts ---------- */
  const crane = (() => {
    const lattice = (kit, half, y0, y1, name) => {
      const steps = Math.round((y1 - y0) / (half * 2.1)), h = (y1 - y0) / steps, corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [x * half, z * half]);
      corner.forEach(([x, z]) => kit.box(.09, y1 - y0, .09, x, y0, z, name, { r: 0 }));
      for (let i = 0; i < steps; i++) corner.forEach(([x, z], k) => {
        const [x2, z2] = corner[(k + 1) % 4], y = y0 + i * h, flip = (i + k) % 2;
        kit.bar(vec(x, y + (flip ? h : 0), z), vec(x2, y + (flip ? 0 : h), z2), .05, name);
      });
    };
    const base = new Kit(), lower = new THREE.Group();
    base.box(1.7, .3, 1.7, 0, 0, 0, 'trim', { r: .05 }).box(1.1, .2, 1.1, 0, .3, 0, 'steel').shade(1.7, 1.7, 0, 0, { blur: .4 });
    lattice(base, .36, .4, 9.2, 'accent');
    base.addTo(lower); lower.position.set(CRANE.x, 0, CRANE.z);
    const inner = new Kit(), upper = new THREE.Group();
    lattice(inner, .27, -9.7, 0, 'accent');
    inner.can(.5, .5, .16, 0, -.05, 0, 'slate'); inner.addTo(upper);
    const top = new Kit(), jib = new THREE.Group(), reach = 8.6;
    top.box(.66, .72, .62, .1, .14, .62, 'wall', { r: .06 }).box(.5, .34, .03, .16, .44, .93, 'graphite', { r: 0 }).box(.03, .34, .46, .43, .44, .62, 'graphite', { r: 0 });
    for (const z of [-.24, .24]) top.bar(vec(-2.7, .2, z), vec(reach, .2, z), .075, 'accent');
    top.bar(vec(.3, .72, 0), vec(reach - .1, .62, 0), .075, 'accent');
    for (let i = 0; i < 14; i++) { const a = .3 + i * .59, b = a + .295; for (const z of [-.24, .24]) top.bar(vec(a, .2, z), vec(b, .7, 0), .04, 'accent').bar(vec(b, .7, 0), vec(a + .59, .2, z), .04, 'accent'); }
    for (const z of [-.24, .24]) top.bar(vec(-.2, .15, z), vec(0, 1.5, 0), .075, 'accent').bar(vec(.2, .15, z), vec(0, 1.5, 0), .075, 'accent');
    top.bar(vec(0, 1.5, 0), vec(5.6, .68, 0), .03, 'slate').bar(vec(0, 1.5, 0), vec(-2.5, .25, 0), .03, 'slate');
    top.box(.8, .8, .62, -2.3, -.42, 0, 'trim', { r: .04 }).ball(.06, 0, 1.55, 0, 'lamp', { glows: true, sides: 8, rings: 6 });
    for (let i = 0; i < 6; i++) top.ball(.05, 1.2 + i * 1.35, .1, .25, 'lamp', { glows: true, sides: 8, rings: 6 });
    top.addTo(jib); upper.add(jib);
    const trolley = new Kit(); trolley.box(.42, .14, .62, 0, 0, 0, 'slate', { r: .02 });
    const trolleyMesh = trolley.addTo(jib).solid;
    scene.add(lower, upper);
    const rope = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 6), flat('slate')));
    const hook = new THREE.Group(), slings = new Kit(), block = new Kit();
    block.box(.2, .24, .16, 0, 0, 0, 'slate', { r: .03 }); block.addTo(hook);
    slings.bar(vec(0, 0, 0), vec(-1.6, -.95, 0), .024, 'slate').bar(vec(0, 0, 0), vec(1.6, -.95, 0), .024, 'slate');
    const slingMesh = slings.addTo(hook).solid;
    scene.add(rope, hook);
    return { upper, jib, trolley: trolleyMesh, rope, hook, slings: slingMesh, turn: new Spring(0, 9, .8), reach: new Spring(6, 14, .9), hookUp: new Spring(0, 14, .9) };
  })();

  /* ---------- Site: turntable, road, trees, hoist, truck ---------- */
  const site = (() => {
    const kit = new Kit(), group = new THREE.Group();
    kit.turntable(PLINTH);
    const ring = (a, b, y, name) => { const g = new THREE.RingGeometry(a, b, 96, 1); g.rotateX(-PI / 2); kit.put(g, name, 0, y, 0); };
    ring(0, ROAD - .62, .008, 'lawn'); ring(ROAD - .62, ROAD + .62, .012, 'road');
    for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; kit.box(.62, .012, .05, sin(a) * ROAD, .01, cos(a) * ROAD, 'wall', { ry: a, r: 0 }); }
    kit.box(W + 1.3, .05, D + 1.3, 0, 0, 0, 'trim', { r: .02 }).box(2.4, .03, 3.6, 0, 0, 5.7, 'trim', { r: 0 });
    for (const [x, z, h] of [[6.5, 1.1, 1.7], [6.35, -.55, 1.35], [4.6, -5.6, 2.1], [2.9, -6.6, 1.7], [.9, -6.5, 2.2], [-1.3, -6.7, 1.7], [-3.3, -6.2, 2.1], [-5.3, -4.5, 1.8], [-6.7, -2.1, 2.0], [-6.9, -.7, 1.5], [6.3, 3.3, 1.3]]) kit.tree(x, 0, z, h);
    // Laydown area: pallets, pipes, steel
    for (let i = 0; i < 6; i++) kit.can(.13, .13, 1.7, -5.35 + (i % 3) * .27 + (i > 2 ? .135 : 0), .14 + (i > 2 ? .23 : 0), 4.75, i % 2 ? 'pale' : 'steel', { rx: PI / 2, ry: .5, sides: 14, centre: true });
    kit.shade(.9, 1.6, -5.1, 4.75, { blur: .25 });
    kit.box(1.0, .1, .8, 6.2, 0, -2.9, 'wood').shade(1, .8, 6.2, -2.9);
    for (let l = 0; l < 3; l++) for (let i = 0; i < 6; i++) kit.box(.3, .15, .34, 5.88 + (i % 3) * .32, .1 + l * .16, -3.08 + Math.floor(i / 3) * .36, l === 1 ? 'haze' : 'wall', { r: .02 });
    // Street lamps
    for (const a of [1.35, 2.35, 3.5, 4.75]) {
      const x = sin(a) * (ROAD - .85), z = cos(a) * (ROAD - .85), ox = sin(a) * .4, oz = cos(a) * .4;
      kit.can(.03, .045, 1.9, x, 0, z, 'slate', { sides: 8 }).bar(vec(x, 1.88, z), vec(x + ox, 1.95, z + oz), .04, 'slate').box(.2, .05, .28, x + ox, 1.91, z + oz, 'slate', { ry: a, r: .015 }).box(.14, .02, .2, x + ox, 1.895, z + oz, 'lamp', { ry: a, r: 0, glows: true });
    }
    // Hoist mast
    const hx = HOIST.x + .62, hz = HOIST.z;
    for (const [x, z] of [[-.14, -.14], [.14, -.14], [.14, .14], [-.14, .14]]) kit.box(.05, 11, .05, hx + x, 0, hz + z, 'steel', { r: 0 });
    for (let i = 0; i < 28; i++) { const y = i * .39 + .1, s = i % 2 ? 1 : -1; for (const q of [-.14, .14]) kit.bar(vec(hx - .14 * s, y, hz + q), vec(hx + .14 * s, y + .39, hz + q), .028, 'steel').bar(vec(hx + q, y, hz - .14 * s), vec(hx + q, y + .39, hz + .14 * s), .028, 'steel'); }
    kit.box(1.5, .12, 1.3, HOIST.x + .15, 0, hz, 'steel').shade(1.5, 1.3, HOIST.x + .15, hz, { blur: .3 });
    kit.addTo(group);
    // The soft shadow the whole model leaves on the page
    const ground = contactSheet([{ w: 15.5, d: 15.5, x: 0, y: -1.02, z: 0, blur: 3.2, a: .5 }], contact);
    scene.add(group, ground);

    const cageKit = new Kit(), cage = new THREE.Group();
    cageKit.box(.86, .07, 1.1, 0, 0, 0, 'accent', { r: .015 }).box(.86, .07, 1.1, 0, 1.75, 0, 'accent', { r: .015 });
    for (const x of [-.4, .4]) for (const z of [-.52, .52]) cageKit.box(.05, 1.7, .05, x, .06, z, 'accent', { r: 0 });
    for (const z of [-.52, .52]) for (let i = 0; i < 3; i++) cageKit.box(.8, .035, .03, 0, .3 + i * .25, z, 'accent', { r: 0 });
    cageKit.addTo(cage); scene.add(cage);

    const truckKit = new Kit(), truck = new THREE.Group();
    truckKit.box(1.25, .72, .72, -.32, .26, 0, 'wall', { r: .05 }).box(.5, .52, .68, .62, .24, 0, 'accent', { r: .08 }).box(.03, .22, .54, .865, .48, 0, 'graphite', { r: 0 }).box(1.75, .1, .6, 0, .18, 0, 'slate', { r: .02 }).box(.9, .1, .01, -.32, .55, .361, 'accent', { r: 0 }).box(.9, .1, .01, -.32, .55, -.361, 'accent', { r: 0 });
    for (const x of [-.68, -.3, .6]) for (const z of [-.3, .3]) truckKit.can(.15, .15, .13, x, .15, z, 'ink', { rx: PI / 2, sides: 14, centre: true });
    for (const z of [-.22, .22]) truckKit.box(.02, .07, .1, .872, .3, z, 'lamp', { r: 0, glows: true });
    truckKit.shade(1.7, .7, 0, 0, { y: .03, blur: .14 });
    truckKit.addTo(truck); scene.add(truck);
    return { cage, truck, truckAt: 2.3, lift: new Spring(floorY(0), 6, 1), stop: 0, wait: 0, dash: new Spring(0, 20, 1) };
  })();

  /* ---------- Outer walls: panels drop on the side facing you, rise on the far side ---------- */
  const facade = (() => {
    const panels = [];
    const side = (floor, along, count, fixed, normal) => {
      const span = along - .56, w = span / count;
      for (let i = 0; i < count; i++) {
        const at = -span / 2 + (i + .5) * w, x = normal.x ? fixed : at, z = normal.x ? at : fixed;
        const solid = (floor === 0 && normal.z < 0 && i < 5) || (floor === 1 && normal.z < 0 && i > 0 && i < 4) || (floor === 2 && normal.z < 0 && i !== 2 && i !== 3);
        panels.push({ floor, x, z, w, ry: normal.x ? PI / 2 : 0, normal, solid, offset: (i % 2 ? i : -i) * .035 + floor * .02, rise: new Spring(0, 90, .58) });
      }
    };
    for (let f = 0; f < 3; f++) {
      side(f, W, 6, D / 2 - .1, vec(0, 0, 1)); side(f, W, 6, -D / 2 + .1, vec(0, 0, -1));
      side(f, D, 5, W / 2 - .1, vec(1, 0, 0)); side(f, D, 5, -W / 2 + .1, vec(-1, 0, 0));
    }
    const framed = new Kit(), glass = new Kit(), blank = new Kit(), t = .13;
    framed.box(1, .62, t, 0, 0, 0, 'wall', { r: 0 }).box(1, .34, t, 0, ROOM - .34, 0, 'wall', { r: 0 });
    for (const s of [-1, 1]) framed.box(.09, ROOM, t, s * .455, 0, 0, 'wall', { r: 0 });
    framed.box(.86, .05, t + .12, 0, .6, 0, 'trim', { r: 0 }).box(.035, ROOM - .96, .06, 0, .62, 0, 'slate', { r: 0 }).box(.82, .035, .06, 0, 1.75, 0, 'slate', { r: 0 });
    glass.box(.82, ROOM - .96, .025, 0, .62, 0, 'glass', { r: 0 });
    blank.box(1, ROOM, t, 0, 0, 0, 'wall', { r: 0 }).box(.012, ROOM, t + .01, .496, 0, 0, 'trim', { r: 0 });
    const glassMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .15, depthWrite: false });
    const windows = panels.filter((p) => !p.solid), blanks = panels.filter((p) => p.solid);
    const meshes = {
      framed: instanced(mergePainted(framed.parts), paint, windows.length), glass: instanced(mergePainted(glass.parts), glassMaterial, windows.length, false),
      blank: instanced(mergePainted(blank.parts), paint, blanks.length),
    };
    meshes.glass.receiveShadow = false;
    scene.add(meshes.framed, meshes.glass, meshes.blank);
    return { panels, windows, blanks, meshes, glassMaterial };
  })();

  /* ---------- People: pegs with arms, eyes and, on site, a hard hat ---------- */
  const people = [
    { f: 0, x: .1, z: -1.22, ry: 0, c: 'accent', lean: .16, looks: .5 },
    { f: 0, x: -2.35, z: -2.1, ry: PI - .35, c: 'haze', reach: true },
    ...seats.map((s, i) => ({ f: 1, ...s, y: .22, c: ['slate', 'steel', 'foliage'][i], hat: true })),
    { f: 1, ...HOST, c: 'accent' },
    { f: 2, x: 1.2, z: 2.75, ry: PI - .25, c: 'accent', looks: .7 },
    { f: 2, x: -3.52, z: -1.2, y: 1.16, ry: PI / 2 - .1, c: 'haze', looks: .4 },
    { f: 3, x: 2.7, z: 2.35, ry: -2.1, c: 'accent' },
    { f: 3, x: 1.75, z: 2.75, ry: -2.75, c: 'foliage', hat: true },
    { f: 3, x: -2.3, z: 2.5, ry: 2.5, c: 'slate', hat: true },
    { f: -1, x: HOIST.x, z: HOIST.z, ry: 1.2, c: 'pale', hat: true },
    { f: -2, x: -4.9, z: 3.35, ry: .9, c: 'pale', hat: true },
  ].map((p, i) => ({ y: 0, lean: 0, looks: .3, phase: i * 1.7, hop: new Spring(0, 160, .28), ...p }));
  const crowd = crowdOf(people);

  /* ---------- Bubbles and markers ---------- */
  const pins = [['permits', -1.05, .8], ['after', .05, 1.4], ['freight', 1.15, .35]].map(([k, x, z]) => new Sign(floors[0].group, SCOPE[k].name, { x, y: plan.top + .16, z, fill: 'paper', ink: 'accent', h: .4, most: 1.4 }));
  pins.forEach((p, i) => { p.key = Object.keys(SCOPE)[i]; p.lift = new Spring(0, 130, .4); });
  const askSigns = RFIS.map((r, i) => new Sign(floors[1].group, r.q, { x: seats[i].x, y: 1.72, z: seats[i].z, lean: [.36, .1, 0][i] }));
  const replySigns = RFIS.map((r) => new Sign(floors[1].group, r.short, { x: HOST.x - .1, y: 1.55, z: HOST.z, fill: 'graphite', ink: 'paper', lean: -.22 }));
  const idleAsk = new Sign(floors[1].group, '?', { x: 0, y: 1.72, z: 0, h: .6, most: 1.2 }), idleReply = new Sign(floors[1].group, '✓', { x: HOST.x, y: 1.5, z: HOST.z, h: .6, most: 1.2, fill: 'graphite', ink: 'paper' });

  /* ---------- Small extras: guide rods, drawer rails, confetti ---------- */
  const rods = instanced(new THREE.CylinderGeometry(.025, .025, 1, 8), flat('accent'), 4, false);
  const rails = instanced(new THREE.BoxGeometry(.14, .1, 1), flat('steel'), 2);
  const confetti = instanced(new THREE.PlaneGeometry(.12, .18), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 }), 90, false);
  scene.add(rods, rails, confetti);
  const bits = Array.from({ length: 90 }, () => ({ p: vec(0, -99, 0), v: vec(0, 0, 0), spin: random(3, 9), life: 0 }));

  /* ---------- Room lights ---------- */
  const lamps = [0, 1, 2, 3].map((i) => { const l = new THREE.PointLight(0xffffff, 0, 9, 1.6); floors[i].group.add(l); l.position.set(.2, i === 3 ? 2.5 : 2.35, i === 3 ? 1 : .5); return l; });

  lamps.forEach((l) => l.color.copy(colour.lamp));
  facade.glassMaterial.opacity = .34;
  plan.reader.material.color.copy(colour.lamp);
  meeting.planes.material.color.copy(colour.leader); meeting.piles.material.color.copy(colour.paper);
  bits.forEach((b, i) => confetti.setColorAt(i, colour[['accent', 'pale', 'paper', 'foliage', 'slate'][i % 5]]));

  /* ---------- View ---------- */
  const markers = new Spring(0, 40, .9); // 0 beside the floors, 1 in the lift panel
  const facing = () => view.turn.v + view.lookX.v;
  const wideLayout = matchMedia(MODEL_WIDE);
  let hovered = null;
  let markerWidth = 0; // widest floor marker, name included
  function layout() {
    measure(intro, wideLayout.matches);
    const { w, h, wide, frame } = size, { open } = page;
    if (open === null) {
      // The model is 20.4 units tall while the crane passes behind it. The turntable and the crane's
      // counterweight reach 9.4 units left of centre, its mast 7; to the right, the corner nearest the markers is 5.8 out.
      markerWidth = max(...levels.map((b) => b.offsetWidth));
      const column = w - frame - markerWidth;
      if (wide) {
        // The turntable's edge may slip in below the text, which ends well above it
        const top = 20, bottom = h - 24, left = edges(intro).right + 28, right = column - 24;
        const scale = min((bottom - top) / 20.4, (right - left) / 12.6);
        view.scale.t = scale;
        view.sx.t = left + 7 * scale + (right - left - 12.6 * scale) / 2;
        view.sy.t = top + (bottom - top) * .53;
      } else {
        const scale = min((h - 8) / 20.4, (column - 20) / 15.2);
        view.scale.t = scale;
        view.sx.t = 8 + 9.4 * scale + (column - 20 - 15.2 * scale) / 2;
        view.sy.t = h * .53;
      }
      view.x.t = 0; view.y.t = 5.3; view.z.t = 0; view.rise.t = .32;
    } else {
      const left = wide ? edges(panel).right + 28 : 0, right = wide ? w - frame - BADGE - 12 : w;
      const top = wide ? min(72, h * .1) : 52, high = [9.5, 9.5, 9.9, 10.4][open];
      // In a short stage the whole room would be a stamp, so its front corner may
      // run off the lower edge: the stacks and the table stand well behind it.
      const shown = wide ? 1 : clamp((h - top) / 320, .6, .9);
      view.scale.t = min((right - left) / 10.8, (h - top) / (high * shown));
      view.sx.t = (left + right) / 2; view.sy.t = top + (h - top) * [.54, .54, .61, .66][open];
      if (!wide && open === 2) view.sy.t += (.9 - shown) * 90; // headroom for the price tags under the floor markers
      view.x.t = 0; view.y.t = floorY(open) + (open === 3 ? 1.0 : .7); view.z.t = SLIDE[open]; view.rise.t = [.66, .6, .5, .46][open];
    }
    markers.t = open === null ? 0 : 1;
  }
  /* ---------- What happens when ---------- */
  let openedAt = 0, questionAt = 0, beamAt = null;
  // Until someone opens a floor, the floors take turns sliding out a little, so
  // it shows that they move.
  let taught = false, peeking = null;
  const wrapTo = (angle, near) => angle + PI * 2 * Math.round((near - angle) / (PI * 2));
  function change() {
    openedAt = clock.time;
    if (page.open !== null) taught = clock.begun = true;
    view.offset = 0;
    if (page.open !== null) view.turn.t = wrapTo(BEST_ANGLE[page.open], view.turn.v);
    else view.turn.s = 0;
    if (page.open === 1) questionAt = clock.time + .7;
    beamAt = page.open === 3 ? clock.time + 1.1 : null; beam.landed = false;
    hovered = null;
    layout();
  }
  on(events, 'open', () => run.change(change));
  on(events, 'question', () => { layout(); questionAt = max(clock.time, openedAt + .7); run.invalidate(); });
  on(events, 'clause', () => { layout(); pins.forEach((p) => { if (p.key === page.clause) p.lift.s += 4; }); run.invalidate(); });
  on(events, 'bids', () => { layout(); run.change(() => {}); });
  on(events, 'beam', () => {
    if (clock.still) return;
    beamAt = clock.time + (beam.landed ? .9 : .1); beam.landed = false; run.invalidate();
  });
  const matrix = new THREE.Matrix4(), at = vec(0, 0, 0);

  function targets(dt) {
    const { open } = page;
    const turnOf = clock.time - clock.quietUntil, idle = !taught && !clock.still && open === null && hovered === null && !clock.drag && turnOf > 0;
    const was = peeking;
    peeking = idle && turnOf % 3.2 < 1.9 ? Math.floor(turnOf / 3.2) % 4 : null;
    if (peeking !== null && peeking !== was) greet(peeking);
    floors.forEach((f, k) => {
      if (clock.time > .25 + k * .26) f.drop.t = 0; // the opening: floors land one after another
      if (!f.landed && f.drop.v < .06) { f.landed = true; people.forEach((p) => { if (p.f === k) p.hop.s += random(1.4, 2.2); }); }
      f.lift.t = floors.some((g, i) => i < k && (open === i || g.out.v > .5)) ? LIFT : 0;
      const clear = k === 3 || floors[k + 1].lift.v > LIFT * .5;
      f.out.t = open === k && (clear || clock.still) ? SLIDE[k] : 0;
      f.nudge.t = (hovered === k && open !== k) || peeking === k ? (open === null && !clock.still ? 1.5 : .5) : 0;
      f.hot.t = hovered === k || peeking === k ? 1 : open === k ? .55 : 0;
    });
    facade.panels.forEach((p) => { p.rise.t = p.normal.x * sin(facing() + p.offset) + p.normal.z * cos(facing() + p.offset) > .06 || clock.time < 1 + p.floor * .3 ? 0 : 1; });
    if (clock.still) facade.panels.forEach((p) => { p.rise.t = p.normal.x * sin(view.turn.v) + p.normal.z * cos(view.turn.v) > .06 ? 0 : 1; });

    const since = clock.still ? 99 : clock.time - openedAt;
    plan.spread.t = open === 0 && since > .55 ? 1 : .5;
    pins.forEach((p, i) => { p.show.t = open === 0 && since > 1.35 + i * .16 ? 1 : 0; p.lift.t = page.clause === p.key ? 1 : 0; });
    tally.scale.t = open === 2 && since > .35 ? .0086 : .0041;
    const best = BIDS.indexOf(ranking()[0]);
    tally.lead.forEach((s, i) => { s.t = i === best ? 1 : 0; });
    tally.extras.forEach((e) => { e.moved.t = page.added.has(e.key) ? 1 : 0; });

    // Questions
    const asked = clock.still ? 99 : clock.time - questionAt, loop = clock.still ? 2 : clock.time % 9, turn = clock.still ? 1 : Math.floor(clock.time / 9) % 3;
    askSigns.forEach((s, i) => { s.show.t = open === 1 && i === page.question && asked > 0 ? 1 : 0; });
    replySigns.forEach((s, i) => { s.show.t = open === 1 && i === page.question && asked > 1.1 ? 1 : 0; });
    idleAsk.group.position.x = seats[turn].x; idleAsk.group.position.z = seats[turn].z;
    idleAsk.show.t = open !== 1 && loop > .6 && loop < 7.6 ? 1 : 0; idleReply.show.t = open !== 1 && loop > 2.2 - (clock.still ? 1 : 0) && loop < 7.9 ? 1 : 0;
    meeting.since = asked;
    const answered = open === 1 ? page.question + (asked > 1.1 ? 1 : 0) : 0;
    if (answered !== answers) { answers = answered; meeting.board.redraw(); }

    // Beam
    const hoisting = beamAt !== null && !beam.landed;
    beam.down = clock.still ? (open === 3 ? 1 : 0) : beam.landed ? 1 : hoisting ? smooth((clock.time - beamAt) / 2.3) : max(0, beam.down - dt * .8);
    if (clock.still) beam.landed = open === 3;
    else if (hoisting && beam.down >= 1) land();
    else if (beam.landed && open !== 3 && clock.time > beam.until) { beam.landed = false; beamAt = null; } // back up for the next one

    // Hoist: goes to the floor you point at, otherwise makes its rounds
    const wanted = hovered ?? open;
    if (wanted !== null) site.stop = wanted; else if ((site.wait -= dt) < 0) { site.wait = random(4, 7); site.stop = Math.floor(random(0, 4)); }
    site.lift.t = min(9.3, floorY(site.stop) + floors[site.stop].lift.t);
  }
  const greet = (floor) => people.forEach((p) => { if (p.f === floor) p.hop.s += random(1.8, 2.8); });
  function land() {
    beam.landed = true; beam.until = clock.time + 3.6; onBeamLanded();
    floors[3].lift.s -= 1.6;
    people.forEach((p) => { if (p.f === 3) p.hop.s += random(3.2, 4.4); });
    const g = floors[3].group.position;
    bits.forEach((b) => { b.p.set(g.x + FRAME.x + random(-2, 2), g.y + FRAME.h + .2, g.z + FRAME.z + FRAME.d / 2 + random(-.2, .2)); b.v.set(random(-2, 2), random(2.4, 6), random(-1.4, 2.4)); b.life = random(2.4, 4); });
  }

  function pose(dt) {
    const t = clock.still ? 0 : clock.time;
    const y = floors.map((f, i) => floorY(i) + f.lift.v + f.drop.v);
    floors.forEach((f, i) => {
      f.group.position.set(0, y[i], f.out.v + f.nudge.v);
      f.edge.color.copy(colour.wall).lerp(colour.accent, clamp(f.hot.v));
      // An open floor gets its lamp from the front, like a model on a workbench
      const pulled = clamp(f.out.v / SLIDE[i]);
      lamps[i].position.set(lerp(.2, 1.6, pulled), lerp(i === 3 ? 2.6 : 2.3, 4.6, pulled), lerp(i === 3 ? 1 : 1.1, 4.4, pulled));
      lamps[i].distance = lerp(9, 16, pulled);
      lamps[i].intensity = lerp(i === 3 ? 0 : 5, 6, pulled);
    });

    // Walls
    let wi = 0, bi = 0;
    for (const p of facade.panels) {
      const g = floors[p.floor].group.position, h = p.rise.v < .02 ? 0 : p.rise.v, x = g.x + p.x, z = g.z + p.z, wide = h ? p.w : 0;
      if (p.solid) setInstance(facade.meshes.blank, bi++, x, g.y, z, 0, p.ry, 0, wide, min(h, 1), h ? 1 : 0);
      else { setInstance(facade.meshes.framed, wi, x, g.y, z, 0, p.ry, 0, wide, min(h, 1), h ? 1 : 0); facade.meshes.framed.getMatrixAt(wi, matrix); facade.meshes.glass.setMatrixAt(wi++, matrix); }
    }
    for (const mesh of Object.values(facade.meshes)) mesh.instanceMatrix.needsUpdate = true;

    // Plan room
    plan.unroll(plan.spread.v);
    const flatHalf = 1.6 * clamp(plan.spread.v, 0, .92);
    plan.reader.position.x = -.1 + sin(t * .9) * flatHalf * .92;
    for (const p of pins) p.group.position.y = p.home + p.lift.v * .32 + sin(t * 1.4 + p.home * 9 + p.group.position.x) * .02;

    // Signs
    const boost = max(1, 64 / view.scale.v);
    for (const s of signs) {
      const k = max(0, s.show.v) * min(boost, s.most) * (s.lift ? .86 + s.lift.v * .3 : 1);
      s.group.visible = k > .01;
      s.group.scale.setScalar(k); s.group.quaternion.copy(camera.quaternion);
    }

    // Paper planes and piles
    const g1 = floors[1].group.position, done = page.open === 1 ? page.question : 0;
    seats.forEach((seat, i) => {
      const f = clamp((meeting.since - 1.7 - i * .16) / 1.05), flying = page.open === 1 && f > 0 && f < 1, [px, pz] = pileSpots[i];
      const from = { x: HOST.x - .3, y: 1.1, z: HOST.z }, e = smooth(f), arc = (q) => 1.25 * 4 * q * (1 - q) * (1 - i * .16);
      const X = lerp(from.x, px, e), Z = lerp(from.z, pz, e), Y = lerp(from.y, TABLE.h + .1, e) + arc(e);
      const slope = (lerp(from.y, TABLE.h, min(1, e + .02)) + arc(min(1, e + .02)) + .1 - Y) / (.02 * hypot(px - from.x, pz - from.z));
      setInstance(meeting.planes, i, g1.x + X, g1.y + Y, g1.z + Z, -Math.atan(slope), atan2(px - from.x, pz - from.z), sin(f * 9) * .25, flying ? 1.5 : 0, flying ? 1.5 : 0, flying ? 1.5 : 0);
      if (f >= 1 && f !== seat.f && seat.f !== undefined && page.open === 1 && !clock.still) people.find((p) => p.f === 1 && p.x === seat.x).hop.s += 1.4;
      seat.f = f;
      for (let k = 0; k < 3; k++) {
        const has = page.open === 1 && (k < done || (k === done && f >= 1)) ? 1 : 0;
        setInstance(meeting.piles, i * 3 + k, g1.x + px, g1.y + TABLE.h + .018 + k * .037, g1.z + pz, 0, seat.ry + k * .22 - .2, 0, has, has, has);
      }
    });
    meeting.planes.instanceMatrix.needsUpdate = meeting.piles.instanceMatrix.needsUpdate = true;

    // Tally: neutral stacks, then the hatched blocks that hop between pallet and stack
    const u = tally.scale.v, g2 = floors[2].group.position;
    let n = 0;
    tally.courses.forEach((course, b) => {
      let top = COUNTER.h + BASE;
      course.forEach((cost) => {
        const h = cost * u;
        setInstance(tally.blocks, n, stackX[b], g2.y + top + h / 2, g2.z + COUNTER.z, 0, sin(n * 7.3) * .035, 0, 1, h - .015, 1);
        tally.blocks.setColorAt(n++, tint.copy(colour.block).lerp(colour.leader, clamp(tally.lead[b].v)));
        top += h;
      });
      tally.tops[b] = top;
    });
    const onPallet = [.13, .13, .13], onStack = [...tally.tops];
    for (const e of tally.extras) {
      const h = e.cost * u, m = e.moved.v, c = clamp(m), b = e.bid;
      const low = onPallet[b], high = onStack[b];
      const yy = lerp(low, high, m) + 4 * c * (1 - c) * .9 + h / 2 + max(0, e.side.v) * .1;
      const zz = lerp(LEFT_OUT_Z, COUNTER.z, m), tilt = sin(c * PI) * -.25;
      e.mesh.position.set(stackX[b], yy, zz); e.mesh.scale.set(1, h - .015, 1); e.mesh.rotation.set(tilt, sin(h * 90) * .05, 0);
      e.text.scale.setScalar(u / .0086); e.text.rotation.copy(e.mesh.rotation);
      e.text.position.set(0, 0, CRATE / 2 + .006).applyEuler(e.mesh.rotation).add(e.mesh.position);
      onPallet[b] += h * (1 - c); onStack[b] += h * c;
      tally.tops[b] = max(tally.tops[b], c > .02 ? onStack[b] : 0);
    }
    tally.blocks.instanceMatrix.needsUpdate = tally.blocks.instanceColor.needsUpdate = true;

    // People
    people.forEach((p, i) => {
      const base = p.f >= 0 ? floors[p.f].group.position : p.f === -1 ? site.cage.position : at.set(0, 0, 0);
      const bx = p.f === -1 ? 0 : base.x, by = p.f === -1 ? site.lift.v + .07 : base.y, bz = p.f === -1 ? 0 : base.z;
      const talking = p.f === 1 && page.open === 1 && ((p.c === 'accent' && meeting.since > 1.1 && meeting.since < 2.6) || (p.x === seats[page.question].x && meeting.since > 0 && meeting.since < 1.2)) ? 1 : 0;
      crowd.stand(p, i, bx + p.x, by + p.y + .02 + (p.f === 3 ? .05 : 0), bz + p.z, t, talking * sin(t * 14) * .05);
    });
    crowd.update();

    // Crane: jib, trolley, rope and beam
    const g3 = floors[3].group.position, d = beam.down, swing = 1 - d;
    const slotX = g3.x + FRAME.x, slotZ = floors[3].out.t + FRAME.z + FRAME.d / 2;
    const wander = page.open === null && !clock.still ? 1 : 0, wx = slotX + wander * sin(t * .23) * 1.1, wz = slotZ - 1.1 * wander + wander * cos(t * .19) * .9;
    const dx = wx - CRANE.x, dz = wz - CRANE.z;
    crane.turn.t = atan2(-dz, dx); crane.reach.t = hypot(dx, dz);
    crane.upper.position.set(CRANE.x, CRANE.jib + floors[3].lift.v + floors[3].drop.v, CRANE.z);
    crane.jib.rotation.y = crane.turn.v; crane.trolley.position.x = crane.reach.v;
    const tipX = CRANE.x + cos(crane.turn.v) * crane.reach.v, tipZ = CRANE.z - sin(crane.turn.v) * crane.reach.v, tipY = crane.upper.position.y + .02;
    const swayX = (sin(t * 1.05) * .14 - crane.reach.s * .1) * swing, swayZ = (cos(t * .83) * .1 + crane.turn.s * .3) * swing;
    const slotY = g3.y + FRAME.h - .25, hangY = tipY - 2.5, by = lerp(hangY, slotY, d);
    beam.group.position.set(lerp(tipX + swayX, slotX, smooth(d * 1.4 - .4)), by, lerp(tipZ + swayZ, g3.z + FRAME.z + FRAME.d / 2, smooth(d * 1.4 - .4)));
    beam.group.rotation.set(0, sin(t * .5) * .1 * swing, sin(t * 1.05) * .025 * swing);
    crane.hookUp.t = beam.landed ? 1.5 : 0;
    const hookY = min(tipY - .4, by + 1.25 + crane.hookUp.v);
    crane.hook.position.set(beam.group.position.x, hookY, beam.group.position.z); crane.hook.rotation.y = beam.group.rotation.y;
    crane.slings.scale.x = clamp(1 - crane.hookUp.v, .08);
    at.set(tipX, tipY, tipZ).sub(crane.hook.position);
    crane.rope.scale.y = max(.01, at.length() - .2); crane.rope.position.copy(crane.hook.position).addScaledVector(at, .5); crane.rope.position.y += .1;
    crane.rope.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, at.normalize());
    const wave = beam.flag.geometry.attributes.position;
    for (let i = 0; i < wave.count; i++) wave.setZ(i, sin(t * 4 - beam.base[i * 3] * 9) * .05 * (beam.base[i * 3] + .31) / .62);
    wave.needsUpdate = true;

    // Hoist and truck (which waits while the ground floor is out over the road)
    site.cage.position.set(HOIST.x, site.lift.v, HOIST.z);
    if (!clock.still) {
      const front = Math.atan2(sin(site.truckAt), cos(site.truckAt)), blocked = page.open === 0 || floors[0].out.v > .2;
      const pace = blocked && abs(front) < .85 ? 2.6 * (front < 0 ? -1 : 1) : blocked && front > .8 && front < 1.05 ? 0 : -.13 - site.dash.v;
      site.truckAt += pace * dt;
      site.dash.t = max(0, site.dash.t - dt * .8); // a tapped truck does a lap, then slows down
    }
    site.truck.position.set(sin(site.truckAt) * ROAD, .01 + abs(sin(t * 9)) * .008, cos(site.truckAt) * ROAD); site.truck.rotation.y = site.truckAt + PI;

    // Guide rods across the gap, rails under the drawer
    const gap = floors.findIndex((f, i) => i > 0 && f.lift.v - floors[i - 1].lift.v > .06);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], i) => {
      const from = gap > 0 ? y[gap - 1] - SLAB : 0, to = gap > 0 ? y[gap] - SLAB : 0;
      setInstance(rods, i, sx * (W / 2 - .14), (from + to) / 2, sz * (D / 2 - .14), 0, 0, 0, gap > 0 ? 1 : 0, max(.001, to - from), gap > 0 ? 1 : 0);
    });
    rods.instanceMatrix.needsUpdate = true;
    const pulled = floors.findIndex((f, i) => i > 0 && f.out.v > .1), run = pulled > 0 ? floors[pulled].out.v : 0;
    for (const s of [0, 1]) setInstance(rails, s, (s - .5) * 6.4, pulled > 0 ? y[pulled] - SLAB - .05 : 0, D / 2 - .2 + run / 2, 0, 0, 0, run ? 1 : 0, run ? 1 : 0, max(.001, run));
    rails.instanceMatrix.needsUpdate = true;

    // Confetti
    const deck = g3.y + .1;
    bits.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt; b.v.y -= 6 * dt; b.v.multiplyScalar(1 - 1.5 * dt); b.p.addScaledVector(b.v, dt); if (b.p.y < deck) { b.p.y = deck; b.v.set(0, 0, 0); } }
      const k = clamp(b.life * 2), air = b.p.y > deck ? 1 : 0;
      setInstance(confetti, i, b.p.x, b.p.y, b.p.z, air * clock.time * b.spin + 1.5, i, air * clock.time * b.spin * .6, k, k, k);
    });
    confetti.instanceMatrix.needsUpdate = true;
  }
  const tint = new THREE.Color();

  /* ---------- HTML pinned to the model: level markers and price tags ---------- */
  const corner = vec(0, 0, 0);
  function placeLabels() {
    const m = clamp(markers.v), columnX = size.w - size.frame - markerWidth;
    levels.forEach((button, i) => {
      const g = floors[i].group.position;
      // Follow the right-hand corner. While two corners trade places their heights are
      // blended, so the marker glides instead of jumping a floor.
      const corners = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) corners.push(project(corner.set(g.x + sx * (W / 2 + .15), g.y - .1, g.z + sz * (D / 2 + .15))));
      const right = max(...corners.map((p) => p.x)), weights = corners.map((p) => Math.exp((p.x - right) / (view.scale.v * .9)));
      const edge = { x: right, y: corners.reduce((sum, p, n) => sum + p.y * weights[n], 0) / weights.reduce((sum, n) => sum + n, 0) };
      const half = button.offsetHeight / 2, panel = panelSpot(i, size);
      const x = lerp(columnX, panel.x, m), y = lerp(edge.y, panel.y, m);
      button.style.transform = `translate(${x.toFixed(1)}px, ${(y - half).toFixed(1)}px)`;
      const run = max(0, columnX - edge.x - 4);
      leaders[i].style.transform = `translate(${(edge.x + 2).toFixed(1)}px, ${(edge.y - 1).toFixed(1)}px) scaleX(${run.toFixed(1)})`;
      leaders[i].style.opacity = .55 * clamp(1 - m * 3);
      button.toggleAttribute('data-hot', hovered === i || peeking === i);
    });
    const g = floors[2].group.position, seen = page.open === 2 ? clamp((tally.scale.v - .006) / .002) : 0, best = ranking()[0];
    // Where the stacks stand too close for three tags in a row, the middle one moves up
    const crowded = seen && tags[1].offsetWidth > (stackX[2] - stackX[1]) * cos(facing()) * view.scale.v - 4;
    tags.forEach((tag, b) => {
      tag.style.opacity = seen;
      if (!seen) return;
      const p = project(corner.set(g.x + stackX[b], g.y + tally.tops[b] + .12, g.z + COUNTER.z));
      tag.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - (crowded && b === 1 ? tag.offsetHeight + 4 : 0)).toFixed(1)}px) translate(-50%, -100%)`;
      tag.lastElementChild.textContent = money(page.shown[b]);
      tag.toggleAttribute('data-first', BIDS[b] === best);
    });
  }

  /* ---------- Pointing, tapping, turning ---------- */
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(), box = new THREE.Box3(), hit = vec(0, 0, 0);
  function pick(event) {
    const r = canvas.getBoundingClientRect();
    pointer.set((event.clientX - r.left) / r.width * 2 - 1, 1 - (event.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pointer, camera);
    if (page.open === 2) { const block = ray.intersectObjects(tally.extras.map((e) => e.mesh))[0]; if (block) return { extra: tally.extras.find((e) => e.mesh === block.object) }; }
    let near = Infinity, floor = null;
    floors.forEach((f, i) => {
      const g = f.group.position;
      box.min.set(g.x - W / 2, g.y - SLAB, g.z - D / 2 - (f.nudge.v)); box.max.set(g.x + W / 2, g.y + (i === 3 ? 1.9 : ROOM), g.z + D / 2);
      if (ray.ray.intersectBox(box, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < near) { near = d; floor = i; } }
    });
    // With the building closed, the truck and the crane can be played with too
    if (page.open === null && !clock.still) {
      box.setFromObject(site.truck).expandByScalar(.35);
      if (ray.ray.intersectBox(box, hit) && hit.distanceTo(ray.ray.origin) < near) return { toy: 'truck' };
      if (floor === null) {
        box.min.set(CRANE.x - .7, 0, CRANE.z - .7); box.max.set(CRANE.x + .7, crane.upper.position.y + 1.6, CRANE.z + .7);
        if (ray.ray.intersectBox(box, hit) || ray.ray.intersectBox(box.setFromObject(beam.group).expandByScalar(.3), hit) || ray.intersectObject(crane.jib, true).length) return { toy: 'crane' };
      }
    }
    return floor === null ? null : { floor, quiet: floor === page.open };
  }
  function play(toy) {
    if (toy === 'truck') site.dash.t = 2.4;
    else if (beamAt === null) { beamAt = clock.time + .1; beam.landed = false; }
  }
  function hover(i) {
    if (hovered === i) return;
    if (i !== null && !clock.still) greet(i);
    hovered = i; clock.quietUntil = clock.time + 5; run.invalidate();
  }
  levels.forEach((button, i) => {
    on(button, 'pointerenter', (e) => { if (e.pointerType === 'mouse') hover(page.open === i ? null : i); });
    on(button, 'pointerleave', () => hover(null));
    on(button, 'focus', () => { if (button.matches(':focus-visible')) hover(page.open === i ? null : i); });
    on(button, 'blur', () => hover(null));
    on(button, 'keydown', (e) => {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!way || page.open !== null) return;
      e.preventDefault();
      if (clock.still) { view.turn.v += way * .3; view.turn.t = view.turn.v; run.invalidate(); } else view.turn.s += way * 1.1;
    });
  });

  /* ---------- Opening: the floors drop into place ---------- */
  function enter() {
    // 5.2 is as far as the crane's mast telescopes. Stacked, they start at the stage's upper edge.
    const air = size.wide ? 5.2 : clamp(view.sy.t / view.scale.t - 9.4, 0, 5.2);
    // Once the drawing is up, the building already stands, so it does not fall into place again
    if (!clock.still && !tour.drawn()) floors.forEach((f, i) => { f.drop.v = f.drop.t = air * [0, .5, .84, 1][i]; f.landed = i === 0; });
    if (page.open !== null) change();
  }

  const run = runStage(studio, tour, {
    isOpen: () => page.open !== null,
    resting: () => hovered === null, // the slow turn pauses while someone is choosing a floor
    layout, targets, pose, labels: placeLabels, pick, enter,
    point(hit) {
      hover(hit && !hit.quiet ? hit.floor ?? null : null);
      tally.extras.forEach((x) => { x.side.t = x === hit?.extra && !clock.still ? 1 : 0; });
    },
    press(hit) {
      if (!hit) { if (page.open !== null) openFloor(null); } // a tap beside the building puts the floor back
      else if (hit.extra) toggleScope(hit.extra.key); else if (hit.toy) play(hit.toy); else if (!hit.quiet) openFloor(hit.floor);
    },
  });
  return true;
}
