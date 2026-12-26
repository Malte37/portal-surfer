// Zwei Hindernis-Arten, die es in jeder Welt gibt – mit eigenem Aussehen pro Welt und Dimension:
// „lang“ (7 m, versperrt eine Spur länger als eine Wand) und „Tänzer“ (lustige Figur, hüpft im Beat von Spur zu Spur).
// Gefahr erkennt man an der roten Leuchtkante am Boden; der Rest darf Charakter haben statt Zacken und bösem Blick.
import * as THREE from 'three';
import { PALETTE } from '../../config/palette';
import { TUNING } from '../../config/tuning';
import { mergeSimple } from '../../render/geometry';
import { SkinBuilder, tf } from '../../render/skin';

const D = PALETTE.danger;
const OL = 0.035;
const L = TUNING.obstacles.longLength;
const W = TUNING.obstacles.width;
const PI = Math.PI;

const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d, 1, 1, d > 3 ? 3 : 1);
const sph = (r: number, ws = 12, hs = 8): THREE.BufferGeometry => new THREE.SphereGeometry(r, ws, hs);
const cyl = (rt: number, rb: number, h: number, s = 12): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, s);
/** Liegende Röhre entlang z. */
const tube = (r0: number, r1: number, len: number, s = 14): THREE.BufferGeometry => new THREE.CylinderGeometry(r0, r1, len, s, 3).rotateX(PI / 2);
const cone = (r: number, h: number, s = 6): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, s);
const ring = (r: number, t: number, ts = 16, a = PI * 2, rs = 6): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, rs, ts, a);

function shape(pts: readonly (readonly [number, number])[], d: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

/** Umriss (x, z) flach auf den Boden gelegt, Höhe h. */
const slab = (pts: readonly (readonly [number, number])[], h: number): THREE.BufferGeometry =>
  shape(pts.map(([x, z]) => [x, -z] as const), h).rotateX(-PI / 2).translate(0, h / 2, 0);

type Put = (geo: THREE.BufferGeometry, color: number, m?: THREE.Matrix4, glow?: number, outline?: number, sway?: number) => void;
type Paint = (p: Put) => void;

function build(a: Paint, b: Paint, mark: 'long' | 'dancer'): THREE.BufferGeometry {
  const sb = new SkinBuilder();
  [a, b].forEach((fn, dim) => {
    fn((geo, color, m, glow = 0, outline = OL, sway = 0) => void sb.add(geo, { color, glow, dim: dim as 0 | 1, outline: glow > 0.5 ? 0 : outline, sway }, m));
  });
  const red = { color: D, glow: 1, dim: 2 as const };
  if (mark === 'long') {
    // Rote Leuchtkante rundum: zeigt sofort, wie lang die Spur zu ist
    sb.add(box(W + 0.1, 0.1, 0.14), red, tf(0, 0.05, L / 2 + 0.02));
    for (const sx of [-1, 1]) sb.add(box(0.09, 0.08, L), red, tf(sx * (W / 2 + 0.03), 0.04, 0));
    for (let i = 0; i < 5; i++) sb.add(cone(0.12, 0.24, 4), red, tf(-0.76 + i * 0.38, 0.2, L / 2 + 0.02, 0, PI / 4, 0));
  } else sb.add(ring(0.86, 0.06, 20).rotateX(PI / 2), red, tf(0, 0.06, 0));
  return sb.build();
}

const WHITE = 0xfffaf0;
const INK = 0x1a1026;

/** Zwei Kulleraugen mit Pupillen; look = Blickrichtung der Pupillen. */
function googly(p: Put, y: number, z: number, r: number, gap: number, look = 0.25, white = WHITE): void {
  for (const sx of [-1, 1]) {
    p(sph(r, 10, 8), white, tf(sx * gap, y, z), 0.25);
    p(sph(r * 0.5, 8, 6), INK, tf(sx * gap + r * look * 0.6, y - r * 0.1, z + r * 0.68), 0, 0);
  }
}
function shades(p: Put, y: number, z: number, w: number): void {
  for (const sx of [-1, 1]) {
    p(shape([[-w, 0.6 * w], [w, 0.6 * w], [0.75 * w, -0.65 * w], [-0.6 * w, -0.65 * w]].map(([x, yy]) => [x * sx, yy] as const), 0.08), INK, tf(sx * w * 1.12, y, z), 0, 0);
    p(box(w * 0.7, 0.05, 0.03), 0xffffff, tf(sx * w * 1.05 - w * 0.2, y + w * 0.2, z + 0.06, 0, 0, 0.5), 1, 0);
  }
  p(box(w * 0.7, 0.08, 0.08), INK, tf(0, y + w * 0.35, z), 0, 0);
}

// ================= Kürbis-Nacht ↔ Zuckerland =================

const COFFIN: [number, number][] = [[-0.52, 3.4], [0.52, 3.4], [0.94, 1.5], [0.6, -3.4], [-0.6, -3.4], [-0.94, 1.5]];
const grow = (pts: [number, number][], k: number): [number, number][] => pts.map(([x, z]) => [x * k, z * (1 + (k - 1) * 0.35)]);

const coffin: Paint = (p) => {
  for (const z of [-2.4, 2.4]) p(box(1.7, 0.36, 0.5), 0x7a72a0, tf(0, 0.18, z));
  p(slab(COFFIN, 1.15), 0x5a3420, tf(0, 0.36, 0));
  p(slab(grow(COFFIN, 1.04), 0.16), 0x8a5230, tf(0, 0.44, 0));
  p(slab(grow(COFFIN, 0.97), 0.12), 0xffa030, tf(0, 1.47, 0), 1);
  // Deckel steht offen, darunter glüht es
  p(slab(grow(COFFIN, 1.06), 0.24), 0x8a5230, tf(0.14, 1.78, 0, 0, 0.03, -0.17));
  p(slab(grow(COFFIN, 0.8), 0.14), 0x6a3c24, tf(0.17, 2.0, 0, 0, 0.03, -0.17), 0, 0);
  p(box(0.2, 0.1, 2.5), 0xffc040, tf(0.2, 2.18, 0.2, 0, 0.03, -0.17), 0.2, 0);
  p(box(1.0, 0.1, 0.2), 0xffc040, tf(0.2, 2.18, 0.85, 0, 0.03, -0.17), 0.2, 0);
  for (const z of [-2.2, -0.4, 1.5]) for (const sx of [-1, 1]) p(sph(0.11, 6, 5), 0xffc040, tf(sx * 0.92, 0.95, z, 0, 0, 0), 0.1, 0);
  // Skelett schaut heraus: Schädel vorn, Knochenhand winkt
  p(sph(0.38, 10, 8), 0xf4ecd8, tf(-0.22, 1.78, 3.28, 0, 0, 0.2, 1, 0.95, 0.95));
  p(box(0.36, 0.18, 0.3), 0xf4ecd8, tf(-0.26, 1.46, 3.42, 0, 0, 0.2));
  for (const x of [-0.37, -0.09]) p(sph(0.11, 8, 6), 0x2a1430, tf(x, 1.8, 3.59), 0, 0);
  p(cyl(0.07, 0.09, 0.9, 6), 0xf4ecd8, tf(-0.86, 2.0, 2.7, 0.15, 0, 0.35));
  for (let i = 0; i < 4; i++) p(cyl(0.04, 0.05, 0.42, 5), 0xf4ecd8, tf(-1.17 + i * 0.12, 2.6, 2.76, 0, 0, 0.45 - i * 0.24));
  for (const [z, h] of [[-2.6, 0.5], [-1.8, 0.34]] as const) {
    p(cyl(0.13, 0.15, h, 8), 0xf0e6d0, tf(0.1, 2.1 + h / 2, z));
    p(cone(0.08, 0.24, 6), 0xffb020, tf(0.1, 2.25 + h, z), 1.4);
  }
};

const swissRoll: Paint = (p) => {
  p(box(1.86, 0.16, L - 0.2), 0xfff2e0, tf(0, 0.12, 0));
  p(tube(1.06, 1.06, L - 0.5, 18), 0xc87838, tf(0, 1.22, 0));
  // Schnecke vorn: Teig, Sahne, Erdbeere
  const z = L / 2 - 0.22;
  p(cyl(1.05, 1.05, 0.14, 20).rotateX(PI / 2), 0xffe0a8, tf(0, 1.22, z), 0, 0);
  [[0.86, 0xff4a7c], [0.6, 0xffffff], [0.36, 0xff4a7c]].forEach(([r, c], i) => p(ring(r, 0.1, 20, PI * 1.86), c, tf(0, 1.22, z + 0.08, 0, 0, i * 2), 0.2, 0));
  p(sph(0.14, 8, 6), 0xffffff, tf(0, 1.22, z + 0.1), 0.2, 0);
  // Zuckerguss läuft über die Seiten
  p(tube(1.13, 1.13, L - 0.9, 18), 0xff8ab8, tf(0, 1.27, -0.1, 0, 0, 0, 1, 0.98, 1));
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) p(sph(0.3, 8, 6), 0xff8ab8, tf(sx * 1.0, 0.86 - (i % 3) * 0.14, -2.7 + i * 1.02, 0, 0, 0, 0.5, 1.35, 1), 0, 0);
  for (let i = 0; i < 4; i++) {
    const zz = -2.4 + i * 1.6;
    p(cone(0.44, 0.52, 9), WHITE, tf(0, 2.55, zz), 0.1);
    p(sph(0.2, 9, 7), 0xff2a4a, tf(0, 2.92, zz), 0.15);
  }
  const sprinkle = [0x40d8ff, 0xffe040, 0x9a5cff, 0x50e070];
  for (let i = 0; i < 16; i++) {
    const a = 0.35 + ((i * 7) % 11) * 0.22;
    p(box(0.07, 0.07, 0.26), sprinkle[i % 4], tf(Math.cos(a) * 1.13, 1.27 + Math.sin(a) * 1.12, -3 + i * 0.38, 0, i, 0), 0.4, 0);
  }
};

const ghost: Paint = (p) => {
  const c = 0xf2ecff;
  p(sph(0.78, 14, 10), c, tf(0, 1.62, 0), 0.25);
  p(cyl(0.77, 0.9, 1.1, 14), c, tf(0, 1.1, 0), 0.25);
  for (let i = 0; i < 7; i++) p(cone(0.32, 0.55, 6), c, tf(Math.cos((i / 7) * PI * 2) * 0.62, 0.42, Math.sin((i / 7) * PI * 2) * 0.62, PI, 0, 0), 0.25, 0);
  // Arme hoch, Zylinder schief
  for (const sx of [-1, 1]) p(sph(0.28, 9, 7), c, tf(sx * 0.92, 1.72, 0.1, 0, 0, -sx * 0.6, 0.8, 1.7, 0.8), 0.25);
  for (const sx of [-1, 1]) p(sph(0.15, 9, 8), INK, tf(sx * 0.27, 1.76, 0.7, 0, 0, 0, 1, 1.5, 0.5), 0, 0);
  p(cyl(0.18, 0.18, 0.1, 12).rotateX(PI / 2), 0x6a2a8a, tf(0, 1.34, 0.84, 0, 0, 0, 1, 1.25, 1), 0, 0);
  for (const sx of [-1, 1]) p(sph(0.12, 8, 6), 0xff9ac0, tf(sx * 0.5, 1.5, 0.62, 0, 0, 0, 1, 0.6, 0.5), 0, 0);
  p(cyl(0.62, 0.62, 0.09, 14), 0x3a2258, tf(0.12, 2.32, 0, 0, 0, -0.2));
  p(cyl(0.42, 0.38, 0.62, 14), 0x3a2258, tf(0.19, 2.64, 0, 0, 0, -0.2));
  p(cyl(0.41, 0.41, 0.14, 14), 0xff8a1e, tf(0.15, 2.45, 0, 0, 0, -0.2), 0.6);
};

const gummyBear: Paint = (p) => {
  const c = 0x3ce06a;
  const h = 0x9affb0;
  p(sph(0.72, 14, 10), c, tf(0, 1.0, 0, 0, 0, 0, 1, 1.15, 0.85), 0.2);
  p(sph(0.46, 12, 8), h, tf(0, 0.98, 0.35, 0, 0, 0, 1, 1.1, 0.7), 0.35, 0);
  p(sph(0.6, 14, 10), c, tf(0, 2.0, 0), 0.2);
  for (const sx of [-1, 1]) {
    p(sph(0.24, 9, 7), c, tf(sx * 0.46, 2.48, 0), 0.2);
    p(sph(0.12, 8, 6), h, tf(sx * 0.46, 2.48, 0.17), 0.4, 0);
    p(sph(0.27, 9, 7), c, tf(sx * 0.82, 1.52, 0.15, 0, 0, -sx * 0.7, 0.85, 1.4, 0.85), 0.2);
    p(sph(0.32, 9, 7), c, tf(sx * 0.42, 0.3, 0.2, 0, 0, 0, 1, 0.95, 1.2), 0.2);
  }
  googly(p, 2.1, 0.48, 0.16, 0.23);
  p(sph(0.22, 9, 7), h, tf(0, 1.84, 0.5, 0, 0, 0, 1.2, 0.8, 0.8), 0.35, 0);
  p(sph(0.08, 7, 5), 0x0e6a30, tf(0, 1.92, 0.68), 0, 0);
};

// ================= Pixel-Reich =================

const blockHill: Paint = (p) => {
  // Klötzchen-Hügel: Erde, Gras, oben ein kleiner Garten
  const hs = [2, 3, 3, 2, 3, 2, 2];
  for (let i = 0; i < 7; i++) {
    const z = L / 2 - 0.5 - i;
    const h = hs[i];
    p(box(1.9, h * 0.8 - 0.3, 0.98), i % 2 ? 0x9a5a34 : 0x8a4e2c, tf(0, (h * 0.8 - 0.3) / 2, z), 0, 0);
    p(box(1.98, 0.34, 1.0), i % 2 ? 0x4ad84a : 0x3cc840, tf(0, h * 0.8 - 0.13, z));
    for (const sx of [-1, 1]) p(box(0.06, 0.24, 0.3), 0x3cc840, tf(sx * 0.97, h * 0.8 - 0.4, z + 0.25), 0, 0);
  }
  p(box(0.5, 0.5, 0.06), 0x6a6a7a, tf(-0.45, 0.6, L / 2 + 0.01), 0, 0);
  p(box(0.22, 0.22, 0.08), 0xffd040, tf(-0.45, 0.6, L / 2 + 0.02), 0.9);
  p(box(0.36, 0.36, 0.06), 0x46e0ff, tf(0.45, 1.05, L / 2 + 0.01), 0.7);
  for (const [z, c] of [[2.9, 0xff5a7a], [-1.6, 0xffe040], [-3, 0xff5a7a]] as const) {
    p(box(0.12, 0.4, 0.12), 0x2a9a30, tf(0.4, 1.95, z), 0, 0);
    p(box(0.4, 0.36, 0.4), c, tf(0.4, 2.2, z), 0.2);
  }
  // Schläfriges Klötzchen-Schaf
  p(box(0.9, 0.7, 1.1), 0xfaf6ff, tf(-0.1, 2.95, 1.0));
  p(box(0.5, 0.5, 0.4), 0x5a4a5a, tf(-0.1, 3.08, 1.72));
  for (const x of [-0.24, 0.04]) p(box(0.12, 0.05, 0.05), WHITE, tf(x, 3.12, 1.93), 0.6);
};

const serverWall: Paint = (p) => {
  const leds = [0x40ffd0, 0xff3ad0, 0xffe040];
  for (let i = 0; i < 4; i++) {
    const z = L / 2 - 0.88 - i * 1.75;
    const x = i % 2 ? 0.08 : -0.08;
    const h = i === 2 ? 2.2 : 2.7;
    p(box(1.78, h, 1.62), i % 2 ? 0x34205e : 0x2a1a50, tf(x, h / 2, z));
    for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) p(box(0.05, 0.1, 1.2 - ((k * 3 + i) % 4) * 0.22), leds[(k + i) % 3], tf(x + sx * 0.9, 0.45 + k * 0.42, z), 1);
    p(box(1.86, 0.12, 1.7), leds[i % 3], tf(x, h, z), 0.8);
  }
  // Front: Bildschirm mit traurigem Absturz-Gesicht
  const z = L / 2 - 0.02;
  p(box(1.5, 1.15, 0.1), 0x2a5cff, tf(-0.08, 1.7, z), 0.7);
  for (const x of [-0.42, 0.2]) p(box(0.18, 0.28, 0.08), WHITE, tf(x, 1.95, z + 0.05), 1);
  p(box(0.62, 0.12, 0.08), WHITE, tf(-0.1, 1.5, z + 0.05), 1);
  for (const x of [-0.48, 0.28]) p(box(0.12, 0.14, 0.08), WHITE, tf(x, 1.38, z + 0.05), 1);
  for (let k = 0; k < 3; k++) p(box(1.4, 0.1, 0.06), k === 1 ? 0xff3ad0 : 0x40ffd0, tf(-0.08, 0.35 + k * 0.24, z), 0.9);
  // Herausgeglitchte Pixel
  for (let i = 0; i < 7; i++) p(box(0.22, 0.22, 0.22), leds[i % 3], tf(-0.7 + ((i * 5) % 7) * 0.22, 2.9 + (i % 3) * 0.24, 2.6 - i * 0.95), 1);
};

const slime: Paint = (p) => {
  p(box(1.6, 1.4, 1.4), 0x4ae04a, tf(0, 0.8, 0), 0.15);
  p(box(1.3, 0.3, 1.1), 0x8aff6a, tf(0, 1.6, 0), 0.25);
  for (const [x, w, h] of [[-0.6, 0.3, 0.5], [0.05, 0.34, 0.3], [0.62, 0.26, 0.62]] as const) p(box(w, h, 0.12), 0x2ab03a, tf(x, 1.3 - h / 2, 0.72), 0, 0);
  for (const sx of [-1, 1]) {
    p(box(0.42, 0.46, 0.1), WHITE, tf(sx * 0.36, 1.08, 0.76), 0.5);
    p(box(0.2, 0.24, 0.1), INK, tf(sx * 0.36 + 0.08, 1.02, 0.82), 0, 0);
  }
  p(box(0.7, 0.14, 0.1), 0x0e5a1e, tf(0, 0.6, 0.74), 0, 0);
  p(box(0.24, 0.2, 0.1), 0xff5a8a, tf(0.14, 0.48, 0.78), 0.2, 0);
  // Krone
  p(box(1.0, 0.24, 0.9), 0xffd040, tf(0, 1.88, 0), 0.4);
  for (const x of [-0.38, 0, 0.38]) p(box(0.24, 0.3, 0.9), 0xffd040, tf(x, 2.12, 0), 0.4);
  p(box(0.2, 0.2, 0.1), 0xff3a5a, tf(0, 1.9, 0.48), 1);
};

const bitBug: Paint = (p) => {
  const c = 0xff3ad0;
  p(box(1.5, 1.0, 1.2), 0x3a1a60, tf(0, 1.15, 0));
  p(box(1.3, 0.36, 1.0), c, tf(0, 1.78, 0), 0.6);
  for (const sx of [-1, 1]) {
    p(box(0.44, 0.5, 0.12), 0x40ffd0, tf(sx * 0.36, 1.3, 0.62), 1);
    p(box(0.18, 0.24, 0.1), INK, tf(sx * 0.36 - 0.06, 1.24, 0.7), 0, 0);
    p(box(0.14, 0.5, 0.14), 0x40ffd0, tf(sx * 0.4, 2.2, 0.2, 0, 0, -sx * 0.4), 0.9);
    p(box(0.28, 0.28, 0.28), 0xffe040, tf(sx * 0.52, 2.5, 0.2), 1);
    for (let k = 0; k < 3; k++) p(box(0.18, 0.72, 0.18), 0x7a4ad0, tf(sx * 0.82, 0.42, -0.4 + k * 0.4, 0, 0, sx * 0.35));
  }
  for (let i = 0; i < 4; i++) p(box(0.16, 0.2, 0.08), WHITE, tf(-0.33 + i * 0.22, 0.86 - (i % 2) * 0.05, 0.64), 0.9);
};

// ================= Uhrwerk ↔ Rost =================

function boiler(rust: boolean): Paint {
  return (p) => {
    const body = rust ? 0xa85a34 : 0xe0a040;
    const band = rust ? 0x5a4038 : 0x8a4a2a;
    const steel = rust ? 0x6a5a50 : 0x54648a;
    const lit = rust ? 0x9aff50 : 0xff8a30;
    for (const z of [-2.5, 0, 2.5]) p(box(1.7, 0.6, 0.4), steel, tf(0, 0.3, z));
    p(tube(0.98, 0.98, L - 0.7, 16), body, tf(0, 1.3, 0));
    for (const z of [-3.0, -1.5, 0, 1.5, 3.0]) p(ring(0.99, 0.09, 18), band, tf(0, 1.3, z), 0, 0);
    // Front: Ofentür mit Gitter, dahinter Glut
    const z = L / 2 - 0.3;
    p(cyl(0.8, 0.96, 0.24, 16).rotateX(PI / 2), band, tf(0, 1.3, z));
    p(cyl(0.6, 0.6, 0.12, 16).rotateX(PI / 2), lit, tf(0, 1.3, z + 0.12), 1.3);
    for (let i = 0; i < 4; i++) p(box(0.09, 1.15 - Math.abs(i - 1.5) * 0.24, 0.08), INK, tf(-0.36 + i * 0.24, 1.3, z + 0.2), 0, 0);
    for (let i = 0; i < 8; i++) p(sph(0.07, 6, 4), rust ? 0xc08050 : 0xffe080, tf(Math.cos(i * 0.785) * 0.76, 1.3 + Math.sin(i * 0.785) * 0.76, z + 0.14), 0, 0);
    // Schornstein, Druckuhren, Ventilrad
    p(cyl(0.3, 0.26, 0.9, 10), steel, tf(0, 2.55, 1.9));
    p(cyl(0.4, 0.32, 0.2, 10), band, tf(0, 3.02, 1.9));
    p(cyl(0.24, 0.24, 0.05, 10), lit, tf(0, 3.12, 1.9), 1);
    p(sph(0.42, 10, 6), body, tf(0, 2.25, -0.6));
    p(ring(0.42, 0.07, 14), 0xf03a3a, tf(0, 2.8, -2.2, PI / 2 - 0.3, 0, 0));
    p(cyl(0.08, 0.08, 0.7, 6), steel, tf(0, 2.5, -2.2), 0, 0);
    for (const sx of [-1, 1]) {
      p(cyl(0.3, 0.3, 0.1, 12).rotateZ(PI / 2), WHITE, tf(sx * 0.96, 1.6, 0.75), 0.3);
      p(box(0.06, 0.24, 0.05), D, tf(sx * 1.02, 1.66, 0.75, sx * 0.6, 0, 0), 1);
      // Rohr außen entlang
      p(tube(0.1, 0.1, 3.4, 7), rust ? 0x7a8a4a : 0xc86a3a, tf(sx * 0.92, 0.72, -1.3));
    }
    if (rust) {
      for (const [x, y, zz, s] of [[0.3, 2.22, 0.6, 0.6], [-0.4, 2.2, -1.6, 0.8], [0.2, 2.24, -2.9, 0.6]] as const) p(sph(s, 8, 5), 0x6ab83a, tf(x, y, zz, 0, 0, 0, 1, 0.28, 1.2), 0, 0);
      for (const [y, zz] of [[1.2, -0.3], [1.55, 2.2]] as const) for (const sx of [-1, 1]) p(sph(0.24, 8, 6), lit, tf(sx * 0.9, y, zz, 0, 0, 0, 0.35, 1, 1.4), 1);
    }
  };
}

function windupMouse(rust: boolean): Paint {
  return (p) => {
    const c = rust ? 0xb06a40 : 0xb8c4dc;
    const c2 = rust ? 0x7a4a34 : 0xe8b040;
    const ear = rust ? 0x8aa850 : 0xff9ab0;
    p(sph(0.72, 14, 10), c, tf(0, 0.95, 0, 0, 0, 0, 1, 1.15, 0.95));
    p(ring(0.71, 0.07, 18).rotateX(PI / 2), c2, tf(0, 0.95, 0), 0, 0);
    p(sph(0.54, 12, 9), c, tf(0, 1.94, 0.1));
    p(cone(0.3, 0.5, 10).rotateX(PI / 2), c, tf(0, 1.82, 0.72));
    p(sph(0.13, 8, 6), 0xff3a5a, tf(0, 1.84, 1.0), 0.6);
    for (const sx of [-1, 1]) {
      p(cyl(0.42, 0.42, 0.12, 14).rotateX(PI / 2), c, tf(sx * 0.54, 2.42, 0));
      p(cyl(0.28, 0.28, 0.14, 12).rotateX(PI / 2), ear, tf(sx * 0.54, 2.42, 0.02), 0.15, 0);
      for (const dy of [-0.06, 0.08]) p(box(0.44, 0.03, 0.03), INK, tf(sx * 0.36, 1.8 + dy, 0.86, 0, 0, sx * dy * 3), 0, 0);
      p(sph(0.2, 8, 6), c, tf(sx * 0.8, 1.35, 0.25, 0, 0, -sx * 0.9, 0.8, 1.6, 0.8));
      p(sph(0.26, 8, 6), c2, tf(sx * 0.36, 0.2, 0.25, 0, 0, 0, 1, 0.7, 1.4));
    }
    googly(p, 2.06, 0.5, 0.15, 0.21);
    // Aufziehschlüssel im Rücken (ragt seitlich heraus)
    p(ring(0.24, 0.08, 12), c2, tf(0.98, 0.95, -0.35, 0, 0.6, 0));
    p(cyl(0.06, 0.06, 0.5, 6).rotateZ(PI / 2), c2, tf(0.65, 0.95, -0.3), 0, 0);
    p(sph(0.12, 7, 5), 0xf03a3a, tf(0, 1.48, 0.62), 0.3);
    for (const sx of [-1, 1]) p(cone(0.18, 0.34, 5).rotateZ(sx * PI / 2), 0xf03a3a, tf(sx * 0.24, 1.48, 0.6), 0.2);
  };
}

// ================= Spielzeugzimmer ↔ Monsterzimmer =================

const dominoes: Paint = (p) => {
  const cols = [0xff4a4a, 0x3a8aff, 0xffc830, 0x3cc860, 0xa060ff, 0xff8a30];
  const pips: [number, number][][] = [[[0, 0]], [[-0.4, 0.26], [0.4, -0.26]], [[-0.4, 0.26], [0, 0], [0.4, -0.26]], [[-0.4, 0.26], [0.4, 0.26], [-0.4, -0.26], [0.4, -0.26]]];
  for (let i = 0; i < 6; i++) {
    // Der vorderste kippt schon
    const lean = i === 0 ? 0.14 : i === 1 ? 0.05 : 0;
    const m = tf(0, 0, L / 2 - 0.45 - i * 1.22, lean, 0, 0);
    const put = (g: THREE.BufferGeometry, c: number, x: number, y: number, z: number, glow = 0, ol = OL): void => p(g, c, m.clone().multiply(tf(x, y, z)), glow, ol);
    put(box(1.8, 2.75, 0.42), cols[i], 0, 1.38, 0);
    put(box(1.4, 0.07, 0.46), WHITE, 0, 1.38, 0, 0.2, 0);
    if (i > 1) continue;
    for (const [x, y] of pips[2 - i]) put(cyl(0.16, 0.16, 0.46, 10).rotateX(PI / 2), WHITE, x, 2.04 + y, 0, 0.3, 0);
    for (const [x, y] of pips[3 - i]) put(cyl(0.16, 0.16, 0.46, 10).rotateX(PI / 2), WHITE, x, 0.7 + y, 0, 0.3, 0);
  }
  for (let i = 2; i < 6; i++) for (const sx of [-1, 1]) p(cyl(0.12, 0.12, 0.05, 8).rotateZ(PI / 2), WHITE, tf(sx * 0.9, 1.9, L / 2 - 0.45 - i * 1.22), 0.3, 0);
};

const caterpillar: Paint = (p) => {
  const a = 0x7a4ae0;
  const b = 0x3cd07a;
  for (let i = 4; i >= 0; i--) {
    const z = L / 2 - 1.05 - i * 1.28;
    p(sph(1.0, 14, 10), i % 2 ? b : a, tf(0, 1.0 + (i % 2) * 0.35, z, 0, 0, 0, 0.95, 1, 0.82));
    for (const sx of [-1, 1]) p(sph(0.24, 8, 6), 0xffb040, tf(sx * 0.7, 0.2, z), 0, 0);
    if (i) for (const sx of [-1, 1]) p(sph(0.16, 7, 5), 0xc8ff50, tf(sx * 0.82, 1.35 + (i % 2) * 0.35, z + 0.1), 0.7);
  }
  const z = L / 2 - 1.05;
  // Kopf: Knopfaugen, Reißverschluss-Grinsen, Zunge
  for (const sx of [-1, 1]) {
    p(cyl(0.3, 0.3, 0.1, 14).rotateX(PI / 2), sx < 0 ? 0xffe040 : 0xff4a7a, tf(sx * 0.4, 1.34, z + 0.72, -0.25, sx * 0.3, 0), 0.3);
    for (const q of [-0.09, 0.09]) p(box(0.07, 0.07, 0.06), INK, tf(sx * 0.4 + q, 1.36, z + 0.8), 0, 0);
    p(cyl(0.05, 0.05, 0.7, 6), INK, tf(sx * 0.42, 2.15, z + 0.1, 0.2, 0, -sx * 0.4), 0, 0);
    p(sph(0.17, 8, 6), 0xffe040, tf(sx * 0.58, 2.5, z + 0.2), 0.7);
  }
  p(shape([[-0.62, 0.1], [0.62, 0.1], [0.4, -0.3], [0, -0.4], [-0.4, -0.3]], 0.12), 0x2a0e3a, tf(0, 0.8, z + 0.78, 0.1, 0, 0), 0, 0);
  for (let i = 0; i < 5; i++) p(box(0.13, 0.16, 0.1), WHITE, tf(-0.42 + i * 0.21, 0.82, z + 0.84), 0.5);
  p(sph(0.2, 8, 6), 0xff5a8a, tf(0.1, 0.52, z + 0.86, 0, 0, 0, 1, 1.2, 0.5), 0.2);
};

const duck: Paint = (p) => {
  const c = 0xffd82a;
  p(sph(0.84, 14, 10), c, tf(0, 0.8, -0.1, 0, 0, 0, 1, 0.85, 1.05));
  p(sph(0.62, 14, 10), c, tf(0, 1.92, 0.1));
  p(cyl(0.42, 0.55, 0.5, 12), c, tf(0, 1.4, 0), 0, 0);
  p(sph(0.36, 10, 7), 0xff8a1e, tf(0, 1.76, 0.72, 0, 0, 0, 1.15, 0.34, 1));
  p(sph(0.3, 10, 7), 0xf06a10, tf(0, 1.62, 0.66, 0, 0, 0, 1, 0.28, 0.9), 0, 0);
  shades(p, 2.08, 0.66, 0.26);
  for (const sx of [-1, 1]) p(sph(0.42, 10, 7), 0xffc010, tf(sx * 0.86, 1.05, 0, 0, 0, -sx * 0.8, 0.4, 1.15, 0.9));
  p(cone(0.3, 0.5, 8), c, tf(0, 1.3, -0.95, -0.7, 0, 0));
  for (let i = 0; i < 3; i++) p(cone(0.1, 0.42, 6), c, tf(-0.12 + i * 0.12, 2.6, 0, 0, 0, 0.4 - i * 0.4), 0, 0);
  // Goldkette
  p(ring(0.5, 0.07, 16).rotateX(PI / 2 - 0.3), 0xff9a20, tf(0, 1.38, 0.1), 0.5);
  p(cyl(0.18, 0.18, 0.08, 12).rotateX(PI / 2), 0xff9a20, tf(0, 1.12, 0.74), 0.6);
};

const jackBox: Paint = (p) => {
  p(box(1.5, 1.05, 1.3), 0x7a2ab0, tf(0, 0.6, 0));
  p(box(1.6, 0.14, 1.4), 0xc8ff50, tf(0, 1.12, 0), 0.4);
  for (const sx of [-1, 1]) p(shape([[0, 0.34], [0.12, 0.08], [0.34, 0], [0.12, -0.08], [0, -0.34], [-0.12, -0.08], [-0.34, 0], [-0.12, 0.08]], 0.08), 0xffe040, tf(sx * 0.36, 0.6, 0.66), 0.7);
  p(box(1.5, 0.1, 1.2), 0x9a40d8, tf(0, 1.6, -0.75, -1.2, 0, 0));
  for (let i = 0; i < 4; i++) p(ring(0.27, 0.07, 12).rotateX(PI / 2 + 0.15), 0xd0d8ff, tf(0, 1.28 + i * 0.17, 0), 0, 0);
  // Plüschmonster auf der Feder
  p(sph(0.62, 14, 10), 0x3cd07a, tf(0, 2.25, 0.05));
  googly(p, 2.4, 0.5, 0.2, 0.24, -0.3);
  p(shape([[-0.42, 0.08], [0.42, 0.08], [0.2, -0.2], [-0.2, -0.2]], 0.1), 0x2a0e3a, tf(0, 2.05, 0.6), 0, 0);
  for (const x of [-0.24, 0.24]) p(cone(0.08, 0.2, 5), WHITE, tf(x, 2.05, 0.66, PI, 0, 0), 0.4);
  for (const sx of [-1, 1]) {
    p(cone(0.15, 0.46, 7), 0xffb040, tf(sx * 0.4, 2.86, 0, 0, 0, -sx * 0.45));
    p(sph(0.2, 8, 6), 0x3cd07a, tf(sx * 0.82, 2.0, 0.1, 0, 0, -sx * 0.9, 0.8, 1.7, 0.8));
  }
};

// ================= Kipp-Wüste ↔ Meeresgrund =================

const ribcage: Paint = (p) => {
  const c = 0xfff0d0;
  const c2 = 0xe8c898;
  p(box(1.9, 0.18, L - 0.3), 0xe0a050, tf(0, 0.09, 0), 0, 0);
  // Wirbelsäule oben, Rippen links und rechts bis in den Sand
  for (let i = 0; i < 8; i++) p(box(0.38, 0.32, 0.5), i % 2 ? c : c2, tf(0, 2.5 - Math.pow(i / 7, 2) * 0.7, 1.9 - i * 0.72, -0.05 * i, 0, 0));
  for (let i = 0; i < 6; i++) {
    const s = 1 - Math.pow(Math.abs(i - 1.6) / 5.5, 2) * 0.9;
    const z = 1.6 - i * 0.84;
    for (const sx of [-1, 1]) p(new THREE.TorusGeometry(0.98, 0.11, 6, 9, PI * 0.72).rotateZ(-PI * 0.22), c, tf(0, 1.42 * s - 0.05, z, 0, sx < 0 ? PI : 0, 0, 0.96, 1.05 * s, 1));
  }
  for (let i = 0; i < 4; i++) p(cone(0.14, 0.5, 5), c2, tf(0, 2.86 - i * 0.1, 1.4 - i * 1.1, -0.3, 0, 0));
  // Schädel vorn: großer Saurier mit Sonnenbrille
  const z = L / 2 - 0.65;
  p(sph(0.82, 12, 8), c, tf(0, 1.75, z - 0.35, 0, 0, 0, 1, 0.8, 1));
  p(box(1.05, 0.56, 1.1), c, tf(0, 1.45, z + 0.12));
  p(box(0.95, 0.22, 0.95), c2, tf(0, 0.82, z + 0.05, 0.22, 0, 0));
  for (let i = 0; i < 5; i++) p(cone(0.09, 0.24, 4), WHITE, tf(-0.4 + i * 0.2, 1.1, z + 0.62, PI, 0, 0), 0.2, 0);
  shades(p, 1.95, z + 0.42, 0.36);
  for (const x of [-0.18, 0.18]) p(sph(0.08, 6, 5), INK, tf(x, 1.55, z + 0.68), 0, 0);
};

const wreck: Paint = (p) => {
  const wood = 0x8a5a48;
  const dark = 0x5a3a3e;
  // Rumpf (Bug zeigt nach vorn), unten schmal, oben breit
  const hull = (k: number): [number, number][] => [[0, 3.5], [0.62 * k, 2.4], [0.95 * k, 0.8], [0.95 * k, -2.4], [0.7 * k, -3.4], [-0.7 * k, -3.4], [-0.95 * k, -2.4], [-0.95 * k, 0.8], [-0.62 * k, 2.4]];
  p(slab(hull(0.72), 0.6), dark, tf(0, 0, 0));
  p(slab(hull(0.88), 0.6), wood, tf(0, 0.55, 0));
  p(slab(hull(1), 0.62), dark, tf(0, 1.1, 0));
  p(slab(hull(1.06), 0.18), 0xffc040, tf(0, 1.7, 0), 0.15);
  p(box(1.6, 0.9, 1.3), wood, tf(0, 2.2, -2.5));
  p(box(1.76, 0.14, 1.5), 0xffc040, tf(0, 2.7, -2.5), 0.1);
  for (const x of [-0.4, 0.4]) p(box(0.36, 0.36, 0.08), 0xfff080, tf(x, 2.25, -1.83), 1);
  // Mast mit zerfetztem Segel
  p(cyl(0.1, 0.14, 2.0, 7), wood, tf(0, 2.75, 0.1, 0, 0, 0.12));
  p(shape([[-0.75, 0.6], [0.75, 0.6], [0.62, -0.3], [0.3, 0.05], [0.05, -0.45], [-0.3, -0.05], [-0.66, -0.4]], 0.06), 0xf4e8d0, tf(-0.1, 3.0, 0.24, 0, 0, 0.12));
  for (const sx of [-1, 1]) for (const z of [-1.4, -0.3, 0.8]) p(cyl(0.2, 0.2, 0.1, 10).rotateZ(PI / 2), 0x50ffe0, tf(sx * 0.98, 1.4, z), 0.9);
  // Bewohner: Korallen, Seestern, Krabbe am Bug
  for (const [x, z, h] of [[0.6, 1.6, 0.9], [-0.6, -0.9, 0.7], [0.55, -0.6, 0.6]] as const) for (let k = 0; k < 3; k++) p(cyl(0.06, 0.1, h, 6), k % 2 ? 0xff6a9a : 0xff8a4a, tf(x + (k - 1) * 0.16, 1.8 + h / 2, z, 0, 0, -(k - 1) * 0.4), 0.2, 0);
  p(sph(0.3, 9, 6), 0xff5a4a, tf(0, 2.02, 2.5, 0, 0, 0, 1.3, 0.7, 1));
  for (const sx of [-1, 1]) {
    p(sph(0.15, 7, 5), 0xff5a4a, tf(sx * 0.52, 2.3, 2.6));
    p(sph(0.09, 7, 5), WHITE, tf(sx * 0.13, 2.34, 2.66), 0.6);
  }
  p(ring(0.24, 0.07, 12), 0xd8e0f0, tf(0.5, 1.0, 2.55, 0, 0.5, 0));
};

const cactus: Paint = (p) => {
  const c = 0x4ab850;
  const arm = 0x3ca045;
  p(cyl(0.5, 0.56, 1.7, 10), c, tf(0, 0.95, 0));
  p(sph(0.5, 10, 7), c, tf(0, 1.8, 0));
  for (let i = 0; i < 5; i++) p(box(0.06, 1.6, 0.05), 0x8ae06a, tf(-0.4 + i * 0.2, 1.1, 0.5 - Math.abs(i - 2) * 0.09), 0, 0);
  for (const sx of [-1, 1]) {
    const up = sx > 0 ? 0.35 : -0.15;
    p(cyl(0.19, 0.19, 0.5, 8).rotateZ(PI / 2), arm, tf(sx * 0.68, 1.15 + up * 0.3, 0));
    p(cyl(0.18, 0.19, 0.7, 8), arm, tf(sx * 0.9, 1.45 + up, 0));
    // Maracas
    p(sph(0.24, 9, 7), sx > 0 ? 0xff4a5a : 0xffb020, tf(sx * 0.94, 2.1 + up, 0.05), 0.15);
    p(ring(0.23, 0.04, 12).rotateX(PI / 2), WHITE, tf(sx * 0.94, 2.1 + up, 0.05), 0.3, 0);
  }
  googly(p, 1.72, 0.42, 0.15, 0.2);
  p(shape([[-0.3, 0.06], [0, -0.02], [0.3, 0.06], [0.36, -0.06], [0.14, -0.14], [0, -0.1], [-0.14, -0.14], [-0.36, -0.06]], 0.1), 0x3a2030, tf(0, 1.44, 0.52), 0, 0);
  // Sombrero
  p(cyl(0.95, 1.0, 0.1, 18), 0xffc860, tf(0, 2.18, 0, 0, 0, 0.12));
  p(ring(0.96, 0.08, 20).rotateX(PI / 2), 0xff4a5a, tf(0, 2.22, 0, 0, 0, 0.12), 0.2, 0);
  p(cone(0.44, 0.7, 12), 0xffc860, tf(-0.05, 2.55, 0, 0, 0, 0.12));
  p(ring(0.38, 0.06, 14).rotateX(PI / 2), 0x30c0c0, tf(-0.01, 2.32, 0, 0, 0, 0.12), 0.2, 0);
};

const octopus: Paint = (p) => {
  const c = 0xff6aa8;
  p(sph(0.76, 14, 10), c, tf(0, 1.75, -0.05, 0, 0, 0, 1, 1.12, 0.95));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.52;
    const x = Math.cos(a);
    const z = Math.sin(a);
    p(cyl(0.2, 0.15, 0.85, 7), c, tf(x * 0.55, 0.75, z * 0.45, -z * 0.35, 0, x * 0.45));
    p(sph(0.18, 7, 5), c, tf(x * 0.86, 0.3, z * 0.7, 0, 0, 0, 1.2, 0.8, 1.2));
    p(sph(0.07, 6, 4), 0xffd0e4, tf(x * 0.62, 0.72, z * 0.5 + 0.18), 0.3, 0);
  }
  // Zwei Arme feiern
  for (const sx of [-1, 1]) {
    p(cyl(0.12, 0.18, 0.9, 7), c, tf(sx * 0.9, 1.75, 0.1, 0, 0, -sx * 0.5));
    p(sph(0.14, 7, 5), c, tf(sx * 1.12, 2.2, 0.1));
  }
  googly(p, 1.88, 0.58, 0.22, 0.28, 0.4);
  p(sph(0.15, 8, 6), 0x8a1a4a, tf(0, 1.42, 0.68, 0, 0, 0, 1, 1, 0.5), 0, 0);
  for (const [x, y] of [[-0.35, 2.4], [0.15, 2.55], [0.45, 2.3]] as const) p(sph(0.13, 7, 5), 0xffc0dc, tf(x, y, 0.2), 0.3, 0);
  p(cone(0.26, 0.5, 8), 0xffe040, tf(0.1, 2.85, -0.05, 0, 0, -0.15), 0.3);
};

// ================= Dschungel ↔ Goldener Tempel =================

const fallenTree: Paint = (p) => {
  const bark = 0x7a5034;
  p(tube(0.95, 1.04, L - 0.4, 11), bark, tf(0, 1.05, 0));
  const z = L / 2 - 0.2;
  p(cyl(0.96, 0.96, 0.14, 14).rotateX(PI / 2), 0xe8c088, tf(0, 1.05, z), 0, 0);
  for (const r of [0.72, 0.48, 0.24]) p(ring(r, 0.045, 18), 0xb07a48, tf(0, 1.05, z + 0.08), 0, 0);
  // Moosdecke, Farne, Pilze
  for (let i = 0; i < 5; i++) p(sph(0.85, 9, 5), i % 2 ? 0x5cc840 : 0x46b040, tf((i % 2 ? 1 : -1) * 0.12, 1.75, 2.5 - i * 1.3, 0, 0, 0, 1.05, 0.42, 1.1), 0, i % 2 ? OL : 0);
  for (const [x, y, zz, s] of [[0.86, 1.4, 2.4, 0.3], [0.92, 1.0, 1.7, 0.22], [-0.9, 1.3, 0.4, 0.3], [0.5, 2.1, -1.0, 0.36], [-0.3, 2.15, 1.9, 0.3]] as const) {
    p(cyl(s * 0.3, s * 0.36, s * 1.1, 7), 0xf4e8d0, tf(x, y, zz), 0, 0);
    p(sph(s, 10, 6), 0xff5a3a, tf(x, y + s * 0.7, zz, 0, 0, 0, 1.1, 0.65, 1.1));
    p(sph(s * 0.24, 6, 4), WHITE, tf(x, y + s * 1.2, zz + s * 0.4), 0.3, 0);
  }
  for (const [sx, zz, h] of [[-1, 1.7, 0.8], [1, -0.4, 0.7]] as const) p(cyl(0.16, 0.26, h, 7), bark, tf(sx * 0.85, 1.9, zz, 0, 0, -sx * 0.9));
  for (const zz of [-2.7, 0.1, 2.2]) p(ring(1.04, 0.07, 16, PI * 1.3).rotateZ(-0.5), 0x3a9a3a, tf(0, 1.05, zz, 0, 0.2, 0), 0, 0);
  // Faultier döst obenauf
  p(sph(0.42, 10, 7), 0xb09070, tf(0.05, 2.45, 0.6, 0, 0, 0, 1.1, 0.8, 1.4));
  p(sph(0.32, 10, 7), 0xd8c0a0, tf(0.05, 2.55, 1.2));
  for (const x of [-0.08, 0.18]) p(box(0.12, 0.04, 0.04), INK, tf(x, 2.58, 1.51), 0, 0);
};

const goldSnake: Paint = (p) => {
  const g = 0xffc030;
  const g2 = 0xe08a20;
  p(box(1.9, 0.34, L - 0.2), 0x6a3a8a, tf(0, 0.17, 0));
  p(box(1.94, 0.08, L - 0.16), g, tf(0, 0.34, 0), 0.3, 0);
  // Körper in Schlangenlinien, hinten flach, vorn aufgerichtet
  const n = 15;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const r = 0.36 + Math.sin(Math.min(1, t * 1.4) * PI * 0.5) * 0.26;
    p(sph(r, 10, 7), i % 3 ? g : g2, tf(Math.sin(i * 0.95) * 0.36, 0.45 + r * 0.75 + Math.abs(Math.sin(i * 0.8)) * 0.55, -3.0 + t * 5.0, 0, 0, 0, 1, 1, 0.9), 0.1);
    if (i % 3 === 0) p(shape([[0, 0.24], [0.16, 0], [0, -0.24], [-0.16, 0]], 0.1), 0x30e0a0, tf(Math.sin(i * 0.95) * 0.36, 0.5 + r * 1.65 + Math.abs(Math.sin(i * 0.8)) * 0.55, -3.0 + t * 5.0, -PI / 2, 0, 0), 0.9);
  }
  const z = L / 2 - 0.75;
  p(cyl(0.5, 0.62, 1.2, 10), g, tf(0, 1.2, z - 0.45, 0.25, 0, 0));
  // Kobra-Haube und Kopf
  p(shape([[0, 1.25], [0.62, 1.0], [0.92, 0.35], [0.7, -0.5], [0.3, -0.85], [-0.3, -0.85], [-0.7, -0.5], [-0.92, 0.35], [-0.62, 1.0]], 0.3), g2, tf(0, 1.75, z - 0.2, 0.08, 0, 0));
  for (const sx of [-1, 1]) p(shape([[0, 0.5], [0.2, 0.1], [0, -0.45], [-0.12, 0.05]], 0.08), 0x30e0a0, tf(sx * 0.52, 1.9, z - 0.02, 0.08, 0, -sx * 0.2), 0.9);
  p(sph(0.5, 12, 8), g, tf(0, 2.25, z + 0.15, 0, 0, 0, 0.95, 0.72, 1.15), 0.1);
  for (const sx of [-1, 1]) {
    p(sph(0.13, 8, 6), 0xff2a4a, tf(sx * 0.3, 2.38, z + 0.52), 1.2);
    p(cone(0.07, 0.26, 5), WHITE, tf(sx * 0.18, 1.94, z + 0.6, PI, 0, 0), 0.3);
  }
  p(box(0.1, 0.05, 0.6), 0xff2a4a, tf(0, 2.02, z + 0.8, 0.2, 0, 0), 0.8);
};

const monkey: Paint = (p) => {
  const c = 0x9a5a34;
  const f = 0xf4c898;
  p(sph(0.6, 12, 9), c, tf(0, 1.0, 0, 0, 0, 0, 1, 1.15, 0.9));
  p(sph(0.42, 10, 8), f, tf(0, 0.98, 0.25, 0, 0, 0, 0.9, 1.15, 0.75), 0, 0);
  p(sph(0.58, 14, 10), c, tf(0, 2.0, 0.05));
  p(sph(0.42, 12, 8), f, tf(0, 1.88, 0.32, 0, 0, 0, 1.05, 0.8, 0.75), 0, 0);
  googly(p, 2.12, 0.5, 0.17, 0.2, -0.3);
  p(shape([[-0.3, 0.08], [0.3, 0.08], [0.18, -0.16], [-0.18, -0.16]], 0.08), 0x6a1a2a, tf(0, 1.76, 0.64), 0, 0);
  p(box(0.4, 0.07, 0.06), WHITE, tf(0, 1.81, 0.69), 0.5);
  for (const sx of [-1, 1]) {
    p(cyl(0.24, 0.24, 0.12, 12).rotateX(PI / 2), c, tf(sx * 0.66, 2.05, 0));
    p(cyl(0.14, 0.14, 0.14, 10).rotateX(PI / 2), f, tf(sx * 0.66, 2.05, 0.02), 0, 0);
    p(cyl(0.13, 0.15, 0.9, 7), c, tf(sx * 0.8, 1.72, 0.05, 0, 0, -sx * 0.55));
    p(sph(0.18, 8, 6), f, tf(sx * 1.05, 2.18, 0.05));
    p(cyl(0.16, 0.16, 0.5, 7), c, tf(sx * 0.32, 0.32, 0.05, 0, 0, sx * 0.15));
    p(sph(0.2, 8, 6), f, tf(sx * 0.4, 0.14, 0.2, 0, 0, 0, 1, 0.6, 1.4));
  }
  // Banane in der Hand, Ringelschwanz
  p(new THREE.TorusGeometry(0.34, 0.1, 6, 9, PI * 0.8), 0xffe040, tf(1.0, 2.12, 0.2, 0, 0, 0.2), 0.3);
  p(ring(0.3, 0.08, 14, PI * 1.6), c, tf(-0.78, 0.9, -0.4, 0, 0.5, 0.6));
  p(cone(0.16, 0.34, 6), c, tf(0, 2.62, 0, 0, 0, 0.3), 0, 0);
};

const idol: Paint = (p) => {
  const g = 0xffc030;
  const g2 = 0xe08a20;
  p(box(1.15, 1.0, 0.9), g, tf(0, 0.85, 0), 0.08);
  p(box(1.2, 0.2, 0.96), 0x30e0a0, tf(0, 0.62, 0), 0.6);
  p(box(1.4, 1.15, 1.0), g, tf(0, 1.92, 0), 0.08);
  p(box(1.5, 0.22, 1.1), g2, tf(0, 2.42, 0));
  for (let i = 0; i < 5; i++) p(shape([[-0.13, 0], [0.13, 0], [0.16, 0.45], [0, 0.66], [-0.16, 0.45]], 0.12), [0xff4a5a, 0x30c8ff, 0x30e0a0, 0x30c8ff, 0xff4a5a][i], tf((i - 2) * 0.27, 2.5, 0.1, 0, 0, -(i - 2) * 0.2), 0.3);
  for (const sx of [-1, 1]) {
    p(cyl(0.24, 0.24, 0.12, 12).rotateX(PI / 2), WHITE, tf(sx * 0.34, 2.08, 0.5), 0.6);
    p(cyl(0.12, 0.12, 0.14, 10).rotateX(PI / 2), INK, tf(sx * 0.34 + sx * 0.05, 2.04, 0.52), 0, 0);
    p(cyl(0.2, 0.2, 0.16, 10).rotateZ(PI / 2), g2, tf(sx * 0.78, 1.9, 0));
    // Arme im Ägypter-Tanz
    p(box(0.46, 0.22, 0.24), g, tf(sx * 0.78, 1.18, 0));
    p(box(0.22, 0.6, 0.24), g, tf(sx * 0.96, 1.18 + sx * 0.36, 0));
    p(box(0.34, 0.4, 0.5), g2, tf(sx * 0.32, 0.2, 0.08));
  }
  p(box(0.24, 0.4, 0.16), g2, tf(0, 1.92, 0.54), 0, 0);
  p(box(0.8, 0.26, 0.08), 0x5a1a2a, tf(0, 1.56, 0.5), 0, 0);
  for (let i = 0; i < 4; i++) p(box(0.15, 0.13, 0.08), WHITE, tf(-0.3 + i * 0.2, 1.62, 0.53), 0.5);
};

// ================= Nexus =================

/** Brandspur des Augenstrahls: glühende Kristallwand, kein Zierrat – hier zählt nur „nicht rein“. */
function burnWall(nova: boolean): Paint {
  return (p) => {
    const rock = nova ? 0x3a2422 : 0x3a2c86;
    const lit = nova ? 0xffb030 : 0xff7ac0;
    p(box(1.8, 0.1, L - 0.1), nova ? 0xff6a1a : 0xff3a8a, tf(0, 0.05, 0), 1.2);
    for (let i = 0; i < 13; i++) {
      const z = L / 2 - 0.45 - i * 0.5;
      const h = 2.1 + ((i * 5) % 4) * 0.34;
      const x = ((i * 3) % 5) * 0.24 - 0.48;
      p(new THREE.OctahedronGeometry(1).scale(0.52, h / 2, 0.46), i % 3 === 1 ? D : rock, tf(x, h * 0.42, z, 0, i * 0.8, (i % 2 ? 1 : -1) * 0.2), i % 3 === 1 ? 1 : 0);
      p(new THREE.OctahedronGeometry(1).scale(0.2, h * 0.3, 0.2), lit, tf(-x * 1.3, h * 0.26, z + 0.2, 0, i, (i % 2 ? -1 : 1) * 0.35), 1);
    }
  };
}

function eyeling(nova: boolean): Paint {
  return (p) => {
    const c = nova ? 0x74483a : 0x6a56c8;
    const d = nova ? 0x3a2422 : 0x3a2c86;
    const lit = nova ? 0xffb030 : 0x5ff0ff;
    p(sph(0.86, 16, 12), c, tf(0, 1.45, 0));
    p(cyl(0.62, 0.66, 0.16, 18).rotateX(PI / 2), nova ? 0xfff2c4 : 0xe8fbff, tf(0, 1.5, 0.68), 0.7);
    p(cyl(0.4, 0.4, 0.16, 16).rotateX(PI / 2), lit, tf(0.06, 1.48, 0.74), 1.1);
    p(sph(0.2, 10, 8), INK, tf(0.08, 1.47, 0.84, 0, 0, 0, 1, 1.3, 0.4), 0, 0);
    // Schweres Augenlid, freches Grinsen
    p(new THREE.SphereGeometry(0.92, 16, 6, 0, PI * 2, 0, PI * 0.33), d, tf(0, 1.45, 0, 0.35, 0, 0.12));
    p(shape([[-0.36, 0.08], [0.36, 0.08], [0.2, -0.14], [-0.2, -0.14]], 0.1), 0x10040c, tf(0, 0.78, 0.62, 0.4, 0, 0), 0, 0);
    for (const x of [-0.2, 0, 0.2]) p(cone(0.07, 0.15, 4), WHITE, tf(x, 0.81, 0.7, PI, 0, 0), 0.5);
    for (const sx of [-1, 1]) {
      p(cone(0.2, 0.75, 6), d, tf(sx * 0.62, 2.38, 0, 0, 0, -sx * 0.5));
      p(cone(0.09, 0.26, 5), lit, tf(sx * 0.8, 2.7, 0, 0, 0, -sx * 0.5), 1);
      // Zackige Flügel
      p(shape([[0, 0.1], [0.42, 0.62], [0.5, 0.18], [0.78, 0.2], [0.55, -0.12], [0.62, -0.42], [0.3, -0.24], [0, -0.3]].map(([x, y]) => [x * sx, y] as const), 0.1), lit, tf(sx * 0.68, 1.55, -0.1), 0.75);
      p(cone(0.13, 0.6, 5).rotateX(PI), d, tf(sx * 0.42, 0.52, 0, 0, 0, sx * 0.25), 0, 0);
    }
    // Schweif statt Beinen: es schwebt
    p(cone(0.34, 0.9, 7).rotateX(PI), d, tf(0, 0.5, 0));
    p(cone(0.16, 0.5, 6).rotateX(PI), lit, tf(0, 0.28, 0.1), 1.1);
    for (let i = 0; i < 3; i++) p(cone(0.12, 0.42 - Math.abs(i - 1) * 0.12, 5), lit, tf((i - 1) * 0.26, 2.42, -0.1, 0, 0, -(i - 1) * 0.3), 1);
  };
}

const LONG: Record<string, [Paint, Paint]> = {
  pumpkin: [coffin, swissRoll],
  pixel: [blockHill, serverWall],
  clockwork: [boiler(false), boiler(true)],
  toy: [dominoes, caterpillar],
  desert: [ribcage, wreck],
  jungle: [fallenTree, goldSnake],
  nexus: [burnWall(false), burnWall(true)],
};
const DANCER: Record<string, [Paint, Paint]> = {
  pumpkin: [ghost, gummyBear],
  pixel: [slime, bitBug],
  clockwork: [windupMouse(false), windupMouse(true)],
  toy: [duck, jackBox],
  desert: [cactus, octopus],
  jungle: [monkey, idol],
  nexus: [eyeling(false), eyeling(true)],
};

/** Langes Hindernis und Tänzer einer Welt. */
export function buildExtras(world: string): { long: THREE.BufferGeometry; dancer: THREE.BufferGeometry } {
  return { long: build(...LONG[world], 'long'), dancer: build(...DANCER[world], 'dancer') };
}

// ================= Nexus: Riesenarm (Armschwung) =================

/** Arm des Endgegners, liegt entlang +x über die ganze Straße; Ellbogen im Ursprung, Hand am anderen Rand. */
export function buildSweepArm(): THREE.BufferGeometry {
  const sb = new SkinBuilder();
  const len = TUNING.obstacles.sweepPivot + 4.4;
  for (const dim of [0, 1] as const) {
    const rock = dim ? 0x3a2422 : 0x3a2c86;
    const light = dim ? 0x74483a : 0x6a56c8;
    const lit = dim ? 0xffb030 : 0x5ff0ff;
    const p: Put = (geo, color, m, glow = 0, outline = 0.045) => void sb.add(geo, { color, glow, dim, outline: glow > 0.5 ? 0 : outline }, m);
    // Flach und breit: man sieht, dass man drüberspringen kann
    p(sph(1.05, 10, 7), light, tf(0, 0.55, -0.1));
    p(cyl(0.4, 0.62, len - 3.2, 8).rotateZ(-PI / 2), rock, tf((len - 3.2) / 2 + 0.3, 0.4, 0, 0, 0, 0, 1, 0.8, 1.05));
    for (let i = 0; i < 5; i++) {
      const x = 1.2 + i * 1.25;
      p(cyl(0.5, 0.56, 0.4, 8).rotateZ(PI / 2), light, tf(x, 0.4, 0, 0, 0, 0, 1, 0.8, 1.05));
      p(box(0.66, 0.12, 0.1), lit, tf(x + 0.62, 0.42, 0.52 - i * 0.02), 1.1);
    }
    // Hand mit vier Krallenfingern
    const hx = len - 2.5;
    p(sph(0.78, 10, 7), light, tf(hx, 0.44, 0, 0, 0, 0, 1.15, 0.62, 1.1));
    for (let f = 0; f < 4; f++) {
      const z = 0.66 - f * 0.44;
      p(cyl(0.17, 0.21, 0.9, 6).rotateZ(-PI / 2), rock, tf(hx + 1.05, 0.38, z, 0, -z * 0.35, 0));
      p(cone(0.18, 0.8, 6).rotateZ(-PI / 2), D, tf(hx + 1.8, 0.34, z * 1.45, 0, -z * 0.35, -0.15), 1);
    }
  }
  // Rote Leuchtkante vorn über alle Spuren
  const red = { color: D, glow: 1, dim: 2 as const };
  sb.add(mergeSimple([box(6.9, 0.1, 0.1)]), red, tf(TUNING.obstacles.sweepPivot, 0.1, 0.62));
  for (let i = 0; i < 14; i++) sb.add(cone(0.12, 0.26, 4), red, tf(TUNING.obstacles.sweepPivot - 3.2 + i * 0.49, 0.84, 0, 0, PI / 4, 0));
  return sb.build();
}
