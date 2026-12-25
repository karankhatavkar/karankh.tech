// What the 3D models on the home page are made with: the palette, the paint, a kit
// for small parts, springs, signs, people, the lights and the camera. The RFP
// building (lib/rfp) and the EdgarBrief filing tower (lib/edgar) both start here,
// which is why they look like two models from one workshop. `run.js` next to this
// file handles dragging and the frame loop.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const { sin, cos, PI, min, max } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const vec = (x, y, z) => new THREE.Vector3(x, y, z);
/** The same sequence on every visit, so the models never shuffle their shelves. */
export const dice = (seed = 7) => (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

/** Null where WebGL 2 is missing, or when `signal` aborts first. */
export async function openStudio({ stage, canvas, signal, calm }) {
  // Theme tokens are oklch(), which three.js cannot parse, so the browser converts them.
  const pixel = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const token = (name) => {
    pixel.fillStyle = getComputedStyle(stage).getPropertyValue(`--${name}`).trim(); pixel.fillRect(0, 0, 1, 1);
    const [r, g, b] = pixel.getImageData(0, 0, 1, 1).data;
    return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  };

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
    /** The round base every model stands on, with a scale marked along its rim. */
    turntable(radius) {
      const rim = [[0, -.62], [radius - .16, -.62], [radius, -.5], [radius, -.12], [radius - .12, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
      this.put(new THREE.LatheGeometry(rim, 96), 'wall', 0, 0, 0).can(radius - .9, radius - .9, .4, 0, -1, 0, 'slate', { sides: 72 });
      for (let i = 0; i < 90; i++) { const a = i / 90 * PI * 2, big = i % 15 === 0; this.box(big ? .09 : .035, big ? .26 : .15, .02, sin(a) * radius, -.44, cos(a) * radius, big ? 'accent' : 'steel', { ry: a, r: 0 }); }
      return this;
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
  if (signal.aborted || !document.createElement('canvas').getContext('webgl2')) return null;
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
  key.color.copy(colour.wall); key.intensity = 2.55;
  sky.color.copy(colour.wall); sky.groundColor.copy(colour.haze); sky.intensity = 1.05;
  scene.environmentIntensity = .4;
  contact.uniforms.ink.value.copy(colour.ink); contact.uniforms.strength.value = .62;
  function buildEnvironment() {
    const generator = new THREE.PMREMGenerator(renderer);
    scene.environment = generator.fromScene(new RoomEnvironment(), .04).texture;
    generator.dispose();
  }
  buildEnvironment();

  /* ---------- Bubbles and markers: thick little signs that turn to face you ---------- */
  const signs = [];
  class Sign {
    constructor(parent, text, { fill = 'paper', ink = 'ink', x = 0, y = 0, z = 0, h = .46, lean = 0, most = 1.75 }) {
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
      parent.add(this.group);
      signs.push(this);
    }
  }

  /* ---------- People: pegs with arms, eyes and, on site, a hard hat ---------- */
  // Each needs ry, c (colour), lean, looks, phase and hop. The figure in ink is always
  // the visitor: the owner's representative in the building, the analyst at EdgarBrief.
  function crowdOf(people) {
    const body = new Kit(), head = new Kit(), hat = new Kit();
    const profile = [[0, 0], [.27, 0], [.31, .04], [.3, .3], [.23, .72], [.17, .9], [.09, .97], [0, .98]].map(([x, y]) => new THREE.Vector2(x, y));
    body.put(new THREE.LatheGeometry(profile, 24), 'white', 0, 0, 0);
    for (const s of [-1, 1]) { const arm = new THREE.CapsuleGeometry(.062, .36, 4, 10); arm.translate(0, -.2, 0); body.put(arm, 'white', s * .2, .82, .02, { rz: s * .32, rx: -.35 }); }
    head.ball(.235, 0, 0, 0, 'white', { sides: 24, rings: 18 });
    for (const s of [-1, 1]) head.ball(.028, s * .085, .02, .218, 'ink', { sides: 8, rings: 6 });
    hat.put(new THREE.SphereGeometry(.262, 24, 10, 0, PI * 2, 0, PI / 2), 'white', 0, .05, -.01).can(.31, .32, .035, 0, .04, .03, 'white', { sides: 24 }).box(.07, .03, .46, 0, .285, -.01, 'white', { r: .01 });
    const make = (kit) => { const mesh = instanced(mergePainted(kit.parts), paint, people.length); scene.add(mesh); return mesh; };
    const meshes = { body: make(body), head: make(head), hat: make(hat) };
    people.forEach((p, i) => { meshes.body.setColorAt(i, colour[p.c]); meshes.head.setColorAt(i, colour.peg); meshes.hat.setColorAt(i, colour.paper); });
    const head2 = new THREE.Matrix4(), none = vec(0, 0, 0);
    /** Stands person `i` at x, y, z, breathing and looking about. `t` is the time, `sway` a restless extra. */
    function stand(p, i, x, y, z, t, sway = 0) {
      const breath = sin(t * 1.9 + p.phase), squash = 1 + breath * .012 - min(0, p.hop.v) * -.5;
      sway += sin(t * .8 + p.phase) * .05;
      const face = p.ry + sin(t * .45 + p.phase) * .12, py = y + max(0, p.hop.v);
      setInstance(meshes.body, i, x, py, z, p.lean, face, sway, 1.04, 1.1 * squash, 1.04);
      const reach = 1.27 * squash, look = face + sin(t * .7 + p.phase * 2) * p.looks;
      const hx = x + sin(face) * sin(p.lean) * reach - cos(face) * sin(sway) * reach, hz = z + cos(face) * sin(p.lean) * reach + sin(face) * sin(sway) * reach, hy = py + reach * cos(p.lean);
      setInstance(meshes.head, i, hx, hy, hz, p.lean * 1.5 + breath * .02, look, sway * .6, 1.08, 1.08, 1.08); meshes.head.getMatrixAt(i, head2);
      if (!p.hat) head2.scale(none);
      meshes.hat.setMatrixAt(i, head2);
    }
    const update = () => { for (const mesh of Object.values(meshes)) mesh.instanceMatrix.needsUpdate = true; };
    return { stand, update };
  }

  /* ---------- View: the camera circles the model, the light goes with it ---------- */
  const view = {
    turn: new Spring(.72, 30, .9), rise: new Spring(.36, 30, .95), scale: new Spring(40, 34, .92),
    x: new Spring(0, 34, .92), y: new Spring(5, 34, .92), z: new Spring(0, 34, .92), sx: new Spring(0, 34, .95), sy: new Spring(0, 34, .95),
    lookX: new Spring(0, 22, .95), lookY: new Spring(0, 22, .95), // leans towards the cursor
    offset: 0, // how far someone has dragged a model that holds its angle
  };
  const eye = vec(0, 0, 0);
  function placeCamera() {
    const a = view.turn.v + view.lookX.v, e = view.rise.v + view.lookY.v, { w, h } = size;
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

  /* ---------- What a scene and its loop share ---------- */
  const size = { w: 1, h: 1, wide: true, frame: 0 };
  /** Reads the stage's size. `frame` is the page's left inset, taken from the text. */
  function measure(intro, wide) {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w !== size.w || h !== size.h) { renderer.setSize(w, h, false); camera.aspect = w / h; }
    Object.assign(size, { w, h, wide, frame: edges(intro).left });
  }
  // Horizontal edges of the text and the card, in stage pixels
  function edges(el) { const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect(); return { left: a.left - b.left, right: a.right - b.left }; }
  // `begun` starts the clock once the model is properly in view. `quietUntil` keeps a
  // model from showing off while a visitor is busy with it.
  const clock = { time: 0, begun: false, still: calm.matches, drag: null, quietUntil: 3.4 };
  const setInstance = instanceSetter();

  return {
    colour, paint, glow, flat, contact, hatched, mergePainted, Kit, shadowed, contactSheet, instanced,
    drawing, css, font, label, springs, Spring, signs, Sign, crowdOf, setInstance,
    renderer, scene, camera, buildEnvironment, view, placeCamera, project, size, measure, edges, clock,
  };
}

function instanceSetter() {
  const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler(), scale = vec(1, 1, 1), at = vec(0, 0, 0);
  return (mesh, i, x, y, z, rx, ry, rz, sx, sy, sz) => mesh.setMatrixAt(i, matrix.compose(at.set(x, y, z), quat.setFromEuler(euler.set(rx, ry, rz, 'YXZ')), scale.set(sx, sy, sz)));
}
