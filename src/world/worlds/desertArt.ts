// Kipp-Wüste (A) und Versunkene Wüste (B): dieselbe surreale Wüste, B steht komplett unter Wasser.
// A = Sandstein, Dünen (auch kopfüber am Himmel), schwebende Felsen, Steingesichter, Kakteen, Riesensonne.
// B = dieselben Formen am Meeresgrund: Korallen statt Kakteen, Seetang, Quallen, Luftblasen, Lichtstrahlen.
// Die Strecke rollt wie eine Schraube (bend.ts, nur Optik); Quallen und Seetang wiegen sich (Skin-Shader).
import * as THREE from 'three';
import { PALETTE } from '../../config/palette';
import { SkinBuilder, rng, tf, type SkinDim } from '../../render/skin';
import { buildExtras } from './extras';
import type { ObstacleSkins, WagonSkins } from './WorldConfig';
import { wedgeGeo } from './pumpkinArt';

const D = PALETTE.danger;
const OL = 0.035;

const A = {
  sand: 0xf0a860,
  sandLight: 0xffcf8e,
  sandDark: 0xc8743a,
  stone: 0xd98a5a,
  stoneLight: 0xf2b07a,
  stoneDark: 0xa45a3a,
  magenta: 0xe83f9b,
  orange: 0xff8a3d,
  cactus: 0x4f9a52,
  cactusDark: 0x2f7a40,
  flower: 0xff5fae,
  bone: 0xf6e8cc,
  sun: 0xffe08a,
  teal: 0x2ee6d6,
  canvas: 0xfff0d8,
  wood: 0x9a5a34,
};
const B = {
  sand: 0x3f6a8e,
  sandLight: 0x5a8aae,
  sandDark: 0x2a4a6e,
  stone: 0x3a5a80,
  stoneLight: 0x4e76a0,
  stoneDark: 0x24405e,
  coral: 0xff6a9a,
  coral2: 0xff9a5a,
  coral3: 0xb48aff,
  teal: 0x2ee6d6,
  weed: 0x2a9a70,
  weedDark: 0x1e7058,
  jelly: 0x9ae0ff,
  jellyPink: 0xff9ae6,
  bone: 0xbcd2e0,
  bubble: 0xc8faff,
  urchin: 0x3a2a5a,
  wood: 0x3a3a52,
};
const CORALS = [B.coral, B.coral2, B.coral3, B.teal];

let DETAIL = 1;
const seg = (n: number): number => Math.max(3, Math.round(n * DETAIL));
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d, 1, 1, d > 6 ? Math.ceil(d / 6) : 1);
const sph = (r: number, ws = 7, hs = 5): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs));
const hemi = (r: number, ws = 10, hs = 4): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs), 0, Math.PI * 2, 0, Math.PI / 2);
const cyl = (rt: number, rb: number, h: number, s = 8): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, seg(s));
const cone = (r: number, h: number, s = 6): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, s <= 4 ? s : seg(s));
const arc = (r: number, t: number, rs: number, ts: number, a = Math.PI): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, seg(rs), seg(ts), a);

/** Gruppen-Transformation: alle lokalen Teile hängen an G. */
class P {
  constructor(
    readonly b: SkinBuilder,
    readonly G: THREE.Matrix4,
    readonly dim: SkinDim,
    readonly outline = 0,
  ) {}
  add(geo: THREE.BufferGeometry, color: number, local: THREE.Matrix4, glow = 0, sway = 0, outline = this.outline): void {
    this.b.add(geo, { color, glow, dim: this.dim, outline, sway }, this.G.clone().multiply(local));
  }
}

const at = (b: SkinBuilder, x: number, y: number, z: number, ry: number, s: number, dim: SkinDim, outline = 0): P =>
  new P(b, tf(x, y, z, 0, ry, 0, s, s, s), dim, outline);

// ================= Kulissen-Bausteine (jeweils A und B an derselben Stelle) =================

/** Kaktus (A) ↔ Korallenbaum (B). */
function cactus(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const s = 0.8 + r() * 0.7;
  const ry = r() * 6;
  const a = at(b, x, 0, z, ry, s, 0);
  const h = 2.6 + r() * 1.6;
  a.add(cyl(0.32, 0.36, h, 8), A.cactus, tf(0, h / 2, 0));
  a.add(sph(0.32, 8, 4), A.cactus, tf(0, h, 0));
  for (const sx of [-1, 1]) {
    if (r() < 0.25) continue;
    const ay = h * (0.35 + r() * 0.25);
    const al = 0.9 + r() * 0.8;
    a.add(cyl(0.2, 0.2, 0.6, 6), A.cactusDark, tf(sx * 0.45, ay, 0, 0, 0, Math.PI / 2));
    a.add(cyl(0.2, 0.2, al, 6), A.cactus, tf(sx * 0.72, ay + al / 2, 0));
    a.add(sph(0.2, 6, 3), A.cactus, tf(sx * 0.72, ay + al, 0));
  }
  if (r() < 0.6) a.add(sph(0.18, 6, 4), A.flower, tf(0.1, h + 0.25, 0), 0.3);
  const g = at(b, x, 0, z, ry, s, 1);
  const c = CORALS[Math.floor(r() * CORALS.length)];
  g.add(cyl(0.18, 0.3, h * 0.55, 6), c, tf(0, h * 0.27, 0), 0.15);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.4;
    const l = h * (0.35 + r() * 0.3);
    g.add(cyl(0.1, 0.16, l, 5), c, tf(Math.cos(ang) * 0.35, h * 0.5 + l * 0.4, Math.sin(ang) * 0.35, Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5), 0.2, 0.25);
    g.add(sph(0.15, 5, 3), c, tf(Math.cos(ang) * (0.35 + l * 0.45), h * 0.5 + l * 0.85, Math.sin(ang) * (0.35 + l * 0.45)), 0.45, 0.25);
  }
}

/** Geschichteter Sandsteinfels (A) ↔ derselbe Fels mit Korallen und Seepocken (B). */
function rock(b: SkinBuilder, x: number, z: number, s: number, r: () => number): void {
  const ry = r() * 6;
  const layers = 2 + Math.floor(r() * 3);
  for (const dim of [0, 1] as const) {
    const p = at(b, x, 0, z, ry, s, dim);
    const cols = dim ? [B.stone, B.stoneLight, B.stoneDark] : [A.stone, A.stoneLight, A.stoneDark];
    let y = 0;
    for (let i = 0; i < layers; i++) {
      const w = 1.8 - i * 0.3 + ((i * 7) % 3) * 0.1;
      const h = 0.6 + ((i * 5) % 3) * 0.2;
      p.add(cyl(w * 0.8, w, h, 7), cols[i % 3], tf(((i % 2) - 0.5) * 0.2, y + h / 2, 0, 0, i * 0.5, 0));
      y += h;
    }
    if (dim === 1) {
      for (let i = 0; i < 3; i++) p.add(sph(0.22, 5, 3), CORALS[(i + layers) % 4], tf(Math.cos(i * 2.1) * 0.9, y - 0.1 - i * 0.3, Math.sin(i * 2.1) * 0.9), 0.4);
    }
  }
}

/** Seetang-Büschel (nur B), wiegt sich; in A an der Stelle eine kleine Sanddüne. */
function seaweed(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const g = at(b, x, 0, z, r() * 6, 1, 1);
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const h = 2.2 + r() * 3;
    const ox = (r() - 0.5) * 1.2;
    const oz = (r() - 0.5) * 1.2;
    for (let k = 0; k < 3; k++) g.add(box(0.28, h / 3, 0.06), k % 2 ? B.weed : B.weedDark, tf(ox + Math.sin(k + i) * 0.15, (k + 0.5) * (h / 3), oz, 0, i, Math.sin(k * 2 + i) * 0.15), 0.1, 0.6 + k * 0.3);
  }
  const a = at(b, x, 0, z, r() * 6, 1, 0);
  a.add(hemi(1.4, 8, 3), A.sandLight, tf(0, 0, 0, 0, 0, 0, 1.4, 0.45, 1));
}

/** Knochen-Bogen im Sand (Rippe) – beide Welten. */
function rib(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const s = 1 + r() * 0.8;
  const ry = r() * 6;
  for (const dim of [0, 1] as const) {
    const p = at(b, x, -0.4, z, ry, s, dim);
    p.add(arc(1.6, 0.14, 4, 10, Math.PI * 0.85), dim ? B.bone : A.bone, tf(0, 0, 0, 0, 0, 0.1));
    if (dim === 1) p.add(sph(0.2, 5, 3), B.coral, tf(-1.2, 1.2, 0), 0.5);
  }
}

/** Steingesicht (Stele mit Brauen, Nase, Leuchtaugen). */
function stoneFace(b: SkinBuilder, x: number, z: number, side: number, s: number): void {
  for (const dim of [0, 1] as const) {
    const p = at(b, x, 0, z, -side * 0.5, s, dim);
    const st = dim ? B.stone : A.stone;
    const dk = dim ? B.stoneDark : A.stoneDark;
    p.add(box(2.4, 5.6, 2), st, tf(0, 2.8, 0));
    p.add(box(2.6, 0.5, 2.2), dk, tf(0, 5.85, 0));
    p.add(box(2.5, 0.35, 0.5), dk, tf(0, 4.1, 1.05));
    p.add(box(0.5, 1.3, 0.6), st, tf(0, 3.3, 1.2));
    p.add(box(1.3, 0.2, 0.3), dk, tf(0, 2.2, 1.05));
    for (const sx of [-0.6, 0.6]) p.add(box(0.5, 0.18, 0.1), dim ? B.teal : A.magenta, tf(sx, 3.8, 1.02), 0.9);
    if (dim === 1) {
      for (let i = 0; i < 4; i++) p.add(sph(0.25, 5, 3), CORALS[i], tf(-1.1 + i * 0.7, 6.15, 0.6 - (i % 2) * 1.2), 0.4);
      for (let i = 0; i < 2; i++) p.add(box(0.25, 2.5, 0.06), B.weed, tf(i ? 1 : -1.05, 1.25, 1.05), 0.1, 0.8);
    }
  }
}

/** Schwebender Fels mit Spitze nach unten; A: Sand rieselt, B: Blasen steigen. */
function floatRock(b: SkinBuilder, x: number, y: number, z: number, s: number, r: () => number): void {
  const ry = r() * 6;
  for (const dim of [0, 1] as const) {
    const p = at(b, x, y, z, ry, s, dim);
    p.add(cyl(1.6, 1.4, 0.7, 7), dim ? B.sandLight : A.sandLight, tf(0, 0.35, 0));
    p.add(cone(1.4, 2.6, 7), dim ? B.stone : A.stone, tf(0, -1.3, 0, Math.PI, 0, 0));
    p.add(cyl(1.0, 1.3, 0.5, 7), dim ? B.stoneDark : A.stoneDark, tf(0, -0.25, 0));
    if (dim === 0) {
      p.add(box(0.12, 3.5, 0.12), A.sandLight, tf(0.2, -4, 0), 0.35);
      if (r() < 0.6) p.add(cyl(0.22, 0.26, 0.9, 6), A.cactus, tf(0.6, 1.1, 0.2));
    } else {
      for (let i = 0; i < 4; i++) p.add(sph(0.12 + i * 0.03, 5, 3), B.bubble, tf(0.3 * Math.sin(i * 2), 1 + i * 0.8, 0.3 * Math.cos(i * 2)), 0.8, 0.5);
      p.add(sph(0.35, 6, 3), B.coral, tf(-0.6, 0.8, 0.3), 0.4);
    }
  }
}

/** Qualle (B, leuchtet, wiegt sich) ↔ schwebende Sandkugel mit Ring (A). */
function jelly(b: SkinBuilder, x: number, y: number, z: number, s: number, pink: boolean): void {
  const g = at(b, x, y, z, 0, s, 1);
  const c = pink ? B.jellyPink : B.jelly;
  g.add(hemi(1, 10, 4), c, tf(0, 0, 0, 0, 0, 0, 1, 0.75, 1), 0.65, 0.5);
  g.add(cyl(0.95, 0.95, 0.12, 10), c, tf(0, 0.02, 0), 0.8, 0.5);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    g.add(box(0.07, 2.2 + (i % 3) * 0.5, 0.07), c, tf(Math.cos(ang) * 0.6, -1.2 - (i % 3) * 0.25, Math.sin(ang) * 0.6), 0.7, 0.9);
  }
  const a = at(b, x, y, z, 0, s, 0);
  a.add(sph(0.6, 7, 5), A.sandLight, tf(0, 0, 0), 0.15, 0.4);
  a.add(arc(1.0, 0.06, 3, 14, Math.PI * 2), A.magenta, tf(0, 0, 0, 1.3, 0, 0.3), 0.7, 0.4);
}

/** Düne kopfüber am Himmel (A: Sandfahne fällt herab, B: Seetang hängt herunter). */
function ceilingDune(b: SkinBuilder, x: number, y: number, z: number, s: number, fall: boolean): void {
  for (const dim of [0, 1] as const) {
    const p = at(b, x, y, z, 0.3, s, dim);
    p.add(hemi(5, 10, 4), dim ? B.sand : A.sand, tf(0, 0, 0, Math.PI, 0, 0, 1.4, 0.5, 1));
    p.add(hemi(2.6, 8, 3), dim ? B.sandLight : A.sandLight, tf(2.5, -0.1, 1.5, Math.PI, 0, 0, 1.4, 0.7, 1));
    if (fall && dim === 0) p.add(box(0.5, y / s, 0.5), A.sandLight, tf(1.5, -y / s / 2, 0), 0.4);
    if (dim === 1) {
      for (let i = 0; i < 3; i++) p.add(box(0.3, 3 + i, 0.06), B.weed, tf(-3 + i * 2.5, -1.5 - i * 0.5, 0.5), 0.15, 0.8);
      if (fall) for (let i = 0; i < 6; i++) p.add(sph(0.18 + (i % 3) * 0.08, 5, 3), B.bubble, tf(1.5 + Math.sin(i) * 0.3, -(y / s) * (i / 6), 0), 0.8, 0.5);
    }
  }
}

// ================= Wahrzeichen =================

/** Riesiger Brustkorb über der Strecke (A: ausgebleichte Rippen, B: Walskelett mit Quallen). */
function ribArch(b: SkinBuilder, z: number, side: number): void {
  const R = 9.4;
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, -0.6, z, 0, 1, dim, OL);
    const c = dim ? B.bone : A.bone;
    for (let i = 0; i < 6; i++) {
      const rz = -7 + i * 2.8;
      const rr = R - Math.abs(i - 2.5) * 0.45;
      p.add(arc(rr, 0.42, 5, 14), c, tf(0, 0, rz, 0, 0, 0));
    }
    // Wirbelsäule oben
    for (let i = 0; i < 8; i++) p.add(box(1.0, 0.8, 1.1), c, tf(0, R + 0.5, -8 + i * 2.2, 0.15, 0, 0));
    // Schädel neben der Strecke
    const s = at(b, side * 13, 0, z - 12, side * 0.6, 1, dim, OL);
    s.add(sph(3.2, 10, 7), c, tf(0, 2.6, 0, 0, 0, 0, 1, 0.8, 1.3));
    s.add(box(4.4, 1.4, 5.5), c, tf(0, 0.6, 2.8));
    for (const sx of [-1.3, 1.3]) s.add(sph(0.9, 6, 4), dim ? B.teal : A.magenta, tf(sx, 3.2, 3.2), 0.9);
    if (dim === 1) {
      jelly(b, side * -6.5, 7, z - 2, 1.4, false);
      jelly(b, side * 7, 10, z + 4, 1.1, true);
      for (let i = 0; i < 5; i++) p.add(sph(0.35, 5, 3), CORALS[i % 4], tf((i - 2) * 1.6, R + 1.0, -6 + i * 3), 0.5);
    }
  }
}

/** Gekipptes Stundenglas neben der Strecke (A: leuchtender Sand rieselt, B: Wasser mit Qualle). */
function hourglass(b: SkinBuilder, z: number, side: number): void {
  for (const dim of [0, 1] as const) {
    const p = new P(b, tf(side * 12.5, 0, z, 0, 0.4, side * 0.22, 1, 1, 1), dim, OL);
    const frame = dim ? B.stoneDark : A.stoneDark;
    const glass = dim ? 0x6ab8d8 : 0xffe6c0;
    p.add(cyl(4.2, 4.6, 1.2, 10), frame, tf(0, 0.6, 0));
    p.add(cyl(4.2, 4.0, 1.2, 10), frame, tf(0, 15.4, 0));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      p.add(cyl(0.35, 0.35, 14, 6), frame, tf(Math.cos(a) * 3.6, 8, Math.sin(a) * 3.6));
    }
    p.add(cone(3.2, 6.6, 10), glass, tf(0, 4.5, 0, Math.PI, 0, 0), 0.25);
    p.add(cone(3.2, 6.6, 10), glass, tf(0, 11.5, 0), 0.25);
    if (dim === 0) {
      p.add(cone(2.6, 2.2, 10), A.sandLight, tf(0, 2.3, 0), 0.5);
      p.add(cyl(1.6, 0.2, 1.8, 10), A.sandLight, tf(0, 9.6, 0), 0.5);
      p.add(box(0.18, 5.8, 0.18), A.sun, tf(0, 5.6, 0), 1);
    } else {
      jelly(b, side * 12.5 + side * 2.2, 11, z, 1, true);
      for (let i = 0; i < 7; i++) p.add(sph(0.2, 5, 3), B.bubble, tf(Math.sin(i * 1.7) * 1.2, 2.5 + i * 1.6, Math.cos(i * 1.7) * 1.2), 0.85, 0.5);
    }
  }
}

/** Verdrehter Steinbogen über der Strecke: Blöcke drehen sich wie eine Schraube. */
function twistArch(b: SkinBuilder, z: number): void {
  const R = 9.2;
  const n = 13;
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, -0.4, z, 0, 1, dim, OL);
    const cols = dim ? [B.stone, B.stoneLight, B.stoneDark] : [A.stone, A.stoneLight, A.magenta];
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1)) * Math.PI;
      p.add(box(2.0, 2.4, 2.0), cols[i % 3], tf(Math.cos(a) * R, Math.sin(a) * R, 0, i * 0.24, 0, a));
      if (dim === 1 && i % 3 === 1) p.add(sph(0.5, 6, 4), CORALS[i % 4], tf(Math.cos(a) * (R + 1.2), Math.sin(a) * (R + 1.2), 0.5), 0.5);
    }
    for (const sx of [-1, 1]) p.add(cyl(1.8, 2.2, 1.2, 8), dim ? B.stoneDark : A.stoneDark, tf(sx * R, 0.4, 0));
    if (dim === 1) for (let i = 0; i < 4; i++) p.add(box(0.3, 2.2, 0.06), B.weed, tf(-4.5 + i * 3, R * 0.98 - 0.5 - Math.abs(i - 1.5) * 0.4, 1.05), 0.15, 0.8);
  }
}

/** Riesen-Düne hängt kopfüber über der Strecke (A: Sandfall daneben, B: Blasensäule und Riesen-Qualle). */
function hangingDune(b: SkinBuilder, z: number, side: number): void {
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, 21, z, 0.2, 1, dim);
    p.add(hemi(11, 12, 5), dim ? B.sand : A.sand, tf(0, 0, 0, Math.PI, 0, 0, 1.3, 0.42, 0.9));
    p.add(hemi(5, 9, 4), dim ? B.sandLight : A.sandLight, tf(side * 6, -0.5, 3, Math.PI, 0, 0, 1.3, 0.6, 1));
    p.add(hemi(4, 8, 3), dim ? B.sandDark : A.sandDark, tf(-side * 7, -0.4, -4, Math.PI, 0, 0, 1.2, 0.5, 1));
    // Steinbrocken hängen an der Düne
    for (let i = 0; i < 3; i++) p.add(cone(0.9, 2.6, 6), dim ? B.stone : A.stone, tf(-6 + i * 6, -5.4 + (i % 2) * 0.8, (i - 1) * 3, Math.PI, 0, 0));
  }
  const fx = side * 9.5;
  const a = at(b, fx, 0, z, 0, 1, 0);
  a.add(box(1.1, 19, 1.1), A.sandLight, tf(0, 9.5, 0), 0.45);
  a.add(cone(3.2, 2.2, 8), A.sandLight, tf(0, 1.1, 0), 0.2);
  const g = at(b, fx, 0, z, 0, 1, 1);
  for (let i = 0; i < 14; i++) g.add(sph(0.25 + (i % 3) * 0.12, 6, 4), B.bubble, tf(Math.sin(i * 2.3) * 0.6, 0.8 + i * 1.3, Math.cos(i * 1.7) * 0.6), 0.85, 0.5);
  jelly(b, -side * 8, 12, z + 6, 2.2, false);
}

const BUDGET = 11000;

export function buildDesertScenery(seed: number, L: number): THREE.BufferGeometry {
  DETAIL = 0.65;
  const b = new SkinBuilder();
  const r = rng(seed * 4813 + 211);
  const heroSide = seed % 2 ? 1 : -1;
  const hz = -L * 0.2;
  const hero = seed % 4;
  if (hero === 1) ribArch(b, hz, heroSide);
  else if (hero === 2) twistArch(b, hz);
  else if (hero === 3) hangingDune(b, hz, heroSide);
  else hourglass(b, hz, heroSide);
  // Platz fürs Wahrzeichen
  const nearBlocked = (side: number, z: number): boolean =>
    ((hero === 1 || hero === 2) && Math.abs(z - hz) < 9) || (hero === 3 && side === heroSide && Math.abs(z - hz) < 4);
  const farBlocked = (side: number, z: number): boolean =>
    (hero === 0 && side === heroSide && Math.abs(z - hz) < 9) || (hero === 1 && side === heroSide && Math.abs(z - hz + 12) < 7);

  for (const side of [-1, 1]) {
    // Sandboden mit Dünenwellen ↔ Meeresgrund
    b.add(box(26, 0.5, L), { color: A.sand, dim: 0 }, tf(side * 16.9, -0.27, 0));
    b.add(box(26, 0.5, L), { color: B.sand, dim: 1 }, tf(side * 16.9, -0.27, 0));
    // Randstein der Strecke
    b.add(box(0.5, 0.3, L), { color: A.stoneDark, dim: 0 }, tf(side * 4.15, 0.05, 0));
    b.add(box(0.5, 0.3, L), { color: B.stoneDark, dim: 1 }, tf(side * 4.15, 0.05, 0));
    b.add(box(0.52, 0.05, L), { color: A.orange, dim: 0, glow: 0.35 }, tf(side * 4.15, 0.22, 0));
    b.add(box(0.52, 0.05, L), { color: B.teal, dim: 1, glow: 0.45 }, tf(side * 4.15, 0.22, 0));
    // Dünen am Rand (flache Hügel) in beiden Welten
    for (let i = 0; i < 2; i++) {
      const dz = (r() - 0.5) * L * 0.8;
      const dx = side * (14 + r() * 8);
      const s = 3 + r() * 3;
      b.add(hemi(s, 9, 3), { color: A.sandLight, dim: 0 }, tf(dx, 0, dz, 0, r() * 3, 0, 2.2, 0.55, 1));
      b.add(hemi(s, 9, 3), { color: B.sandLight, dim: 1 }, tf(dx, 0, dz, 0, r() * 3, 0, 2.2, 0.55, 1));
    }
    // Lichtflecken (B: Lichtnetz von oben)
    if (r() < 0.7) b.add(box(4, 0.02, 7), { color: B.teal, dim: 1, glow: 0.3 }, tf(side * (8 + r() * 5), 0.03, (r() - 0.5) * L * 0.6, 0, 0.6, 0));

    // Nahe Reihe: Kakteen ↔ Korallen, Felsen, Seetang, Rippen
    for (let z = -L / 2 + 2 + r() * 3; z < L / 2 - 1; z += 5 + r() * 4.5) {
      if (nearBlocked(side, z)) continue;
      const x = side * (5.8 + r() * 1.8);
      const k = r();
      if (k < 0.34) cactus(b, x, z, r);
      else if (k < 0.58) rock(b, x + side * 0.4, z, 0.6 + r() * 0.3, r);
      else if (k < 0.8) seaweed(b, x, z, r);
      else rib(b, x + side * 0.6, z, r);
    }

    // Hintere Reihe: Steingesichter, große Felsen, schwebende Felsen
    let face = false;
    let n = 0;
    for (let z = -L / 2 + 3 + r() * 2; z < L / 2 - 2; z += 8 + r() * 4) {
      if (b.triangleCount > BUDGET * (side < 0 ? 0.58 : 0.86)) break;
      if (farBlocked(side, z)) continue;
      const k = (n + (side > 0 ? 1 : 0) + seed) % 3;
      n++;
      const x = side * (11 + r() * 3);
      if (k === 0 && !face) {
        face = true;
        stoneFace(b, x, z, side, 1.1 + r() * 0.4);
      } else if (k === 1) rock(b, x, z, 1.3 + r() * 0.8, r);
      else floatRock(b, x, 5 + r() * 4, z, 0.9 + r() * 0.5, r);
    }
  }
  // Am Himmel: Düne kopfüber (nicht über dem Hänge-Wahrzeichen) und Quallen ↔ Sandkugeln
  if (hero !== 3 && b.triangleCount < BUDGET * 0.9) {
    const side = r() < 0.5 ? -1 : 1;
    ceilingDune(b, side * (15 + r() * 6), 19 + r() * 6, (r() - 0.5) * L * 0.6, 1 + r() * 0.4, r() < 0.7);
  }
  for (let i = 0; i < 2; i++) {
    if (b.triangleCount > BUDGET * 0.95) break;
    const side = r() < 0.5 ? -1 : 1;
    jelly(b, side * (7 + r() * 8), 6 + r() * 6, (r() - 0.5) * L, 0.6 + r() * 0.5, r() < 0.4);
  }
  return b.build();
}

// ================= Hindernisse =================

function dangerBar(b: SkinBuilder, w: number, y: number, z: number, n: number): void {
  b.add(box(w, 0.08, 0.12), { color: D, glow: 1, dim: 2 }, tf(0, y, z));
  for (let i = 0; i < n; i++) b.add(cone(0.11, 0.22, 4), { color: D, glow: 1, dim: 2 }, tf(-w / 2 + (i + 0.5) * (w / n), y + 0.13, z, 0, Math.PI / 4, 0));
}

function spikes(p: P, w: number, y: number, n: number, size: number): void {
  for (let i = 0; i < n; i++) p.add(cone(size * 0.5, size, 4), D, tf(-w / 2 + (i + 0.5) * (w / n), y + size / 2, 0, 0, Math.PI / 4, 0), 1, 0, 0);
}

/** Gefahren-Augen (Hindernisse). */
function eyes(p: P, y: number, z: number, s = 1): void {
  for (const sx of [-1, 1]) {
    p.add(cyl(0.13 * s, 0.13 * s, 0.06, 8), D, tf(sx * 0.3 * s, y, z, Math.PI / 2, 0, 0), 1, 0, 0);
    p.add(box(0.36 * s, 0.07 * s, 0.06), D, tf(sx * 0.32 * s, y + 0.2 * s, z, 0, 0, sx * 0.4), 1, 0, 0);
  }
}

/** Seepocken/Korallen-Tupfer auf einer Fläche (B). */
function barnacles(p: P, w: number, y: number, z: number, n: number, r: () => number): void {
  for (let i = 0; i < n; i++) p.add(sph(0.08 + r() * 0.07, 5, 3), CORALS[i % 4], tf((r() - 0.5) * w, y + (r() - 0.5) * 0.3, z), 0.45, 0, 0);
}

export function buildDesertObstacles(o: { width: number; lowHeight: number; wallHeight: number; riftHeight: number }): ObstacleSkins {
  DETAIL = 1;
  const W = o.width;
  const r = rng(91);

  // --- low 0: drei Sandsteinquader ↔ mit Korallen bewachsen ---
  const low0 = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(low0, 0, 0, 0, 0, 1, dim, OL);
    for (let i = 0; i < 3; i++) {
      const x = -0.6 + i * 0.6;
      p.add(box(0.56, 0.5, 0.5), dim ? [B.stone, B.stoneLight, B.stone][i] : [A.stone, A.stoneLight, A.stone][i], tf(x, 0.25, 0, 0, (i - 1) * 0.15, 0));
      p.add(box(0.58, 0.07, 0.52), dim ? B.stoneDark : A.magenta, tf(x, 0.3, 0, 0, (i - 1) * 0.15, 0), dim ? 0 : 0.2);
    }
    if (dim === 1) barnacles(p, 1.6, 0.48, 0.1, 7, r);
  }
  dangerBar(low0, W, 0.02, 0.32, 6);

  // --- low 1: Riesenknochen quer ↔ mit Seetang und Seestern ---
  const low1 = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(low1, 0, 0, 0, 0, 1, dim, OL);
    const c = dim ? B.bone : A.bone;
    p.add(cyl(0.16, 0.16, W * 0.75, 8), c, tf(0, 0.28, 0, 0, 0, Math.PI / 2));
    for (const sx of [-1, 1]) for (const sz of [-0.12, 0.12]) p.add(sph(0.24, 8, 6), c, tf(sx * W * 0.4, 0.28, sz));
    if (dim === 1) {
      for (let i = 0; i < 5; i++) p.add(cone(0.06, 0.3, 4), B.coral2, tf(0.3, 0.5, 0.1, 0, 0, (i / 5) * Math.PI * 2, 1, 1, 0.4), 0.5, 0, 0);
      p.add(box(0.12, 0.6, 0.04), B.weed, tf(-0.4, 0.6, 0.15), 0.1, 0.8, 0);
    }
  }
  dangerBar(low1, W, 0.02, 0.32, 6);

  // --- low 2: liegende Amphoren ↔ dieselben mit Luftblasen ---
  const low2 = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(low2, 0, 0, 0, 0, 1, dim, OL);
    for (let i = 0; i < 3; i++) {
      const x = -0.6 + i * 0.6;
      const c = dim ? (i % 2 ? B.coral2 : B.stoneLight) : i % 2 ? A.orange : A.stoneDark;
      p.add(sph(0.27, 8, 6), c, tf(x, 0.27, 0, 0.3, 0, 0, 1, 1, 1.3));
      p.add(cyl(0.1, 0.14, 0.25, 7), c, tf(x, 0.32, 0.4, Math.PI / 2 + 0.3, 0, 0));
      p.add(cyl(0.14, 0.14, 0.05, 7), dim ? B.stoneDark : A.magenta, tf(x, 0.36, 0.53, Math.PI / 2 + 0.3, 0, 0));
    }
    if (dim === 1) for (let i = 0; i < 4; i++) p.add(sph(0.06 + i * 0.02, 5, 3), B.bubble, tf(-0.6 + i * 0.4, 0.6 + i * 0.12, 0.3), 0.8, 0.5, 0);
  }
  dangerBar(low2, W, 0.02, 0.32, 6);

  // --- low 3: Kugelkakteen ↔ Seeigel ---
  const low3 = new SkinBuilder();
  {
    const a = at(low3, 0, 0, 0, 0, 1, 0, OL);
    const g = at(low3, 0, 0, 0, 0, 1, 1, OL);
    for (let i = 0; i < 3; i++) {
      const x = -0.6 + i * 0.6;
      a.add(sph(0.28, 9, 6), A.cactus, tf(x, 0.26, 0, 0, i, 0, 1, 0.95, 1));
      for (let k = 0; k < 6; k++) a.add(cone(0.03, 0.14, 3), A.bone, tf(x + Math.cos(k) * 0.26, 0.3 + Math.sin(k * 2) * 0.12, Math.sin(k) * 0.26, 0, 0, Math.cos(k) * -1.2), 0, 0, 0);
      a.add(sph(0.08, 5, 3), A.flower, tf(x, 0.54, 0), 0.3);
      g.add(sph(0.22, 8, 5), B.urchin, tf(x, 0.24, 0));
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        g.add(cone(0.03, 0.34, 3), B.coral3, tf(x + Math.cos(ang) * 0.24, 0.26 + Math.sin(k * 1.7) * 0.1, Math.sin(ang) * 0.24, Math.sin(ang) * 1.2, 0, -Math.cos(ang) * 1.2), 0.5, 0, 0);
      }
    }
  }
  dangerBar(low3, W, 0.02, 0.32, 6);

  // --- wall 0: Sandsteinsäule mit Auge ↔ bewachsen ---
  const wall0 = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(wall0, 0, 0, 0, 0, 1, dim, OL);
    const cols = dim ? [B.stone, B.stoneLight, B.stoneDark] : [A.stone, A.stoneLight, A.magenta];
    for (let j = 0; j < 4; j++) p.add(box(1.75 - (j % 2) * 0.1, 0.68, 0.85), cols[j % 3], tf((j % 2) * 0.05, 0.34 + j * 0.68, 0, 0, (j % 2) * 0.08, 0));
    eyes(p, 2.0, 0.44, 0.9);
    if (dim === 1) {
      barnacles(p, 1.6, 1.0, 0.44, 8, r);
      for (let i = 0; i < 2; i++) p.add(box(0.18, 1.4, 0.04), B.weed, tf(i ? 0.7 : -0.7, 0.8, 0.45), 0.1, 0.8, 0);
    }
    spikes(p, 1.6, 2.72, 4, 0.34);
  }

  // --- wall 1: Steingesicht-Stele ↔ mit leuchtenden Türkis-Augen ---
  const wall1 = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(wall1, 0, 0, 0, 0, 1, dim, OL);
    const st = dim ? B.stone : A.stone;
    const dk = dim ? B.stoneDark : A.stoneDark;
    p.add(box(1.7, 2.6, 0.9), st, tf(0, 1.3, 0));
    p.add(box(1.8, 0.25, 1.0), dk, tf(0, 2.6, 0));
    p.add(box(1.7, 0.2, 0.3), dk, tf(0, 1.95, 0.5));
    p.add(box(0.36, 0.7, 0.35), st, tf(0, 1.5, 0.6));
    p.add(box(0.9, 0.12, 0.2), dk, tf(0, 0.9, 0.48));
    eyes(p, 1.75, 0.47, 0.8);
    if (dim === 1) barnacles(p, 1.5, 2.3, 0.46, 6, r);
    spikes(p, 1.6, 2.72, 4, 0.3);
  }

  // --- wall 2: Kaktus-Gruppe ↔ Korallenbaum ---
  const wall2 = new SkinBuilder();
  {
    const a = at(wall2, 0, 0, 0, 0, 1, 0, OL);
    a.add(cyl(0.42, 0.48, 2.6, 10), A.cactus, tf(0, 1.3, 0));
    a.add(sph(0.42, 10, 5), A.cactus, tf(0, 2.6, 0));
    for (const sx of [-1, 1]) {
      a.add(cyl(0.24, 0.24, 0.5, 8), A.cactusDark, tf(sx * 0.6, 1.2, 0, 0, 0, Math.PI / 2));
      a.add(cyl(0.24, 0.24, 1.0, 8), A.cactus, tf(sx * 0.8, 1.7, 0));
      a.add(sph(0.24, 8, 4), A.cactus, tf(sx * 0.8, 2.2, 0));
    }
    for (let i = 0; i < 10; i++) a.add(cone(0.025, 0.14, 3), A.bone, tf(Math.sin(i * 2.4) * 0.45, 0.4 + i * 0.22, 0.42, Math.PI / 2, 0, 0), 0, 0, 0);
    eyes(a, 1.9, 0.44, 0.7);
    spikes(a, 1.6, 2.72, 4, 0.3);
    const g = at(wall2, 0, 0, 0, 0, 1, 1, OL);
    g.add(cyl(0.3, 0.5, 1.5, 8), B.coral, tf(0, 0.75, 0), 0.2);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      g.add(cyl(0.12, 0.2, 1.4, 6), CORALS[i % 4], tf(Math.cos(ang) * 0.45, 1.9, Math.sin(ang) * 0.3, Math.sin(ang) * 0.4, 0, -Math.cos(ang) * 0.5), 0.3, 0, 0);
      g.add(sph(0.2, 6, 4), CORALS[i % 4], tf(Math.cos(ang) * 0.8, 2.5, Math.sin(ang) * 0.5), 0.5, 0, 0);
    }
    eyes(g, 1.4, 0.48, 0.7);
    spikes(g, 1.6, 2.72, 4, 0.3);
  }

  // --- mover: Sand-Golem ↔ Riff-Krabbe ---
  const mover = new SkinBuilder();
  {
    const a = at(mover, 0, 0, 0, 0, 1, 0, OL);
    for (const sx of [-0.45, 0.45]) a.add(cyl(0.3, 0.38, 0.9, 7), A.stoneDark, tf(sx, 0.45, 0));
    a.add(sph(0.85, 10, 7), A.stone, tf(0, 1.5, 0, 0, 0, 0, 1.1, 1, 0.8));
    a.add(box(1.6, 0.18, 1.1), A.magenta, tf(0, 1.3, 0), 0.2);
    for (const sx of [-1, 1]) {
      a.add(sph(0.38, 8, 5), A.stoneLight, tf(sx * 1.05, 1.75, 0));
      a.add(cyl(0.22, 0.3, 1.1, 7), A.stone, tf(sx * 1.15, 1.1, 0.1, 0, 0, sx * 0.15));
    }
    a.add(sph(0.55, 9, 6), A.stoneLight, tf(0, 2.55, 0.05));
    eyes(a, 2.6, 0.52, 0.7);
    for (let i = 0; i < 3; i++) a.add(cyl(0.12, 0.14, 0.4 + i * 0.1, 6), A.cactus, tf(-0.3 + i * 0.3, 3.15, 0));
    spikes(a, 1.0, 3.05, 3, 0.32);
    const g = at(mover, 0, 0, 0, 0, 1, 1, OL);
    g.add(sph(0.95, 12, 7), B.coral, tf(0, 1.0, 0, 0, 0, 0, 1.25, 0.6, 0.9), 0.1);
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) g.add(cyl(0.07, 0.07, 1.0, 5), B.coral2, tf(sx * (0.9 + k * 0.1), 0.45, -0.4 + k * 0.4, 0, 0, sx * 0.9));
      g.add(cyl(0.12, 0.12, 0.8, 6), B.coral, tf(sx * 0.95, 1.5, 0.45, 0.6, 0, sx * -0.4));
      g.add(sph(0.38, 8, 5), B.coral, tf(sx * 1.15, 2.0, 0.65, 0, 0, 0, 1, 0.7, 1.3), 0.1);
      g.add(cone(0.16, 0.5, 5), B.coral2, tf(sx * 1.05, 2.3, 0.9, -0.5, 0, sx * 0.3), 0.2);
      g.add(cyl(0.05, 0.05, 0.6, 5), B.coral2, tf(sx * 0.3, 1.7, 0.4));
      g.add(sph(0.12, 6, 4), D, tf(sx * 0.3, 2.05, 0.45), 1, 0, 0);
    }
    for (let i = 0; i < 4; i++) g.add(sph(0.1, 5, 3), B.bubble, tf(-0.2 + i * 0.15, 2.4 + i * 0.3, 0.3), 0.8, 0.5, 0);
    spikes(g, 1.4, 1.55, 4, 0.3);
  }

  // --- riftwall: Steintor ↔ Korallentor (Membran bleibt eigenes Mesh) ---
  const rift = new SkinBuilder();
  const RW = 7.6;
  const RH = o.riftHeight;
  for (const dim of [0, 1] as const) {
    const p = at(rift, 0, 0, 0, 0, 1, dim, OL);
    const cols = dim ? [B.stone, B.stoneLight, B.stoneDark] : [A.stone, A.stoneLight, A.stoneDark];
    for (const sx of [-1, 1]) {
      for (let j = 0; j < 5; j++) p.add(box(1.0 - (j % 2) * 0.12, RH / 5, 1.0), cols[j % 3], tf((sx * RW) / 2, (j + 0.5) * (RH / 5), 0, 0, j * 0.15 * sx, 0));
    }
    p.add(box(RW + 1.6, 0.8, 1.2), cols[2], tf(0, RH + 0.4, 0));
    p.add(box(RW + 1.2, 0.15, 1.25), dim ? B.teal : A.magenta, tf(0, RH + 0.4, 0), 0.6);
    for (let i = 0; i < 7; i++) p.add(box(0.35, 0.35, 0.1), dim ? B.teal : A.orange, tf(-3 + i, RH + 0.4, 0.62, 0, 0, Math.PI / 4), 0.8, 0, 0);
    if (dim === 1) {
      for (let i = 0; i < 10; i++) p.add(sph(0.22 + (i % 3) * 0.08, 6, 4), CORALS[i % 4], tf(-RW / 2 - 0.3 + (i % 2) * RW + 0.3, 0.6 + Math.floor(i / 2) * 0.8, 0.55), 0.5, 0, 0);
      for (let i = 0; i < 4; i++) p.add(box(0.25, 1.2 + (i % 2) * 0.6, 0.05), B.weed, tf(-2.4 + i * 1.6, RH - 0.6 - (i % 2) * 0.3, 0.55), 0.15, 0.8, 0);
    }
    spikes(p, RW, RH + 0.8, 9, 0.4);
  }

  // --- tentacle: Sandschlange ↔ Krakenarm mit Saugnäpfen ---
  const tent = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const v = at(tent, 0, 0, 0, 0, 1, dim, OL);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = -1.5 + t * 2.7;
      const y = Math.max(0, t - 0.7) * 2.2;
      const s = 0.5 * (1 - t) + 0.24;
      if (dim === 0) {
        v.add(sph(s * 0.55, 8, 6), i % 2 ? A.sandDark : A.sand, tf(x, y + s * 0.5, Math.sin(i * 1.3) * 0.12, 0, 0, 0, 1.3, 1, 1));
        v.add(box(s * 0.7, 0.05, s * 0.5), A.magenta, tf(x, y + s * 1.03, Math.sin(i * 1.3) * 0.12), 0.3, 0, 0);
      } else {
        v.add(sph(s * 0.55, 8, 6), 0xc0407a, tf(x, y + s * 0.5, 0, 0, 0, 0, 1.3, 1, 1));
        v.add(cyl(s * 0.18, s * 0.18, 0.05, 6), 0xffc8dc, tf(x, y + s * 0.5, s * 0.5, Math.PI / 2, 0, 0), 0.4, 0, 0);
      }
      if (i < n - 1) v.add(cone(s * 0.18, s * 0.36, 4), D, tf(x, y + s * 1.05, 0, 0, Math.PI / 4, 0), 1, 0, 0);
    }
    v.add(sph(0.26, 8, 6), dim === 0 ? A.sandDark : 0xd0508a, tf(1.35, 0.7, 0, 0, 0, 0, 1.3, 0.9, 1));
    v.add(sph(0.07, 5, 4), D, tf(1.45, 0.8, 0.2), 1, 0, 0);
    if (dim === 0) v.add(box(0.03, 0.03, 0.3), D, tf(1.6, 0.66, 0.1, 0, 0.5, 0), 1, 0, 0);
  }

  const lowV = [low0.build(), low1.build(), low2.build(), low3.build()];
  const wallV = [wall0.build(), wall1.build(), wall2.build()];
  const ss = seesawParts();
  return {
    low: lowV[0],
    wall: wallV[0],
    lowVariants: lowV,
    wallVariants: wallV,
    mover: mover.build(),
    riftFrame: rift.build(),
    ...buildExtras('desert'), tentacle: tent.build(),
    seesaw: ss.plank,
    seesawBase: ss.base,
  };
}

/**
 * Wippe: Steinplatte (Mitte = Drehpunkt, liegt waagerecht entlang x) und Sockel (Boden bis Drehpunkt).
 * A: Sandstein mit Magenta-Runen, B: bewachsen mit Korallen und Seepocken. Enden mit Gefahren-Zacken.
 */
function seesawParts(): { plank: THREE.BufferGeometry; base: THREE.BufferGeometry } {
  const len = 5.8;
  const r = rng(404);
  const plank = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(plank, 0, 0, 0, 0, 1, dim, OL);
    p.add(box(len, 0.38, 1.3), dim ? B.stone : A.stone, tf(0, 0, 0));
    p.add(box(len + 0.04, 0.1, 1.34), dim ? B.stoneDark : A.stoneDark, tf(0, -0.12, 0));
    for (let i = 0; i < 4; i++) p.add(box(0.36, 0.36, 0.05), dim ? B.teal : A.magenta, tf(-1.8 + i * 1.2, 0.02, 0.66, 0, 0, Math.PI / 4), 0.7, 0, 0);
    if (dim === 1) barnacles(p, len - 0.6, 0.22, 0.2, 12, r);
    else for (let i = 0; i < 2; i++) p.add(cyl(0.16, 0.2, 0.5, 6), A.cactus, tf(i ? 1.6 : -1.9, 0.42, -0.3));
  }
  // Gefahren-Zacken an beiden Enden (sichtbar in beiden Dimensionen)
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) plank.add(cone(0.12, 0.28, 4), { color: D, glow: 1, dim: 2 }, tf(sx * (len / 2 - 0.25 - i * 0.45), 0.32, 0.45, 0, Math.PI / 4, 0));
    plank.add(box(1.4, 0.06, 0.08), { color: D, glow: 1, dim: 2 }, tf(sx * (len / 2 - 0.75), 0.2, 0.68));
  }
  const base = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(base, 0, 0, 0, 0, 1, dim, OL);
    p.add(box(1.7, 0.5, 1.4), dim ? B.stoneDark : A.stoneDark, tf(0, 0.25, 0));
    p.add(box(1.2, 1.1, 1.0), dim ? B.stone : A.stoneLight, tf(0, 1.0, 0));
    p.add(cyl(0.22, 0.22, 1.6, 8), dim ? B.stoneDark : A.stoneDark, tf(0, 1.55, 0, Math.PI / 2, 0, 0));
    eyes(p, 0.95, 0.62, 0.7);
    if (dim === 1) barnacles(p, 1.2, 0.7, 0.6, 6, r);
  }
  base.add(box(1.75, 0.08, 0.1), { color: D, glow: 1, dim: 2 }, tf(0, 0.52, 0.72));
  return { plank: plank.build(), base: base.build() };
}

// ================= Waggons: Wüsten-Karawanenschlitten ↔ versunkenes Boot =================

export function buildDesertWagons(o: { height: number; carLength: number; rampLength: number }): WagonSkins {
  DETAIL = 1;
  const H = o.height;
  const L = o.carLength;
  const lime = PALETTE.boost;
  const car = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(car, 0, 0, 0, 0, 1, dim, OL);
    const dark = dim === 1;
    // Kufen
    for (const sx of [-0.75, 0.75]) {
      p.add(box(0.16, 0.16, L - 0.2), dark ? B.wood : A.wood, tf(sx, 0.12, 0));
      p.add(cyl(0.3, 0.3, 0.16, 10, ), dark ? B.wood : A.wood, tf(sx, 0.3, L / 2 - 0.3, 0, 0, Math.PI / 2));
    }
    // Rumpf
    p.add(box(1.8, H * 0.45, L - 0.5), dark ? 0x2e4a66 : A.wood, tf(0, 0.25 + H * 0.225, 0));
    p.add(box(1.84, 0.14, L - 0.45), dark ? B.coral2 : A.orange, tf(0, 0.3 + H * 0.45, 0), dark ? 0.2 : 0);
    // Aufbau: gestreifte Plane (A) ↔ Kajüte mit Bullaugen (B)
    const th = H - 0.3 - H * 0.45 - 0.12;
    if (!dark) {
      for (let i = 0; i < 6; i++) p.add(box(1.78, th, (L - 0.7) / 6), i % 2 ? A.canvas : A.magenta, tf(0, 0.37 + H * 0.45 + th / 2, -L / 2 + 0.35 + (i + 0.5) * ((L - 0.7) / 6)));
    } else {
      p.add(box(1.78, th, L - 0.7), 0x24405e, tf(0, 0.37 + H * 0.45 + th / 2, 0));
      for (const sx of [-1, 1]) for (let z = -3; z <= 3; z += 2) {
        p.add(cyl(0.22, 0.22, 0.06, 10), B.teal, tf(sx * 0.9, 0.37 + H * 0.45 + th / 2, z * (L / 9), 0, 0, Math.PI / 2), 0.8, 0, 0);
      }
      for (let i = 0; i < 8; i++) p.add(sph(0.12, 5, 3), CORALS[i % 4], tf(i % 2 ? 0.92 : -0.92, 0.4 + (i % 3) * 0.3, -L / 2 + 1 + i * (L - 2) / 7), 0.4, 0, 0);
      for (let i = 0; i < 4; i++) p.add(box(0.2, 0.9, 0.04), B.weed, tf(i % 2 ? 0.93 : -0.93, H * 0.55, -L / 2 + 2 + i * (L - 4) / 3), 0.1, 0.8, 0);
    }
    // Dach: begehbar, Leuchtkanten
    p.add(box(1.92, 0.12, L - 0.4), dark ? 0x3a5a7a : 0xf6d8a8, tf(0, H - 0.06, 0));
    for (const sx of [-0.9, 0.9]) p.add(box(0.06, 0.05, L - 0.5), dark ? B.teal : A.orange, tf(sx, H + 0.02, 0), 0.9, 0, 0);
    for (const sz of [-1, 1]) p.add(box(1.6, 0.12, 0.06), D, tf(0, 0.85, sz * (L / 2 - 0.23)), 1, 0, 0);
    // Laternen
    for (const sz of [-1, 1]) p.add(sph(0.16, 6, 4), dark ? B.jelly : A.sun, tf(0.95, H * 0.55, sz * (L / 2 - 0.6)), 1, 0, 0);
  }
  const ramp = new SkinBuilder();
  const RL = o.rampLength;
  const slope = Math.atan2(H, RL);
  const len = Math.hypot(H, RL);
  ramp.add(wedgeGeo(1.8, H, RL), { color: A.sandDark, dim: 0, outline: OL });
  ramp.add(wedgeGeo(1.8, H, RL), { color: B.sandDark, dim: 1, outline: OL });
  for (let i = 0; i < 6; i++) {
    const f = (i + 0.5) / 6;
    ramp.add(box(1.84, 0.05, 0.3), { color: i % 2 ? A.stone : A.magenta, dim: 0 }, tf(0, H * (1 - f) + 0.01, -RL / 2 + f * RL, slope, 0, 0));
    if (i % 2) ramp.add(sph(0.14, 5, 3), { color: CORALS[i % 4], dim: 1, glow: 0.5 }, tf((i % 4) * 0.3 - 0.4, H * (1 - f) + 0.05, -RL / 2 + f * RL, slope, 0, 0));
  }
  for (const sx of [-0.92, 0.92]) ramp.add(box(0.09, 0.09, len), { color: lime, glow: 1, dim: 2 }, tf(sx, H / 2 + 0.015, 0, slope, 0, 0));
  for (const f of [0.2, 0.5, 0.8]) {
    const z = RL / 2 - f * RL;
    const y = H * f + 0.05;
    for (const sx of [-1, 1]) ramp.add(box(0.6, 0.06, 0.14), { color: lime, glow: 1, dim: 2 }, tf(sx * 0.25, y, z + 0.15, slope, sx * 0.6, 0));
  }
  return { car: car.build(), ramp: ramp.build() };
}

// ================= Horizont: Tafelberge, Riesensonne ↔ Licht von oben, Riesenquallen =================

export function buildDesertBackdrop(): THREE.BufferGeometry {
  DETAIL = 1;
  const b = new SkinBuilder();
  const r = rng(977);
  // Tafelberge in Schichten (beide Welten, B blau)
  const mesas: [number, number, number, number][] = [[-125, 26, 30, 0], [-82, 18, 22, 4], [-45, 34, 16, 2], [-12, 14, 12, 6], [56, 22, 26, 3], [95, 30, 20, 0], [130, 18, 28, 5]];
  for (const [x, w, h, z] of mesas) {
    for (const dim of [0, 1] as const) {
      const p = at(b, x, -8, z, 0, 1, dim);
      const cols = dim ? [0x1e3c62, 0x284c74, 0x183456] : [0xd8743e, 0xe8905a, 0xb8563a];
      let y = 0;
      for (let i = 0; i < 4; i++) {
        const lh = h / 4;
        const lw = w * (1 - i * 0.08);
        p.add(box(lw, lh, 8), cols[i % 3], tf(((i % 2) - 0.5) * 2, y + lh / 2, 0));
        y += lh;
      }
      p.add(box(w * 0.7, 1.2, 8.4), dim ? B.teal : A.magenta, tf(0, h * 0.5, 0), dim ? 0.3 : 0.25);
      if (dim === 1) for (let i = 0; i < 3; i++) p.add(box(1, 6 + i * 3, 0.6), B.weed, tf(-w / 3 + i * (w / 3), h + 3 + i, 4), 0.2, 0.6);
    }
  }
  // Kopfüber hängende Dünen oben am Himmel
  for (const [x, y] of [[-70, 62], [40, 70], [110, 58]] as const) {
    b.add(hemi(18, 12, 4), { color: A.sand, dim: 0 }, tf(x, y, -6, Math.PI, 0, 0, 1.6, 0.45, 0.5));
    b.add(hemi(18, 12, 4), { color: B.sand, dim: 1 }, tf(x, y, -6, Math.PI, 0, 0, 1.6, 0.45, 0.5));
    b.add(box(1.4, y - 10, 0.5), { color: A.sandLight, dim: 0, glow: 0.35 }, tf(x + 6, (y + 10) / 2 - 5, -5));
  }
  // Riesensonne (A) ↔ Licht von der Wasseroberfläche (B), dort wo die Strahlen herkommen
  const mx = 24;
  const my = 46;
  const sa = at(b, mx, my - 2, -10, 0, 1, 0);
  sa.add(cyl(13, 13, 0.5, 28), A.sun, tf(0, 0, 0, Math.PI / 2, 0, 0), 1);
  for (let i = 0; i < 4; i++) sa.add(box(27, 0.9 + i * 0.3, 0.3), A.orange, tf(0, -4 - i * 2.4, 0.4), 0.8);
  sa.add(arc(16, 0.5, 3, 32, Math.PI * 2), A.magenta, tf(0, 0, -0.2), 0.8);
  const sb = at(b, mx, my - 2, -10, 0, 1, 1);
  sb.add(cyl(11, 11, 0.5, 24), 0xbff8ff, tf(0, 0, 0, Math.PI / 2, 0, 0), 0.9);
  sb.add(arc(14, 0.6, 3, 28, Math.PI * 2), B.teal, tf(0, 0, -0.2), 0.7);
  // Riesenquallen-Silhouetten (B) ↔ schwebende Felsen (A)
  for (const [x, y, s] of [[-60, 30, 4], [70, 36, 5], [-20, 44, 3]] as const) {
    const g = at(b, x, y, 2, 0, s, 1);
    g.add(hemi(1.4, 10, 4), 0x6ab0e8, tf(0, 0, 0, 0, 0, 0, 1, 0.7, 1), 0.5, 0.4);
    for (let i = 0; i < 5; i++) g.add(box(0.12, 3 + (i % 2), 0.1), 0x6ab0e8, tf(-0.8 + i * 0.4, -1.8, 0), 0.4, 0.8);
    const a = at(b, x, y, 2, r() * 3, s, 0);
    a.add(cyl(1.4, 1.2, 0.6, 7), 0xe8905a, tf(0, 0, 0));
    a.add(cone(1.2, 2.4, 7), 0xb8563a, tf(0, -1.5, 0, Math.PI, 0, 0));
  }
  return b.build();
}
