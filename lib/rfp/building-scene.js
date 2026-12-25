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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bids as BIDS, money, rankBids, rfis as RFIS, scope as SCOPE } from '@/app/data/rfp';
import { BADGE, panelSpot, TOUR_WIDE } from '@/lib/rfp/tour';

export async function buildScene(tour) {
  const { stage, canvas, intro, panel, signal, events, calm, levels, leaders, tags, page, openFloor, toggleScope, onLive, onBeamLanded } = tour;
  const ranking = () => rankBids(page.added);
    const on = (target, type, handler) => target.addEventListener(type, handler, { signal: target === signal ? undefined : signal });
  // Theme tokens are oklch(), which three.js cannot parse, so the browser converts them.
  const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const token = (name) => {
    pixel.fillStyle = getComputedStyle(stage).getPropertyValue(`--${name}`).trim(); pixel.fillRect(0, 0, 1, 1);
    const [r, g, b] = pixel.getImageData(0, 0, 1, 1).data;
    return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  };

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

  const { sin, cos, PI, min, max, abs, hypot, atan2 } = Math;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  let seed = 7;
  const random = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

  /* ---------- Colours: every one is a theme token or a mix of two ---------- */
  const mix = (a, b, t) => token(a).lerp(token(b), t);
  const colour = {
    wall: token('background'), trim: mix('muted', 'border', .7), steel: token('chart-1'), slate: token('chart-3'), ink: token('foreground'),
    accent: token('primary'), graphite: token('chart-5'), pale: token('chart-1'), haze: token('border'),
    foliage: mix('chart-1', 'ring', .7), lawn: mix('border', 'chart-1', .75),
    paper: token('background'), wood: mix('chart-1', 'ring', .12), boards: mix('muted', 'border', .9), carpet: mix('border', 'chart-1', .4),
    road: mix('chart-1', 'ring', .3), site: mix('border', 'chart-1', .2), peg: mix('muted', 'border', .5),
    lamp: token('background'), glass: token('border'), screen: token('background'), mark: token('chart-3'),
    block: mix('border', 'chart-1', .75), leader: token('primary'),
    status: token('color-emerald-500').multiplyScalar(.62), // the key light brings it back up to the token
    white: new THREE.Color(1, 1, 1), // neutral, tinted per person
  };

  /* ---------- Materials ---------- */
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const flats = new Map();
  const flat = (name) => {
    if (!flats.has(name)) flats.set(name, new THREE.MeshStandardMaterial({ color: colour[name], roughness: .8 }));
    return flats.get(name);
  };
  // Soft contact shadow under furniture: one merged sheet of blurred rectangles per floor.
  const contact = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { ink: { value: new THREE.Color() }, strength: { value: 1 } },
    vertexShader: `attribute vec2 at; attribute vec4 size; varying vec2 vAt; varying vec4 vSize;
      void main() { vAt = at; vSize = size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 ink; uniform float strength; varying vec2 vAt; varying vec4 vSize;
      void main() { vec2 q = max(abs(vAt) - vSize.xy + vSize.z, 0.); float a = 1. - smoothstep(0., 1., length(q) / (2. * vSize.z));
        gl_FragColor = vec4(ink, a * a * vSize.w * strength); }`,
  });

  // Drafting hatch, cut through the solid so it runs unbroken over every face and
  // keeps its pitch while a block is stretched.
  const hatched = new THREE.MeshStandardMaterial({ color: colour.paper, roughness: .8 });
  hatched.onBeforeCompile = (shader) => {
    shader.uniforms.hatchInk = { value: colour.accent };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHatch;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vHatch = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHatch; uniform vec3 hatchInk;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hatch = (vHatch.x + vHatch.y + vHatch.z) * 5.2, soft = fwidth(hatch);
        diffuseColor.rgb = mix(diffuseColor.rgb, hatchInk, 1. - smoothstep(.15 - soft, .15 + soft, abs(fract(hatch) - .5)));`);
  };

  /* ---------- Kit: collects small parts and merges them into one painted mesh ---------- */
  function mergePainted(parts) {
    const geometry = mergeGeometries(parts.map((p) => p.geometry));
    const paints = new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
    let vertex = 0;
    for (const { geometry: { attributes }, name } of parts) {
      const { r, g, b } = colour[name];
      for (let i = 0; i < attributes.position.count; i++) paints.setXYZ(vertex++, r, g, b);
    }
    geometry.setAttribute('color', paints);
    return geometry;
  }
  const helper = new THREE.Object3D();
  class Kit {
    parts = []; lights = []; shades = [];
    put(geometry, name, x, y, z, { rx = 0, ry = 0, rz = 0, glows = false } = {}) {
      if (geometry.index) geometry = geometry.toNonIndexed();
      for (const key of Object.keys(geometry.attributes)) if (key !== 'position' && key !== 'normal') geometry.deleteAttribute(key);
      helper.position.set(x, y, z); helper.rotation.set(rx, ry, rz, 'YXZ'); helper.scale.set(1, 1, 1); helper.updateMatrix();
      geometry.applyMatrix4(helper.matrix);
      (glows ? this.lights : this.parts).push({ geometry, name });
      return this;
    }
    // y is the underside
    box(w, h, d, x, y, z, name, o = {}) {
      const r = o.r ?? min(.04, w / 3, h / 3, d / 3);
      const g = r < .012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, o.smooth ?? 1, r);
      if (!o.centre) g.translate(0, h / 2, 0);
      return this.put(g, name, x, y, z, o);
    }
    can(top, bottom, h, x, y, z, name, o = {}) {
      const g = new THREE.CylinderGeometry(top, bottom, h, o.sides ?? 20);
      if (!o.centre) g.translate(0, h / 2, 0);
      return this.put(g, name, x, y, z, o);
    }
    ball(r, x, y, z, name, o = {}) {
      const g = new THREE.SphereGeometry(r, o.sides ?? 16, o.rings ?? 12);
      if (o.squash) g.scale(1, o.squash, 1);
      return this.put(g, name, x, y, z, o);
    }
    bar(a, b, t, name, o = {}) {
      const g = new THREE.BoxGeometry(t, t, a.distanceTo(b));
      g.lookAt(b.clone().sub(a)); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      return this.put(g, name, 0, 0, 0, o);
    }
    shade(w, d, x, z, { y = .012, blur = .22, a = .34 } = {}) { this.shades.push({ w, d, x, y, z, blur, a }); return this; }
    tree(x, y, z, h) {
      this.can(.05, .07, h * .45, x, y, z, 'wood', { sides: 8 });
      this.ball(h * .3, x, y + h * .62, z, 'foliage').ball(h * .22, x + h * .16, y + h * .5, z + h * .1, 'foliage').ball(h * .2, x - h * .15, y + h * .52, z - h * .08, 'foliage');
      return this.shade(h * .7, h * .7, x, z, { y: y + .015, blur: h * .2, a: .3 });
    }
    pot(x, z, h, y = 0) {
      this.can(.2, .15, .3, x, y, z, 'wall').can(.17, .17, .02, x, y + .29, z, 'slate');
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4, lean = .16 + (i % 3) * .14;
        const g = new THREE.SphereGeometry(.1, 8, 6); g.scale(.8, h * 4.2, .32); g.translate(0, h * .42, 0);
        this.put(g, i % 2 ? 'foliage' : 'lawn', x, y + .28, z, { rx: lean, ry: a });
      }
      return this.shade(.5, .5, x, z, { y: y + .012 });
    }
    addTo(parent) {
      const out = {};
      if (this.parts.length) { out.solid = shadowed(new THREE.Mesh(mergePainted(this.parts), paint)); parent.add(out.solid); }
      if (this.lights.length) { out.glow = new THREE.Mesh(mergePainted(this.lights), glow); parent.add(out.glow); }
      if (this.shades.length) parent.add(contactSheet(this.shades, contact));
      return out;
    }
  }
  function shadowed(mesh, cast = true, receive = true) { mesh.castShadow = cast; mesh.receiveShadow = receive; return mesh; }
  function contactSheet(shades, material) {
    const position = [], at = [], size = [], index = [];
    shades.forEach(({ w, d, x, y, z, blur, a }, i) => {
      const hw = w / 2 + blur, hd = d / 2 + blur;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        position.push(x + sx * hw, y, z + sz * hd); at.push(sx * hw, sz * hd); size.push(w / 2, d / 2, blur, a);
      }
      const n = i * 4; index.push(n, n + 2, n + 1, n, n + 3, n + 2);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2));
    g.setAttribute('size', new THREE.Float32BufferAttribute(size, 4));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, material); mesh.renderOrder = 1;
    return mesh;
  }
  function instanced(geometry, material, count, cast = true) {
    const mesh = shadowed(new THREE.InstancedMesh(geometry, material, count), cast);
    mesh.frustumCulled = false;
    return mesh;
  }

  /* ---------- Textures drawn in code ---------- */
  function drawing(w, h, draw) {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
    const redraw = () => { const c = canvas.getContext('2d'); c.clearRect(0, 0, w, h); c.save(); draw(c, w, h); c.restore(); texture.needsUpdate = true; };
    redraw();
    return { texture, redraw };
  }
  const css = (name) => '#' + colour[name].getHexString();
  const typeface = getComputedStyle(stage).fontFamily;
  const font = (px, weight = 600) => `${weight} ${px}px ${typeface}`;
  function label(text, w, h, ink, { size = .62, plate = false } = {}) {
    const px = 220, { texture } = drawing(Math.round(w * px), Math.round(h * px), (c, cw, ch) => {
      c.font = font(ch * size); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (plate) { // a clear patch, so lettering stays readable on hatching
        const across = c.measureText(text).width + ch * .5;
        c.fillStyle = css('paper'); c.beginPath(); c.roundRect((cw - across) / 2, ch * .06, across, ch * .88, ch * .16); c.fill();
      }
      c.fillStyle = css(ink);
      c.fillText(text, cw / 2, ch * .54, cw * .94);
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: .9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  }

  /* ---------- Springs ---------- */
  const springs = [];
  class Spring {
    constructor(value = 0, stiffness = 80, bounce = .65) { this.v = this.t = value; this.s = 0; this.k = stiffness; this.c = 2 * bounce * Math.sqrt(stiffness); springs.push(this); }
    step(dt) { this.s += (this.k * (this.t - this.v) - this.c * this.s) * dt; this.v += this.s * dt; }
    snap() { this.v = this.t; this.s = 0; }
  }

  /* ---------- Stage ---------- */
  // Labels are drawn into textures, so give the typeface a moment to arrive.
  const wait = new Promise((resolve) => { setTimeout(resolve, 1200); });
  await Promise.race([Promise.all([400, 600].map((w) => document.fonts.load(font(20, w)))), wait]).catch(() => {});
  if (signal.aborted || !document.createElement('canvas').getContext('webgl2')) return false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(15, 1, 10, 200);
  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 5, far: 70 });
  key.shadow.bias = -.0006; key.shadow.normalBias = .035; key.shadow.radius = 4;
  const sky = new THREE.HemisphereLight();
  scene.add(key, key.target, sky);
  function buildEnvironment() {
    const generator = new THREE.PMREMGenerator(renderer);
    scene.environment = generator.fromScene(new RoomEnvironment(), .04).texture;
    generator.dispose();
  }
  buildEnvironment();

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
    const rim = [[0, -.62], [PLINTH - .16, -.62], [PLINTH, -.5], [PLINTH, -.12], [PLINTH - .12, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    kit.put(new THREE.LatheGeometry(rim, 96), 'wall', 0, 0, 0).can(PLINTH - .9, PLINTH - .9, .4, 0, -1, 0, 'slate', { sides: 72 });
    for (let i = 0; i < 90; i++) { const a = i / 90 * PI * 2, big = i % 15 === 0; kit.box(big ? .09 : .035, big ? .26 : .15, .02, sin(a) * PLINTH, -.44, cos(a) * PLINTH, big ? 'accent' : 'steel', { ry: a, r: 0 }); }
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
  // The figure in ink is always you, the owner's representative.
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
  const crowd = (() => {
    const body = new Kit(), head = new Kit(), hat = new Kit();
    const profile = [[0, 0], [.27, 0], [.31, .04], [.3, .3], [.23, .72], [.17, .9], [.09, .97], [0, .98]].map(([x, y]) => new THREE.Vector2(x, y));
    body.put(new THREE.LatheGeometry(profile, 24), 'white', 0, 0, 0);
    for (const s of [-1, 1]) { const arm = new THREE.CapsuleGeometry(.062, .36, 4, 10); arm.translate(0, -.2, 0); body.put(arm, 'white', s * .2, .82, .02, { rz: s * .32, rx: -.35 }); }
    head.ball(.235, 0, 0, 0, 'white', { sides: 24, rings: 18 });
    for (const s of [-1, 1]) head.ball(.028, s * .085, .02, .218, 'ink', { sides: 8, rings: 6 });
    hat.put(new THREE.SphereGeometry(.262, 24, 10, 0, PI * 2, 0, PI / 2), 'white', 0, .05, -.01).can(.31, .32, .035, 0, .04, .03, 'white', { sides: 24 }).box(.07, .03, .46, 0, .285, -.01, 'white', { r: .01 });
    const make = (kit) => { const mesh = instanced(mergePainted(kit.parts), paint, people.length); scene.add(mesh); return mesh; };
    return { body: make(body), head: make(head), hat: make(hat) };
  })();

  /* ---------- Bubbles and markers: thick little signs that turn to face you ---------- */
  const signs = [];
  class Sign {
    constructor(floor, text, { fill = 'paper', ink = 'ink', x = 0, y = 0, z = 0, h = .46, lean = 0, most = 1.75 }) {
      const probe = document.createElement('canvas').getContext('2d'); probe.font = font(100);
      const w = max(h * 1.15, probe.measureText(text).width / 100 * h * .56 + h * .62), r = min(.17, h / 2), b = .15, s = new THREE.Shape(), o = w * lean;
      s.moveTo(-w / 2 + r, b);
      s.lineTo(-.11 - o, b); s.lineTo(-o, 0); s.lineTo(.11 - o, b);
      s.lineTo(w / 2 - r, b); s.absarc(w / 2 - r, b + r, r, -PI / 2, 0); s.lineTo(w / 2, b + h - r); s.absarc(w / 2 - r, b + h - r, r, 0, PI / 2);
      s.lineTo(-w / 2 + r, b + h); s.absarc(-w / 2 + r, b + h - r, r, PI / 2, PI); s.lineTo(-w / 2, b + r); s.absarc(-w / 2 + r, b + r, r, PI, PI * 1.5);
      const g = new THREE.ExtrudeGeometry(s, { depth: .07, bevelThickness: .02, bevelSize: .02, bevelSegments: 2, curveSegments: 8 });
      g.translate(o, .02, -.09);
      this.body = shadowed(new THREE.Mesh(g, flat(fill)));
      this.text = label(text, w, h, ink, { size: .56 });
      this.text.material = new THREE.MeshBasicMaterial({ map: this.text.material.map, transparent: true, toneMapped: false, depthWrite: false });
      this.text.position.set(o, b + h / 2 + .02, .008); this.text.renderOrder = 3;
      this.group = new THREE.Group(); this.group.add(this.body, this.text);
      this.group.position.set(x, y, z); this.home = y; this.most = most;
      this.show = new Spring(0, 150, .48);
      floors[floor].group.add(this.group);
      signs.push(this);
    }
  }
  const pins = [['permits', -1.05, .8], ['after', .05, 1.4], ['freight', 1.15, .35]].map(([k, x, z]) => new Sign(0, SCOPE[k].name, { x, y: plan.top + .16, z, fill: 'paper', ink: 'accent', h: .4, most: 1.4 }));
  pins.forEach((p, i) => { p.key = Object.keys(SCOPE)[i]; p.lift = new Spring(0, 130, .4); });
  const askSigns = RFIS.map((r, i) => new Sign(1, r.q, { x: seats[i].x, y: 1.72, z: seats[i].z, lean: [.36, .1, 0][i] }));
  const replySigns = RFIS.map((r) => new Sign(1, r.short, { x: HOST.x - .1, y: 1.55, z: HOST.z, fill: 'graphite', ink: 'paper', lean: -.22 }));
  const idleAsk = new Sign(1, '?', { x: 0, y: 1.72, z: 0, h: .6, most: 1.2 }), idleReply = new Sign(1, '✓', { x: HOST.x, y: 1.5, z: HOST.z, h: .6, most: 1.2, fill: 'graphite', ink: 'paper' });

  /* ---------- Small extras: guide rods, drawer rails, confetti ---------- */
  const rods = instanced(new THREE.CylinderGeometry(.025, .025, 1, 8), flat('accent'), 4, false);
  const rails = instanced(new THREE.BoxGeometry(.14, .1, 1), flat('steel'), 2);
  const confetti = instanced(new THREE.PlaneGeometry(.12, .18), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 }), 90, false);
  scene.add(rods, rails, confetti);
  const bits = Array.from({ length: 90 }, () => ({ p: vec(0, -99, 0), v: vec(0, 0, 0), spin: random(3, 9), life: 0 }));

  /* ---------- Room lights ---------- */
  const lamps = [0, 1, 2, 3].map((i) => { const l = new THREE.PointLight(0xffffff, 0, 9, 1.6); floors[i].group.add(l); l.position.set(.2, i === 3 ? 2.5 : 2.35, i === 3 ? 1 : .5); return l; });

  key.color.copy(colour.wall); key.intensity = 2.55;
  sky.color.copy(colour.wall); sky.groundColor.copy(colour.haze); sky.intensity = 1.05;
  scene.environmentIntensity = .4;
  lamps.forEach((l) => l.color.copy(colour.lamp));
  facade.glassMaterial.opacity = .34;
  contact.uniforms.ink.value.copy(colour.ink); contact.uniforms.strength.value = .62;
  plan.reader.material.color.copy(colour.lamp);
  meeting.planes.material.color.copy(colour.leader); meeting.piles.material.color.copy(colour.paper);
  people.forEach((p, i) => { crowd.body.setColorAt(i, colour[p.c]); crowd.head.setColorAt(i, colour.peg); crowd.hat.setColorAt(i, colour.paper); });
  bits.forEach((b, i) => confetti.setColorAt(i, colour[['accent', 'pale', 'paper', 'foliage', 'slate'][i % 5]]));

  /* ---------- View: the camera circles the model, the light goes with it ---------- */
  const view = {
    turn: new Spring(.72, 30, .9), rise: new Spring(.36, 30, .95), scale: new Spring(40, 34, .92),
    x: new Spring(0, 34, .92), y: new Spring(5, 34, .92), z: new Spring(0, 34, .92), sx: new Spring(0, 34, .95), sy: new Spring(0, 34, .95),
    lookX: new Spring(0, 22, .95), lookY: new Spring(0, 22, .95), // leans towards the cursor
    markers: new Spring(0, 40, .9), offset: 0,
  };
  const facing = () => view.turn.v + view.lookX.v;
  const wideLayout = matchMedia(TOUR_WIDE);
  let size = { w: 1, h: 1, wide: true, frame: 0 }, hovered = null;
  let markerWidth = 0; // widest floor marker, name included
  // Horizontal edges of the text and the card, in stage pixels
  const edges = (el) => { const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect(); return { left: a.left - b.left, right: a.right - b.left }; };
  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight, wide = wideLayout.matches, frame = edges(intro).left, open = page.open;
    if (w !== size.w || h !== size.h) { renderer.setSize(w, h, false); camera.aspect = w / h; }
    size = { w, h, wide, frame };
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
    view.markers.t = open === null ? 0 : 1;
  }
  const eye = vec(0, 0, 0);
  function placeCamera() {
    const a = facing(), e = view.rise.v + view.lookY.v, { w, h } = size;
    const away = h / 2 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * view.scale.v);
    eye.set(view.x.v, view.y.v, view.z.v);
    camera.position.set(sin(a) * cos(e), sin(e), cos(a) * cos(e)).multiplyScalar(away).add(eye);
    camera.near = max(1, away - 40); camera.far = away + 60;
    camera.lookAt(eye);
    camera.setViewOffset(w, h, w / 2 - view.sx.v, h / 2 - view.sy.v, w, h);
    camera.updateMatrixWorld();
    const focus = vec(eye.x * .5, 5, eye.z * .5), b = a - .95;
    key.target.position.copy(focus);
    key.position.set(sin(b) * .62, .8, cos(b) * .62).multiplyScalar(36).add(focus);
  }
  const project = (v) => { v.project(camera); return { x: (v.x + 1) / 2 * size.w, y: (1 - v.y) / 2 * size.h }; };

  /* ---------- What happens when ---------- */
  let begun = false; // the clock starts when the building is properly in view
  let time = 0, openedAt = 0, questionAt = 0, beamAt = null, still = calm.matches;
  // Until someone opens a floor, the floors take turns sliding out a little, so
  // it shows that they move. `quietUntil` holds that back while a visitor is busy.
  let taught = false, quietUntil = 3.4, peeking = null;
  const wrapTo = (angle, near) => angle + PI * 2 * Math.round((near - angle) / (PI * 2));
  function change() {
    openedAt = time;
    if (page.open !== null) taught = begun = true;
    view.offset = 0;
    if (page.open !== null) view.turn.t = wrapTo(BEST_ANGLE[page.open], view.turn.v);
    else view.turn.s = 0;
    if (page.open === 1) questionAt = time + .7;
    beamAt = page.open === 3 ? time + 1.1 : null; beam.landed = false;
    hovered = null;
    layout();
  }
  on(events, 'open', () => { if (still) fade(change); else { change(); invalidate(); } });
  on(events, 'question', () => { layout(); questionAt = max(time, openedAt + .7); invalidate(); });
  on(events, 'clause', () => { layout(); pins.forEach((p) => { if (p.key === page.clause) p.lift.s += 4; }); invalidate(); });
  on(events, 'bids', () => { layout(); if (still) fade(() => {}); else invalidate(); });
  on(events, 'beam', () => {
    if (still) return;
    beamAt = time + (beam.landed ? .9 : .1); beam.landed = false; invalidate();
  });
  function fade(action) { // reduced motion: a quick fade replaces every move
    canvas.style.opacity = 0;
    setTimeout(() => { action(); springs.forEach((s) => s.snap()); invalidate(); canvas.style.opacity = ''; }, 170);
  }

  const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler(), scaleV = vec(1, 1, 1), at = vec(0, 0, 0);
  const setInstance = (mesh, i, x, y, z, rx, ry, rz, sx, sy, sz) => mesh.setMatrixAt(i, matrix.compose(at.set(x, y, z), quat.setFromEuler(euler.set(rx, ry, rz, 'YXZ')), scaleV.set(sx, sy, sz)));

  function targets(dt) {
    const { open } = page;
    const turnOf = time - quietUntil, idle = !taught && !still && open === null && hovered === null && !drag && turnOf > 0;
    const was = peeking;
    peeking = idle && turnOf % 3.2 < 1.9 ? Math.floor(turnOf / 3.2) % 4 : null;
    if (peeking !== null && peeking !== was) greet(peeking);
    floors.forEach((f, k) => {
      if (time > .25 + k * .26) f.drop.t = 0; // the opening: floors land one after another
      if (!f.landed && f.drop.v < .06) { f.landed = true; people.forEach((p) => { if (p.f === k) p.hop.s += random(1.4, 2.2); }); }
      f.lift.t = floors.some((g, i) => i < k && (open === i || g.out.v > .5)) ? LIFT : 0;
      const clear = k === 3 || floors[k + 1].lift.v > LIFT * .5;
      f.out.t = open === k && (clear || still) ? SLIDE[k] : 0;
      f.nudge.t = (hovered === k && open !== k) || peeking === k ? (open === null && !still ? 1.5 : .5) : 0;
      f.hot.t = hovered === k || peeking === k ? 1 : open === k ? .55 : 0;
    });
    facade.panels.forEach((p) => { p.rise.t = p.normal.x * sin(facing() + p.offset) + p.normal.z * cos(facing() + p.offset) > .06 || time < 1 + p.floor * .3 ? 0 : 1; });
    if (still) facade.panels.forEach((p) => { p.rise.t = p.normal.x * sin(view.turn.v) + p.normal.z * cos(view.turn.v) > .06 ? 0 : 1; });

    const since = still ? 99 : time - openedAt;
    plan.spread.t = open === 0 && since > .55 ? 1 : .5;
    pins.forEach((p, i) => { p.show.t = open === 0 && since > 1.35 + i * .16 ? 1 : 0; p.lift.t = page.clause === p.key ? 1 : 0; });
    tally.scale.t = open === 2 && since > .35 ? .0086 : .0041;
    const best = BIDS.indexOf(ranking()[0]);
    tally.lead.forEach((s, i) => { s.t = i === best ? 1 : 0; });
    tally.extras.forEach((e) => { e.moved.t = page.added.has(e.key) ? 1 : 0; });

    // Questions
    const asked = still ? 99 : time - questionAt, loop = still ? 2 : time % 9, turn = still ? 1 : Math.floor(time / 9) % 3;
    askSigns.forEach((s, i) => { s.show.t = open === 1 && i === page.question && asked > 0 ? 1 : 0; });
    replySigns.forEach((s, i) => { s.show.t = open === 1 && i === page.question && asked > 1.1 ? 1 : 0; });
    idleAsk.group.position.x = seats[turn].x; idleAsk.group.position.z = seats[turn].z;
    idleAsk.show.t = open !== 1 && loop > .6 && loop < 7.6 ? 1 : 0; idleReply.show.t = open !== 1 && loop > 2.2 - (still ? 1 : 0) && loop < 7.9 ? 1 : 0;
    meeting.since = asked;
    const answered = open === 1 ? page.question + (asked > 1.1 ? 1 : 0) : 0;
    if (answered !== answers) { answers = answered; meeting.board.redraw(); }

    // Beam
    const hoisting = beamAt !== null && !beam.landed;
    beam.down = still ? (open === 3 ? 1 : 0) : beam.landed ? 1 : hoisting ? smooth((time - beamAt) / 2.3) : max(0, beam.down - dt * .8);
    if (still) beam.landed = open === 3;
    else if (hoisting && beam.down >= 1) land();
    else if (beam.landed && open !== 3 && time > beam.until) { beam.landed = false; beamAt = null; } // back up for the next one

    // Hoist: goes to the floor you point at, otherwise makes its rounds
    const wanted = hovered ?? open;
    if (wanted !== null) site.stop = wanted; else if ((site.wait -= dt) < 0) { site.wait = random(4, 7); site.stop = Math.floor(random(0, 4)); }
    site.lift.t = min(9.3, floorY(site.stop) + floors[site.stop].lift.t);
  }
  const greet = (floor) => people.forEach((p) => { if (p.f === floor) p.hop.s += random(1.8, 2.8); });
  function land() {
    beam.landed = true; beam.until = time + 3.6; onBeamLanded();
    floors[3].lift.s -= 1.6;
    people.forEach((p) => { if (p.f === 3) p.hop.s += random(3.2, 4.4); });
    const g = floors[3].group.position;
    bits.forEach((b) => { b.p.set(g.x + FRAME.x + random(-2, 2), g.y + FRAME.h + .2, g.z + FRAME.z + FRAME.d / 2 + random(-.2, .2)); b.v.set(random(-2, 2), random(2.4, 6), random(-1.4, 2.4)); b.life = random(2.4, 4); });
  }

  function pose(dt) {
    const t = still ? 0 : time;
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
      else { setInstance(facade.meshes.framed, wi, x, g.y, z, 0, p.ry, 0, wide, min(h, 1), h ? 1 : 0); facade.meshes.glass.setMatrixAt(wi++, matrix); }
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
      if (f >= 1 && f !== seat.f && seat.f !== undefined && page.open === 1 && !still) people.find((p) => p.f === 1 && p.x === seat.x).hop.s += 1.4;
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
      const breath = sin(t * 1.9 + p.phase), hop = max(0, p.hop.v), squash = 1 + breath * .012 - min(0, p.hop.v) * -.5;
      const talking = p.f === 1 && page.open === 1 && ((p.c === 'accent' && meeting.since > 1.1 && meeting.since < 2.6) || (p.x === seats[page.question].x && meeting.since > 0 && meeting.since < 1.2)) ? 1 : 0;
      const sway = sin(t * .8 + p.phase) * .05 + talking * sin(t * 14) * .05, face = p.ry + sin(t * .45 + p.phase) * .12;
      const px = bx + p.x, py = by + p.y + .02 + hop + (p.f === 3 ? .05 : 0), pz = bz + p.z;
      setInstance(crowd.body, i, px, py, pz, p.lean, face, sway, 1.04, 1.1 * squash, 1.04);
      const reach = 1.27 * squash, look = face + sin(t * .7 + p.phase * 2) * p.looks;
      const hx = px + sin(face) * sin(p.lean) * reach - cos(face) * sin(sway) * reach, hz = pz + cos(face) * sin(p.lean) * reach + sin(face) * sin(sway) * reach, hy = py + reach * cos(p.lean);
      setInstance(crowd.head, i, hx, hy, hz, p.lean * 1.5 + breath * .02, look, sway * .6, 1.08, 1.08, 1.08); crowd.head.getMatrixAt(i, matrix);
      if (!p.hat) matrix.scale(scaleV.set(0, 0, 0));
      crowd.hat.setMatrixAt(i, matrix);
    });
    for (const mesh of Object.values(crowd)) mesh.instanceMatrix.needsUpdate = true;

    // Crane: jib, trolley, rope and beam
    const g3 = floors[3].group.position, d = beam.down, swing = 1 - d;
    const slotX = g3.x + FRAME.x, slotZ = floors[3].out.t + FRAME.z + FRAME.d / 2;
    const wander = page.open === null && !still ? 1 : 0, wx = slotX + wander * sin(t * .23) * 1.1, wz = slotZ - 1.1 * wander + wander * cos(t * .19) * .9;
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
    if (!still) {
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
      setInstance(confetti, i, b.p.x, b.p.y, b.p.z, air * time * b.spin + 1.5, i, air * time * b.spin * .6, k, k, k);
    });
    confetti.instanceMatrix.needsUpdate = true;
  }
  const tint = new THREE.Color();

  /* ---------- HTML pinned to the model: level markers and price tags ---------- */
  const corner = vec(0, 0, 0);
  function placeLabels() {
    const m = clamp(view.markers.v), columnX = size.w - size.frame - markerWidth;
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
    if (page.open === null && !still) {
      box.setFromObject(site.truck).expandByScalar(.35);
      if (ray.ray.intersectBox(box, hit) && hit.distanceTo(ray.ray.origin) < near) return { toy: 'truck' };
      if (floor === null) {
        box.min.set(CRANE.x - .7, 0, CRANE.z - .7); box.max.set(CRANE.x + .7, crane.upper.position.y + 1.6, CRANE.z + .7);
        if (ray.ray.intersectBox(box, hit) || ray.ray.intersectBox(box.setFromObject(beam.group).expandByScalar(.3), hit) || ray.intersectObject(crane.jib, true).length) return { toy: 'crane' };
      }
    }
    return { floor };
  }
  function play(toy) {
    if (toy === 'truck') site.dash.t = 2.4;
    else if (beamAt === null) { beamAt = time + .1; beam.landed = false; }
  }
  let drag = null, tap = false;
  // The model leans towards the cursor, wherever on the screen that is
  on(window, 'pointermove', (e) => {
    if (e.pointerType !== 'mouse' || still || drag) return;
    const r = canvas.getBoundingClientRect(), much = page.open === null ? 1 : .4;
    view.lookX.t = -clamp((e.clientX - r.left - view.sx.v) / (r.width / 2), -1, 1) * .3 * much;
    view.lookY.t = clamp((e.clientY - r.top - view.sy.v) / (r.height / 2), -1, 1) * -.1 * much;
  });
  on(document.documentElement, 'pointerleave', () => { view.lookX.t = view.lookY.t = 0; });
  on(canvas, 'pointerdown', (e) => {
    if (e.button) return;
    drag = { x: e.clientX, y: e.clientY, last: e.clientX, at: e.timeStamp, moved: false, speed: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  on(canvas, 'pointermove', (e) => {
    if (drag) {
      if (!drag.moved && abs(e.clientX - drag.x) > 6) { drag.moved = true; drag.last = e.clientX; stage.toggleAttribute('data-dragging', true); hover(null); }
      if (drag.moved) {
        const step = -(e.clientX - drag.last) * (size.wide ? .0062 : .0085), gone = max(1, e.timeStamp - drag.at) / 1000;
        drag.last = e.clientX; drag.at = e.timeStamp; drag.speed = lerp(drag.speed, step / gone, .4);
        if (page.open === null) { view.turn.v += step; view.turn.t = view.turn.v; } else view.offset += step * (abs(view.offset) > .7 && step * view.offset > 0 ? .35 : 1);
        invalidate();
      }
    } else if (e.pointerType === 'mouse') {
      const { floor = null, extra, toy } = pick(e);
      hover(floor === page.open ? null : floor);
      stage.toggleAttribute('data-over', !!extra || !!toy || (floor !== null && floor !== page.open));
      if (extra && !still) extra.side.t = 1;
      tally.extras.forEach((x) => { if (x !== extra) x.side.t = 0; });
    }
  });
  const release = (e) => {
    if (!drag) return;
    const { moved, speed } = drag;
    tap = e.type === 'pointerup' && !moved && abs(e.clientY - drag.y) < 8;
    drag = null; stage.removeAttribute('data-dragging'); quietUntil = time + 5;
    if (moved && page.open === null && !still) view.turn.s = clamp(speed, -5, 5);
  };
  // Opening a floor moves the page. Doing that before the click has gone out would
  // send the click to whatever slid under the finger.
  on(canvas, 'click', (e) => {
    if (!tap) return;
    tap = false;
    const { floor, extra, toy } = pick(e);
    if (extra) toggleScope(extra.key); else if (toy) play(toy); else if (floor !== page.open) openFloor(floor);
  });
  on(canvas, 'pointerup', release);
  on(canvas, 'pointercancel', release);
  on(canvas, 'pointerleave', () => { if (!drag) hover(null); });
  function hover(i) {
    if (hovered === i) return;
    if (i !== null && !still) greet(i);
    hovered = i; quietUntil = time + 5; invalidate();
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
      if (still) { view.turn.v += way * .3; view.turn.t = view.turn.v; invalidate(); } else view.turn.s += way * 1.1;
    });
  });

  /* ---------- Loop: runs only while the stage is on screen and the tab is visible ---------- */
  let frame = 0, last = 0, seen = true, lost = false, live = false, slow = 0, quality = 2;
  function setQuality() {
    renderer.setPixelRatio(min(devicePixelRatio, quality)); renderer.setSize(size.w, size.h, false);
  }
  function invalidate() { if (!frame && seen && !lost && !document.hidden && !signal.aborted) { frame = requestAnimationFrame(draw); } }
  function step(dt) {
    if (begun) time += dt;
    targets(dt);
    for (let left = dt; left > 1e-5; left -= 1 / 120) { const h = min(left, 1 / 120); for (const s of springs) if (s !== view.turn) s.step(h); }
    if (page.open === null) {
      // Slow idle turn, which pauses while someone is choosing a floor
      if (!drag) { const idle = hovered === null ? .16 : 0; view.turn.s += (idle - view.turn.s) * (1 - Math.exp(-2.2 * dt)); view.turn.v += view.turn.s * dt; }
      view.turn.t = view.turn.v;
    } else {
      if (!drag) view.offset = clamp(view.offset, -.75, .75);
      const goal = view.turn.t; view.turn.t = goal + view.offset;
      for (let left = dt; left > 1e-5; left -= 1 / 120) view.turn.step(min(left, 1 / 120));
      view.turn.t = goal;
    }
  }
  function draw(now) {
    frame = 0;
    const real = (now - last) / 1000, dt = clamp(real, 0, .05);
    last = now;
    if (still) {
      if (page.open !== null) view.turn.v = view.turn.t + clamp(view.offset, -.75, .75);
      for (let i = 0; i < 3; i++) { targets(0); springs.forEach((s) => { if (s !== view.turn) s.snap(); }); pose(0); }
    } else {
      step(dt);
    }
    placeCamera(); pose(still ? 0 : dt); placeLabels();
    renderer.render(scene, camera);
    if (!live) { live = true; onLive(true); }
    if (still) return;
    // Trade sharpness for smoothness on slow machines
    slow = real < .2 ? lerp(slow, real, .05) : slow;
    if (slow > .027 && time > 3 && quality > 1) { quality -= .5; slow = 0; setQuality(); }
    invalidate();
  }
  const wake = () => { last = performance.now(); invalidate(); };
  const onScreen = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting; begun ||= entry.intersectionRatio >= .4;
    if (seen) wake();
  }, { threshold: [0, .4] });
  onScreen.observe(stage);
  on(document, 'visibilitychange', wake);
  const onResize = new ResizeObserver(() => {
    layout(); setQuality();
    if (still || time < .1) Object.values(view).forEach((s) => s.snap?.());
    // Resizing wipes the canvas, and this runs too late in the frame for the loop to refill it
    if (live) { placeCamera(); placeLabels(); renderer.render(scene, camera); }
    invalidate();
  });
  onResize.observe(stage);
  on(calm, 'change', () => { still = calm.matches; view.lookX.t = view.lookY.t = 0; springs.forEach((s) => s.snap()); wake(); });
  on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0; live = false; onLive(false); });
  on(canvas, 'webglcontextrestored', () => { lost = false; buildEnvironment(); wake(); });

  /* ---------- Opening: the floors drop into place ---------- */
  layout(); setQuality();
  // 5.2 is as far as the crane's mast telescopes. Stacked, they start at the stage's upper edge.
  const air = size.wide ? 5.2 : clamp(view.sy.t / view.scale.t - 9.4, 0, 5.2);
  Object.values(view).forEach((s) => s.snap?.());
  // Once the drawing is up, the building already stands, so it does not fall into place again
  if (!still && !tour.drawn()) floors.forEach((f, i) => { f.drop.v = f.drop.t = air * [0, .5, .84, 1][i]; f.landed = i === 0; });
  if (page.open !== null) change();
  wake();

  on(signal, 'abort', () => {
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
  return true;
}
