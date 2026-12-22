// Kleine Knet-3D-Engine: jeder Frame wird komplett aus der Zeit berechnet (deterministisch, parallel renderbar).
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { T };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
export const out = u => 1 - Math.pow(1 - clamp(u), 3);
export const back = u => { u = clamp(u) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
export const ramp = (s, a, b) => clamp((s - a) / (b - a));
export const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const PI = Math.PI;

// ---------- Material & Grundformen ----------
export function canvasTex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
  if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
}
let clay;
const mats = new Map();
export function M(color, o = {}) {
  if (color && color.isMaterial) return color;
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) {
    clay ??= canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const v = rnd(i) > .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},.05)`; g.beginPath(); g.ellipse(rnd(i + .1) * w, rnd(i + .2) * h, 4 + rnd(i + .3) * 16, 3 + rnd(i + .4) * 6, rnd(i + .5) * 3, 0, 7); g.fill(); }
    }, 2, 2, false);
    const { bump = 1.2, ...rest } = o;
    mats.set(k, new T.MeshStandardMaterial({ color, roughness: .55, bumpMap: bump ? clay : null, bumpScale: bump, ...rest }));
  }
  return mats.get(k);
}
export const tex = (map, o = {}) => new T.MeshStandardMaterial({ map, roughness: .75, ...o });
const SPH = new T.SphereGeometry(1, 28, 20), CYL = new T.CylinderGeometry(1, 1, 1, 20);
export function mesh(geo, m, x = 0, y = 0, z = 0) { const o = new T.Mesh(geo, M(m)); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
export const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(SPH, c, x, y, z); o.scale.set(r * sx, r * sy, r * sz); return o; };
export const box = (w, h, d, c, x, y, z, r = .06) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), c, x, y, z);
export const cyl = (r1, r2, h, c, x, y, z, seg = 24) => mesh(new T.CylinderGeometry(r1, r2, h, seg), c, x, y, z);
export const cone = (r, h, c, x, y, z) => mesh(new T.ConeGeometry(r, h, 18), c, x, y, z);
export const caps = (r, l, c, x, y, z) => mesh(new T.CapsuleGeometry(r, l, 8, 18), c, x, y, z);
export const torus = (R, r, c, x, y, z, arc = PI * 2) => mesh(new T.TorusGeometry(R, r, 10, 32, arc), c, x, y, z);
export const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
export const grp = (...k) => { const g = new T.Group(); k.flat().forEach(o => g.add(o)); return g; };
export const lathe = (pts, c, x, y, z) => { const o = mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 32), c, x, y, z); return o; };
export const tube = (pts, r, c, closed = false) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), closed), 40, r, 10, closed), c);
export function sign(w, h, draw, o = {}) { const pw = 512, ph = Math.round(512 * h / w); const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: canvasTex(pw, ph, draw), roughness: .6, transparent: !!o.alpha, ...(o.glow ? { emissive: 0xffffff, emissiveMap: canvasTex(pw, ph, draw), emissiveIntensity: o.glow } : {}) })); m.receiveShadow = true; return m; }
export const label = (w, h, txt, bg, fg, size = .5, font = 'Lilita One', o) => sign(w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = txt.split('\n'); g.font = `${H * size / L.length}px "${font}"`; L.forEach((t, i) => g.fillText(t, W / 2, H * (i + .5 + (L.length - 1) * .0) / L.length, W * .92)); }, o);

// ---------- Figuren ----------
const Y = new T.Vector3(0, 1, 0), v = (x, y, z) => new T.Vector3(x, y, z);
class Limb { // zwei Segmente mit Gelenk, darf wie Gummi dehnen
  constructor(parent, c1, c2, r, a, b, r2 = r) { this.a = a; this.b = b; this.r = r; this.r2 = r2; this.s1 = mesh(CYL, c1); this.s2 = mesh(CYL, c2); this.j0 = ball(r * 1.12, c1); this.j = ball(r * 1.0, c1); parent.add(this.s1, this.s2, this.j0, this.j); }
  seg(m, p, q, r) { const d = q.clone().sub(p), l = d.length(); m.position.copy(p).addScaledVector(d, .5); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(Y, d.normalize()); }
  solve(S, P, hint) {
    let { a, b } = this; const d = P.clone().sub(S); let l = d.length(); if (l > a + b - .01) { const k = (l + .01) / (a + b); a *= k; b *= k; } d.normalize();
    const x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x));
    const n = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(); const E = S.clone().addScaledVector(d, x).addScaledVector(n, h);
    this.seg(this.s1, S, E, this.r); this.seg(this.s2, E, P, this.r2); this.j0.position.copy(S); this.j.position.copy(E);
  }
}
const arcs = new Map();
let redEye; const redMat = () => redEye ??= new T.MeshStandardMaterial({ roughness: .25, map: canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#ffd3cf'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(214,40,48,.75)'; for (let i = 0; i < 70; i++) { let x = rnd(i) * w, y = rnd(i + .3) * h; g.lineWidth = 1 + rnd(i + .6) * 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd(i + k * .17) - .5) * 40; y += (rnd(i + k * .29) - .5) * 40; g.lineTo(x, y); } g.stroke(); } }) });
const FACES = { neutral: {}, sweet: { mouth: .8, lid: .22, browY: .04 }, happy: { mouth: 1, lid: .12, browY: .06 }, angry: { mouth: -.7, lid: .3, brow: .45, browY: -.05 }, shock: { mouth: -.3, lid: 0, browY: .13, eye: 1.18, open: .55, pupil: .7 }, sus: { mouth: -.25, lid: .48, brow: .2 }, sad: { mouth: -1, lid: .3, brow: -.4, browY: .03 }, evil: { mouth: .9, lid: .42, brow: .42, browY: -.03 }, dead: { mouth: -.1, lid: .5 }, fear: { mouth: -.8, lid: 0, brow: -.4, browY: .1, eye: 1.12, pupil: .6 }, closed: { lid: 1, mouth: .5 } };
export class Char {
  constructor(o) {
    this.o = o = { skin: '#f0b58e', top: '#d33', sleeve: null, leg: '#345', shoe: '#222', hip: .78, th: .78, w: 1, head: 1, scale: 1, ...o };
    this.root = grp(); this.body = grp(); this.headG = grp(); this.root.add(this.body); this.body.add(this.headG); this.root.scale.setScalar(o.scale);
    const w = o.w, sl = o.sleeve || o.top;
    if (o.skirt) { this.body.add(lathe([[.05, .82], [.24, .8], [.36 * w, .62], [.42 * w, .35], [.44 * w, .1], [.43 * w, 0]], o.top), lathe([[.3, -.42], [.55 * w, -.45], [.56 * w, -.42], [.47 * w, -.05], [.42 * w, .12]], o.skirt)); }
    else { this.body.add(lathe([[.05, .82], [.22, .8], [.35 * w, .64], [.4 * w, .35], [.41 * w, .1], [.36 * w, -.06], [.05, -.1]], o.top), ball(.36 * w, o.leg, 0, -.02, 0, 1, .5, .95)); }
    this.body.add(cyl(.15, .17, .2, o.skin, 0, .84, 0));
    this.arm = { l: new Limb(this.body, sl, sl, .125, .36, .34, .11), r: new Limb(this.body, sl, sl, .125, .36, .34, .11) };
    this.legL = { l: new Limb(this.root, o.legUp || o.leg, o.leg, o.skirt ? .1 : .15, .3, .3, o.skirt ? .09 : .13), r: new Limb(this.root, o.legUp || o.leg, o.leg, o.skirt ? .1 : .15, .3, .3, o.skirt ? .09 : .13) };
    this.handG = {}; this.foot = {};
    for (const s of ['l', 'r']) {
      const k = s == 'l' ? -1 : 1, h = grp(ball(.135, o.skin, 0, 0, 0, 1, 1.05, .85), ball(.055, o.skin, -k * .1, .06, .06), torus(.11, .035, sl, 0, 0, 0)); h.children[2].visible = false;
      this.handG[s] = h; this.body.add(h);
      const f = grp(ball(.17, o.shoe, 0, 0, .09, .85, .62, 1.45)); if (o.sole) f.add(ball(.175, o.sole, 0, -.06, .09, .88, .3, 1.47)); if (o.fluff) f.add(ball(.09, o.fluff, 0, .08, .2)); this.foot[s] = f; this.root.add(f);
    }
    // Kopf
    const H = this.headG; H.position.y = 1.36; H.scale.setScalar(o.head); this.R = [.6, .57, .54];
    H.add(ball(1, o.skin, 0, 0, 0, ...this.R));
    this.eye = {}; this.brow = {};
    for (const s of ['l', 'r']) {
      const k = s == 'l' ? -1 : 1, e = grp(), sc = o.eyeR || .175;
      const lid = mesh(new T.SphereGeometry(1.17, 24, 12, 0, PI * 2, 0, PI / 2), o.lid || o.skin); const pu = grp(ball(.52, '#17110f', 0, 0, 0, 1, 1.08, .35), ball(.15, new T.MeshBasicMaterial({ color: '#fff' }), .16, .22, .075));
      e.add(ball(1, M('#fffdf8', { roughness: .25, bump: 0 })), pu, lid); e.position.set(k * .215, .07, .44); e.rotation.y = k * .18; e.base = sc; e.pu = pu; e.lid = lid; this.eye[s] = e; H.add(e);
      const b = rot(caps(.036, .2, o.brow || '#4a2d1c'), 0, 0, PI / 2); const bg = grp(b); bg.k = k; this.brow[s] = bg; H.add(bg);
      H.add(ball(.13, o.skin, k * .59, -.02, 0, .55, 1, .8));
      if (o.cheek !== 0) H.add(rot(ball(.1, M(o.cheek || '#ee7f74', { transparent: true, opacity: .55 }), k * .37, -.16, .405, 1, .75, .25), 0, k * .72, 0));
      if (o.glasses) { const r = torus(sc * 1.32, .026, M(o.glasses, { metalness: .5, roughness: .3, bump: 0 }), k * .215, .07, .575); H.add(r); H.add(tube([[k * .43, .1, .56], [k * .57, .1, .3], [k * .6, .08, .02]], .02, o.glasses)); }
    }
    if (o.glasses) H.add(rot(torus(.05, .022, o.glasses, 0, .1, .58, PI), 0, 0, 0));
    H.add(ball(o.nose || .1, o.noseC || o.skin, 0, -.07, .57, 1, .95, .95));
    this.smile = mesh(SPH, o.lip || '#8a2c2c'); this.mo = grp(ball(1, M('#4a0f14', { roughness: .4 })), ball(.62, '#e0656b', 0, -.45, .35, 1, .55, .8), box(1.05, .3, .5, '#fff', 0, .62, .62, .1)); H.add(this.smile, this.mo);
    if (o.extra) o.extra(this, H, this.body);
    this.reset();
  }
  reset() {
    const o = this.o; for (const s of ['l', 'r']) this.eye[s].children[0].material = M('#fffdf8', { roughness: .25, bump: 0 }); this.root.visible = false; this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0); this.root.scale.setScalar(o.scale); this.hip = o.hip; this.body.rotation.set(0, 0, 0); this.body.scale.set(1, 1, 1);
    this.headG.rotation.set(0, 0, 0); this.headG.scale.setScalar(o.head); this.hd = { l: [-.6 * o.w - .02, .62, .16], r: [.6 * o.w + .02, .62, .16] }; this.ft = { l: [-.2, .1, 0], r: [.2, .1, 0] }; this.hint = null;
    this.f = { lid: .08, look: [0, 0], brow: 0, browY: 0, mouth: .4, open: 0, eye: 1, pupil: 1 }; this.talk = null; if (this.onReset) this.onReset();
  }
  at(x = 0, z = 0, ry = 0, y = 0) { this.root.visible = true; this.root.position.set(x, y, z); this.root.rotation.y = ry; return this; }
  face(n, more) { Object.assign(this.f, FACES[n], more); return this; }
  high(t = 0) { for (const s of ['l', 'r']) this.eye[s].children[0].material = redMat(); this.f.lid = .46 + Math.sin(t * 1.3) * .05; this.f.mouth = 1; this.f.pupil = 1.1; this.f.brow = -.15; this.f.browY = .09; return this.head(Math.sin(t * 1.1) * .06, Math.sin(t * .9) * .08, Math.sin(t * 1.5) * .13).lean(0, 0, Math.sin(t * 1.5) * .05); }
  look(x, y) { this.f.look = [x, y]; return this; }
  head(x = 0, y = 0, z = 0) { this.headG.rotation.set(x, y, z); return this; }
  lean(x = 0, y = 0, z = 0) { this.body.rotation.set(x, y, z); return this; }
  hand(s, x, y, z) { this.hd[s] = [x, y, z]; return this; }
  hands(x, y, z) { return this.hand('l', -x, y, z).hand('r', x, y, z); }
  feet(l, r) { this.ft.l = l; this.ft.r = r; return this; }
  sit(h = .62) { this.hip = h; return this.feet([-.2, .1, .55], [.2, .1, .55]); }
  run(ph, A = 1, arms = true) { const f = p => [Math.sin(p) * .42 * A, .1 + Math.max(0, Math.cos(p)) * .34 * A]; const a = f(ph), b = f(ph + PI); this.ft.l = [-.17, a[1], a[0]]; this.ft.r = [.17, b[1], b[0]]; this.hip = this.o.hip + Math.abs(Math.sin(ph)) * .07 * A; if (arms) { this.hd.l = [-.55, .95 - a[0] * .2, -a[0] * .9 + .15]; this.hd.r = [.55, .95 - b[0] * .2, -b[0] * .9 + .15]; } return this; }
  solve(time, amp) {
    if (!this.root.visible) return; const f = this.f, o = this.o; { const b = this.body.scale; this.headG.scale.set(o.head / b.x, o.head / b.y, o.head / b.z); }
    this.body.position.y = this.hip + Math.sin(time * 2.6 + o.w * 9) * .008; this.body.scale.y *= 1 + Math.sin(time * 2.6 + o.w * 9) * .008;
    for (const s of ['l', 'r']) {
      const k = s == 'l' ? -1 : 1, p = v(...this.hd[s]); p.y -= o.hip;
      this.arm[s].solve(v(k * .36 * o.w, .6, 0), p, v(k * .8, -.6, -.5)); this.handG[s].position.copy(p); const el = this.arm[s].j.position; this.handG[s].quaternion.setFromUnitVectors(Y, p.clone().sub(el).normalize());
      const q = v(...this.ft[s]); this.legL[s].solve(v(k * .18, this.hip - .03, 0), q.clone().add(v(0, .04, 0)), v(k * .1, 0, 1)); this.foot[s].position.copy(q);
      const blink = (() => { const c = (time + o.w * 3.3 + o.head) % 2.9; return c < .13 ? Math.sin(c / .13 * PI) : 0; })(), lid = Math.max(f.lid, blink), e = this.eye[s];
      e.scale.set(e.base * f.eye, e.base * 1.12 * f.eye, e.base * .62); e.lid.rotation.x = lerp(-1.25, 1.5, lid); { const px = f.look[0] * .42, py = f.look[1] * .42 - .02, pz = Math.sqrt(1 - px * px - py * py), q = .86; e.pu.position.set(px * q, py * q, pz * q); e.pu.rotation.set(-Math.asin(py), Math.asin(px), 0); e.pu.scale.set(f.pupil, f.pupil, 1); }
      const b = this.brow[s], by = .33 + f.browY + (f.eye - 1) * .2; b.position.set(k * .22, by, .5 - (by - .3) * .45); b.rotation.set(-.35, k * .3, k * f.brow);
    }
    const open = Math.max(f.open, amp * .95), sx = x => Math.sqrt(Math.max(0, 1 - (x[0] / this.R[0]) ** 2 - (x[1] / this.R[1]) ** 2)) * this.R[2];
    const key = Math.round(f.mouth * 10); if (!arcs.has(key)) { const c = key / 10, W = .17, pts = []; for (let i = 0; i <= 10; i++) { const x = (i / 5 - 1) * W, y = -.27 + c * .085 * ((x / W) ** 2 - .5); pts.push(v(x, y, sx([x, y]) + .008)); } arcs.set(key, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, .021, 8)); }
    this.smile.geometry = arcs.get(key); this.smile.visible = open < .12; this.mo.visible = !this.smile.visible;
    this.mo.position.set(0, -.28 - open * .02, sx([0, -.28]) - .012); this.mo.rotation.x = .45; this.mo.scale.set(.115 + (f.mouth > 0 ? .05 * f.mouth : 0) - open * .015, .035 + open * .12, .06);
  }
}

// ---------- Bühne ----------
export class Stage {
  constructor(W, H) {
    this.W = W; this.H = H; const r = this.r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping;
    this.scene = new T.Scene(); this.scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; this.cam3 = new T.PerspectiveCamera(32, W / H, .1, 120);
    this.key = new T.DirectionalLight(0xffffff, 2.6); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .03; this.key.shadow.radius = 5; this.rim = new T.DirectionalLight(0xffffff, 1); this.pt = new T.PointLight(0xffaa55, 0, 12, 1.6); this.scene.add(this.key, this.key.target, this.rim, this.pt);
    this.c2 = document.createElement('canvas'); this.c2.width = 1080; this.c2.height = 1920; this.g = this.c2.getContext('2d');
    this.sets = {}; this.props = {}; this.chars = {}; this.F = { sets: {}, props: {} }; this.pool = []; this.poolN = 0; this.overlay = [];
  }
  begin() { for (const k in this.sets) this.sets[k].visible = false; for (const k in this.props) { const p = this.props[k]; p.visible = false; if (p.parent !== this.scene) this.scene.add(p); p.rotation.set(0, 0, 0); p.scale.setScalar(1); } for (const k in this.chars) this.chars[k].reset(); this.poolN = 0; this.pool.forEach(p => p.visible = false); this.overlay = []; this.sh = 0; this.roll = 0; this.light({}); this.pt.intensity = 0; this.scene.fog = null; }
  light({ bg = '#bfe3f5', key = 2.6, kc = '#fff1dd', env = .55, rim = 1, rc = '#cfe0ff', pos = [3.5, 7, 6], exp = 1 }) { this.scene.background = new T.Color(bg); this.key.intensity = key; this.key.color.set(kc); this.scene.environmentIntensity = env; this.rim.intensity = rim; this.rim.color.set(rc); this.rim.position.set(-4, 5, -5); this.kp = pos; this.r.toneMappingExposure = exp; }
  set(n) { if (!this.sets[n]) { this.sets[n] = this.F.sets[n](); this.scene.add(this.sets[n]); } const s = this.sets[n]; s.visible = true; if (s.L) this.light(s.L); return s; }
  put(n, x = 0, y = 0, z = 0, ry = 0, s = 1) { if (!this.props[n]) { this.props[n] = this.F.props[n.split('#')[0]](); this.scene.add(this.props[n]); } const p = this.props[n]; p.visible = true; p.position.set(x, y, z); p.rotation.y = ry; p.scale.setScalar(s); if (p.onPut) p.onPut(); return p; }
  hold(ch, n, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { const p = this.put(n, x, y - ch.o.hip, z, 0, s); ch.body.add(p); p.rotation.set(rx, ry, rz); return p; }
  wear(ch, n, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { const p = this.put(n, x, y, z, 0, s); ch.headG.add(p); p.rotation.set(rx, ry, rz); return p; }
  dot(x, y, z, r, c, sx = 1, sy = 1, sz = 1) { let p = this.pool[this.poolN]; if (!p) { p = ball(1, '#fff'); this.pool.push(p); this.scene.add(p); } this.poolN++; p.visible = true; p.material = M(c); p.castShadow = !p.material.transparent; p.position.set(x, y, z); p.scale.set(r * sx, r * sy, r * sz); return p; }
  puff(x, y, z, s, n = 14, R = 1.4, c = '#efe9df', seed = 0) { if (s < 0 || s > .9) return; for (let i = 0; i < n; i++) { const a = rnd(i + seed) * 6.28, b = rnd(i + seed + .5), e = out(s / .9); this.dot(x + Math.cos(a) * R * e * (.4 + b), y + b * R * .7 * e, z + Math.sin(a) * R * .5 * e, .26 * (1 - s / .9) * (.6 + b), c); } }
  burst(x, y, z, s, n, cols, R = 2, seed = 0, size = .07) { if (s < 0 || s > 1.6) return; for (let i = 0; i < n; i++) { const a = rnd(i + seed) * 6.28, b = rnd(i + seed + .3); this.dot(x + Math.cos(a) * R * s * (.4 + b), y + (1.5 + 2.5 * rnd(i + seed + .7)) * s - 3.2 * s * s, z + Math.sin(a) * R * s * .6, size * (.6 + b), cols[i % cols.length]); } }
  cam(p, t, fov = 32) { this.cp = p; this.ct = t; this.fov = fov; }
  move(u, a, b, e = ease) { const k = e(u); this.cam(a[0].map((x, i) => lerp(x, b[0][i], k)), a[1].map((x, i) => lerp(x, b[1][i], k)), lerp(a[2] || 32, b[2] || a[2] || 32, k)); }
  shake(s, amt = .12, dur = .45) { if (s >= 0 && s < dur) this.sh += amt * (1 - s / dur); }
  render(time, amps) {
    for (const k in this.chars) this.chars[k].solve(time, amps[k] || 0);
    const h = .012, sh = this.sh, n = q => Math.sin(time * 1.7 + q) * h + Math.sin(time * 2.9 + q * 2) * h * .5 + Math.sin(time * 71 + q * 5) * sh;
    this.cam3.fov = this.fov; this.cam3.position.set(this.cp[0] + n(0), this.cp[1] + n(2), this.cp[2]); this.cam3.lookAt(this.ct[0] + n(4) * .6, this.ct[1] + n(6) * .6, this.ct[2]); this.cam3.rotateZ(this.roll + Math.sin(time * 53) * sh * .15); this.cam3.updateProjectionMatrix();
    const d = Math.hypot(this.cp[0] - this.ct[0], this.cp[1] - this.ct[1], this.cp[2] - this.ct[2]), S = clamp(d * .55, 2.2, 9), sc = this.key.shadow.camera; sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 1; sc.far = 34; sc.updateProjectionMatrix();
    this.key.target.position.set(...this.ct); const q = v(...this.kp).normalize().multiplyScalar(15); this.key.position.set(this.ct[0] + q.x, this.ct[1] + q.y, this.ct[2] + q.z);
    this.r.render(this.scene, this.cam3);
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingQuality = 'high'; g.filter = 'saturate(1.16) contrast(1.04)'; g.drawImage(this.r.domElement, 0, 0, 1080, 1920); g.filter = 'none';
    const vg = g.createRadialGradient(540, 860, 620, 540, 960, 1250); vg.addColorStop(0, 'rgba(20,5,30,0)'); vg.addColorStop(1, 'rgba(20,5,30,.42)'); g.fillStyle = vg; g.fillRect(0, 0, 1080, 1920);
    this.overlay.forEach(f => { g.save(); f(g); g.restore(); });
  }
  // ---------- 2D ----------
  text(t, x, y, o = {}) { const { size = 90, color = '#fff', font = 'Luckiest Guy', rot = 0, scale = 1, stroke = .2, alpha = 1, max = 980 } = o; this.overlay.push(g => { g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.scale(scale, scale); g.font = `${size}px "${font}"`; const w = g.measureText(t).width; if (w > max) g.scale(max / w, max / w); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#160a1c'; g.lineWidth = size * stroke; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowOffsetY = size * .09; g.strokeText(t, 0, 0); g.shadowColor = 'transparent'; g.fillStyle = color; g.fillText(t, 0, 0); }); }
  tag(t, s, o = {}) { const { x = 540, y = 470, at = 0, color = '#ffd93b', size = 120, rot = -.06, dur = 9 } = o; if (s < at || s > at + dur) return; this.text(t, x, y, { size, color, rot: rot + Math.sin(s * 9) * .012, scale: back((s - at) / .22) }); }
  lines(s, n = 26, c = 'rgba(255,255,255,.55)') { this.overlay.push(g => { g.fillStyle = c; const f = Math.floor(s * 30); for (let i = 0; i < n; i++) { const y = rnd(i + f * .37) * 1920, x = rnd(i * 3 + f * .71) * 1080, l = 200 + rnd(i + f) * 420; g.fillRect(x - l / 2, y, l, 3 + rnd(i) * 6); } }); }
  flash(s, d = .18, c = '255,255,255') { if (s >= 0 && s < d) this.overlay.push(g => { g.fillStyle = `rgba(${c},${1 - s / d})`; g.fillRect(0, 0, 1080, 1920); }); }
  tint(c) { this.overlay.push(g => { g.globalCompositeOperation = 'multiply'; g.fillStyle = c; g.fillRect(0, 0, 1080, 1920); }); }
}
