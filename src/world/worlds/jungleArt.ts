// Dschungel-Tempel (A) und Goldschatz-Falle (B): derselbe Ort von außen und von innen.
// A = Sandstein-Ruinen mit Moos, Urwaldriesen, Lianen, Farne, Wasserfälle im warmen Dunst.
// B = Schatzkammer: dunkelrote Mauern, goldene Säulen, Fackeln, Münzberge, Edelsteine, flüssiges Gold.
// Lianen und Farne wiegen sich, Klingen pendeln und Räder ticken im Beat (Skin-Shader ab Stil 2).
import * as THREE from 'three';
import { PALETTE } from '../../config/palette';
import { TUNING } from '../../config/tuning';
import { SkinBuilder, rng, tf, type SkinDim } from '../../render/skin';
import { buildExtras } from './extras';
import type { ObstacleSkins, WagonSkins } from './WorldConfig';
import { wedgeGeo } from './pumpkinArt';

const D = PALETTE.danger;
const OL = 0.035;

const A = {
  ground: 0x6cc450,
  groundLight: 0x9ade58,
  groundDark: 0x48a852,
  stone: 0xe0c48c,
  stoneLight: 0xf6e2ac,
  stoneDark: 0xb0905c,
  moss: 0x7cc840,
  bark: 0xa8703e,
  barkDark: 0x80522f,
  leaf: 0x3cc45e,
  leafLight: 0xa4e84a,
  leafDark: 0x209a62,
  vine: 0x58b840,
  flower: 0xff5f8f,
  flower2: 0xffb52e,
  water: 0x8fe8f0,
  foam: 0xf0ffff,
  jade: 0x35e0a0,
  wood: 0x8a5a34,
  rope: 0xd8b878,
};
const B = {
  floor: 0x4a1a48,
  floorLight: 0x74265a,
  wall: 0x6a2058,
  wallLight: 0xa02c5c,
  wallDark: 0x3c1240,
  gold: 0xffc02e,
  goldLight: 0xffe27a,
  goldDark: 0xc07a1a,
  ruby: 0xff3058,
  emerald: 0x2ee6a0,
  sapphire: 0x4aa8ff,
  fire: 0xff9a2e,
  flame: 0xffe07a,
  lava: 0xffb030,
  wood: 0x5a3020,
  bone: 0xf0dcb4,
};
const GEMS = [B.ruby, B.emerald, B.sapphire];

let DETAIL = 1;
/** Kulisse: Gold leuchtet nur schwach, damit Hindernisse und Hinweise davor herausstechen. */
let CALM = 1;
const seg = (n: number): number => Math.max(3, Math.round(n * DETAIL));
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d, 1, 1, d > 6 ? Math.ceil(d / 6) : 1);
const sph = (r: number, ws = 7, hs = 5): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs));
const hemi = (r: number, ws = 10, hs = 4): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs), 0, Math.PI * 2, 0, Math.PI / 2);
const cyl = (rt: number, rb: number, h: number, s = 8): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, seg(s));
const cone = (r: number, h: number, s = 6): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, s <= 4 ? s : seg(s));
const arc = (r: number, t: number, rs: number, ts: number, a = Math.PI): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, seg(rs), seg(ts), a);
const gem = (r: number): THREE.BufferGeometry => new THREE.OctahedronGeometry(r);

/** Gruppen-Transformation: alle lokalen Teile hängen an G. */
class P {
  constructor(
    readonly b: SkinBuilder,
    readonly G: THREE.Matrix4,
    readonly dim: SkinDim,
    readonly outline = 0,
  ) {}
  add(geo: THREE.BufferGeometry, color: number, local: THREE.Matrix4, glow = 0, sway = 0, outline = this.outline): void {
    this.b.add(geo, { color, glow: glow < 0.5 ? glow * CALM : glow, dim: this.dim, outline, sway }, this.G.clone().multiply(local));
  }
}

const at = (b: SkinBuilder, x: number, y: number, z: number, ry: number, s: number, dim: SkinDim, outline = 0): P =>
  new P(b, tf(x, y, z, 0, ry, 0, s, s, s), dim, outline);

/** Steinblock mit Moospolster (A) ↔ derselbe Block in Dunkelrot mit Goldband (B). */
function block(p: P, w: number, h: number, d: number, x: number, y: number, z: number, i = 0): void {
  if (p.dim === 0) {
    p.add(box(w, h, d), [A.stone, A.stoneLight, A.stoneDark][i % 3], tf(x, y + h / 2, z));
    if (i % 2 === 0) p.add(box(w * 1.02, h * 0.16, d * 1.02), A.moss, tf(x, y + h * 0.94, z));
  } else {
    p.add(box(w, h, d), [B.wall, B.wallLight, B.wallDark][i % 3], tf(x, y + h / 2, z));
    if (i % 2 === 0) p.add(box(w * 1.02, h * 0.14, d * 1.02), B.gold, tf(x, y + h * 0.94, z), 0.18);
  }
}

/** Fackelflamme. */
function flame(p: P, x: number, y: number, z: number, s = 1): void {
  p.add(cone(0.24 * s, 0.8 * s, 6), B.fire, tf(x, y + 0.35 * s, z), 1.1, 0.06);
  p.add(cone(0.13 * s, 0.5 * s, 5), B.flame, tf(x, y + 0.28 * s, z + 0.08 * s), 1.6, 0.06);
}

/** Büschel Palm-/Farnwedel: geknickte Blätter rundum. */
function fronds(p: P, x: number, y: number, z: number, n: number, len: number, c: number, c2: number, sway: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.3;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    p.add(cone(0.24 * len * 0.6, len * 0.66, 4), i % 2 ? c : c2, tf(x + cx * len * 0.27, y + len * 0.12, z + cz * len * 0.27, 0, -a, -1.15, 0.3, 1, 1.25), 0, sway);
    p.add(cone(0.24 * len * 0.5, len * 0.54, 4), i % 2 ? c : c2, tf(x + cx * len * 0.68, y + len * 0.06, z + cz * len * 0.68, 0, -a, -1.95, 0.3, 1, 1.25), 0, sway);
  }
}

// ================= Kulissen-Bausteine (A und B an derselben Stelle) =================

/** Farnbüschel mit Blüte (A) ↔ Münzhaufen mit Edelstein (B). */
function fern(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const s = 0.8 + r() * 0.6;
  const a = at(b, x, 0, z, r() * 6, s, 0);
  fronds(a, 0, 0.35, 0, 6, 1.7, A.leaf, A.leafLight, 0.35);
  if (r() < 0.55) a.add(sph(0.2, 6, 4), r() < 0.5 ? A.flower : A.flower2, tf(0, 0.85, 0), 0.35, 0.3);
  coins(at(b, x, 0, z, r() * 6, s, 1), 0.9, r);
}

/** Münzberg: flache Kuppel, lose Münzen, Edelsteine. */
function coins(g: P, s: number, r: () => number): void {
  g.add(hemi(1.15 * s, 9, 3), B.gold, tf(0, 0, 0, 0, 0, 0, 1.2, 0.62, 1), 0.22);
  g.add(hemi(0.7 * s, 7, 3), B.goldLight, tf(0.5 * s, 0, 0.55 * s, 0, 0, 0, 1.2, 0.55, 1), 0.25);
  for (let i = 0; i < 5; i++) {
    const a = r() * 6.28;
    const d = (0.7 + r() * 0.9) * s;
    g.add(cyl(0.17, 0.17, 0.05, 8), i % 2 ? B.goldLight : B.gold, tf(Math.cos(a) * d, 0.12 + Math.max(0, 0.65 * s - d * 0.45), Math.sin(a) * d, r() * 1.4, 0, r() * 1.4), 0.4);
  }
  g.add(gem(0.22 * s), GEMS[Math.floor(r() * 3)], tf(0.1, 0.78 * s, 0.25 * s, 0.4, r(), 0.3), 0.7);
}

/** Urwaldriese mit Lianen (A) ↔ goldgefasste Säule mit Fackel (B). */
function tree(b: SkinBuilder, x: number, z: number, side: number, r: () => number, s: number): void {
  const a = at(b, x, 0, z, r() * 6, s, 0);
  const h = 6.5 + r() * 2.5;
  a.add(cyl(0.42, 0.75, h, 7), A.bark, tf(0, h / 2, 0));
  for (let i = 0; i < 3; i++) {
    const g = (i / 3) * Math.PI * 2;
    a.add(cone(0.5, 2.2, 4), A.barkDark, tf(Math.cos(g) * 0.7, 0.8, Math.sin(g) * 0.7, Math.sin(g) * -0.5, 0, Math.cos(g) * 0.5));
  }
  // Kronen in Etagen: flache Kissen, unten dunkel, oben sonnig
  a.add(sph(2.5, 8, 5), A.leafDark, tf(0.3, h - 0.3, 0, 0, 0, 0, 1.25, 0.62, 1.2));
  a.add(sph(2.0, 8, 5), A.leaf, tf(-0.7, h + 1.0, 0.6, 0, 0, 0, 1.3, 0.7, 1.2));
  a.add(sph(1.4, 7, 5), A.leafLight, tf(0.5, h + 2.2, 0.2, 0, 0, 0, 1.4, 0.7, 1.2));
  for (let i = 0; i < 3; i++) {
    const g = i * 2.1 + r();
    const l = 1.8 + r() * 2;
    a.add(box(0.1, l, 0.1), A.vine, tf(Math.cos(g) * 1.8, h - 0.7 - l / 2, Math.sin(g) * 1.8), 0, 0.12);
    a.add(sph(0.2, 5, 3), i === 1 ? A.flower : A.leafLight, tf(Math.cos(g) * 1.8, h - 0.8 - l, Math.sin(g) * 1.8), i === 1 ? 0.3 : 0, 0.12);
  }
  pillar(b, x, z, side, s, 1, h);
}

/** Säule: B rot mit Goldringen und Fackel, A (Ruine) gebrochen mit Moos und Ranke. */
function pillar(b: SkinBuilder, x: number, z: number, side: number, s: number, dim: 0 | 1, h: number): void {
  const p = at(b, x, 0, z, 0, s, dim);
  const c = dim ? B.wallLight : A.stone;
  p.add(box(1.9, 0.6, 1.9), dim ? B.goldDark : A.stoneDark, tf(0, 0.3, 0));
  p.add(cyl(0.62, 0.72, h, 8), c, tf(0, h / 2 + 0.5, 0));
  for (const f of [0.12, 0.5, 0.92]) p.add(cyl(0.8, 0.8, 0.3, 8), dim ? B.gold : A.stoneLight, tf(0, h * f + 0.5, 0), dim ? 0.25 : 0);
  if (dim) {
    p.add(box(2.1, 0.7, 2.1), B.gold, tf(0, h + 0.8, 0), 0.2);
    p.add(gem(0.3), GEMS[Math.floor(h * 7) % 3], tf(0, h + 0.8, 1.15), 0.8);
    p.add(box(0.12, 0.12, 0.7), B.goldDark, tf(-side * 0.55, 3.2, 0.8, 0.5, 0, 0));
    p.add(cone(0.24, 0.5, 6), B.goldDark, tf(-side * 0.55, 3.4, 1.1, Math.PI, 0, 0));
    flame(p, -side * 0.55, 3.6, 1.1, 1.3);
  } else {
    p.add(cone(0.7, 0.9, 5), A.stoneDark, tf(0.1, h + 0.7, 0, 0, 0, 0.3));
    p.add(sph(0.75, 7, 4), A.moss, tf(-0.1, h + 0.7, 0.1, 0, 0, 0, 1, 0.45, 1));
    for (let i = 0; i < 4; i++) p.add(box(0.5, 0.42, 0.12), i % 2 ? A.leaf : A.leafLight, tf(0.62 * Math.cos(i * 1.1 + 0.6), 1 + i * h * 0.2, 0.68 * Math.sin(i * 1.1 + 0.6), 0, 0, 0.7));
  }
}

/** Umgestürzte Quader mit Moos (A) ↔ Schatztruhe und Vasen (B). */
function ruin(b: SkinBuilder, x: number, z: number, side: number, r: () => number): void {
  const ry = (r() - 0.5) * 0.8;
  const a = at(b, x, 0, z, ry, 1, 0);
  block(a, 1.6, 0.9, 1.4, 0, 0, 0, 0);
  a.add(box(1.0, 0.8, 1.0), A.stoneLight, tf(0.3, 1.35, 0.1, 0, 0.5, 0.12));
  a.add(box(0.9, 0.7, 0.9), A.stoneDark, tf(-1.2, 0.3, 0.7, 0.3, 0.4, 0.2));
  fronds(a, -0.6, 0.95, -0.3, 4, 1.0, A.leaf, A.leafLight, 0.3);
  const g = at(b, x, 0, z, -side * 0.7 + ry, 1.1, 1);
  if (r() < 0.55) {
    g.add(box(1.7, 0.8, 1.1), B.wood, tf(0, 0.4, 0));
    for (const sx of [-0.7, 0, 0.7]) g.add(box(0.14, 0.86, 1.16), B.gold, tf(sx, 0.42, 0), 0.2);
    g.add(new THREE.CylinderGeometry(0.55, 0.55, 1.7, seg(8), 1, false, 0, Math.PI), B.wood, tf(0, 1.15, -0.65, -0.9, 0, Math.PI / 2));
    g.add(hemi(0.75, 8, 3), B.goldLight, tf(0, 0.78, 0, 0, 0, 0, 1.05, 0.55, 0.65), 0.45);
    for (let i = 0; i < 3; i++) g.add(gem(0.17), GEMS[i], tf(-0.4 + i * 0.4, 1.15, 0.15, 0.3, i, 0.2), 0.9);
  } else {
    for (let i = 0; i < 2; i++) {
      g.add(sph(0.55, 8, 6), i ? B.gold : B.wallLight, tf(-0.55 + i * 1.2, 0.65, i * 0.3, 0, 0, 0, 1, 1.15, 1), i ? 0.15 : 0);
      g.add(cyl(0.3, 0.2, 0.4, 7), B.goldDark, tf(-0.55 + i * 1.2, 1.4, i * 0.3));
      g.add(cyl(0.58, 0.58, 0.12, 8), i ? B.ruby : B.gold, tf(-0.55 + i * 1.2, 0.7, i * 0.3), 0.35);
    }
    for (let i = 0; i < 4; i++) g.add(cyl(0.17, 0.17, 0.05, 7), B.goldLight, tf(-0.9 + i * 0.6, 0.05, 0.9), 0.4);
  }
}

/** Wächterkopf: bemooster Steinkopf mit Jade-Augen (A) ↔ poliertes Gold mit Rubin-Augen (B). */
function idolHead(b: SkinBuilder, x: number, z: number, side: number, s: number): void {
  for (const dim of [0, 1] as const) {
    const p = at(b, x, 0, z, -side * 0.55, s, dim);
    const m = dim ? B.gold : A.stone;
    const l = dim ? B.goldLight : A.stoneLight;
    const k = dim ? B.goldDark : A.stoneDark;
    const g = dim ? 0.12 : 0;
    p.add(box(3.0, 0.8, 2.6), k, tf(0, 0.4, 0));
    p.add(box(2.4, 3.2, 2.1), m, tf(0, 2.4, 0), g);
    // Stirnband und Federkrone
    p.add(box(2.7, 0.55, 2.3), k, tf(0, 3.9, 0));
    for (let i = 0; i < 5; i++) p.add(cone(0.38, 1.7, 4), i % 2 ? (dim ? B.ruby : A.leaf) : l, tf(-1.1 + i * 0.55, 4.9 - Math.abs(i - 2) * 0.2, 0, 0, 0, -(i - 2) * 0.16, 1, 1, 0.5), dim ? 0.25 : 0);
    p.add(box(0.55, 1.2, 0.5), l, tf(0, 2.4, 1.2), g);
    p.add(box(2.0, 0.3, 0.4), k, tf(0, 3.15, 1.1));
    for (const sx of [-0.62, 0.62]) p.add(box(0.55, 0.3, 0.1), dim ? B.ruby : A.jade, tf(sx, 2.8, 1.08), 1);
    p.add(box(1.4, 0.5, 0.2), k, tf(0, 1.4, 1.06));
    for (let i = 0; i < 4; i++) p.add(box(0.24, 0.24, 0.1), dim ? 0xffffff : l, tf(-0.48 + i * 0.32, 1.5, 1.18));
    for (const sx of [-1, 1]) p.add(cyl(0.42, 0.42, 0.25, 8), l, tf(sx * 1.35, 2.3, 0.1, 0, 0, Math.PI / 2), g);
    if (!dim) {
      p.add(sph(1.1, 7, 4), A.moss, tf(-0.6, 4.15, -0.2, 0, 0, 0, 1, 0.4, 1));
      for (let i = 0; i < 2; i++) p.add(box(0.14, 2.4, 0.1), A.vine, tf(i ? 1.0 : -1.15, 2.9, 1.1), 0, 0.12);
    }
  }
}

/** Bananenstaude (A) ↔ Speerständer mit Schild (B). */
function palm(b: SkinBuilder, x: number, z: number, side: number, r: () => number): void {
  const h = 2.6 + r() * 1.6;
  const a = at(b, x, 0, z, r() * 6, 1, 0);
  for (let i = 0; i < 3; i++) a.add(cyl(0.16, 0.2, h / 3 + 0.05, 6), i % 2 ? A.bark : A.barkDark, tf(i * 0.12, (i + 0.5) * (h / 3), 0, 0, 0, -0.08));
  fronds(a, 0.3, h, 0, 7, 2.3, A.leafLight, A.leaf, 0.12);
  const g = at(b, x, 0, z, -side * 0.6, 1, 1);
  g.add(box(1.6, 0.3, 0.8), B.goldDark, tf(0, 0.15, 0));
  for (let i = 0; i < 3; i++) {
    g.add(cyl(0.06, 0.06, 3.4, 5), B.wood, tf(-0.5 + i * 0.5, 1.8, -0.1, 0, 0, (i - 1) * -0.12));
    g.add(cone(0.18, 0.6, 4), B.goldLight, tf(-0.5 + i * 0.5 + (i - 1) * 0.22, 3.75, -0.1, 0, 0, (i - 1) * -0.12), 0.3);
  }
  g.add(cyl(0.85, 0.85, 0.16, 12), B.wallLight, tf(0, 1.4, 0.3, Math.PI / 2, 0, 0));
  g.add(arc(0.82, 0.1, 4, 14, Math.PI * 2), B.gold, tf(0, 1.4, 0.38), 0.3);
  g.add(gem(0.32), B.emerald, tf(0, 1.4, 0.45), 0.8);
}

// ================= Wahrzeichen =================

/** Wasserfall über Tempelstufen (A) ↔ flüssiges Gold aus einem Drachenmaul (B). */
function cascade(b: SkinBuilder, z: number, side: number): void {
  for (const dim of [0, 1] as const) {
    const p = at(b, side * 13.5, 0, z, -side * 0.35, 1, dim, OL);
    const w = [9, 7.4, 5.8];
    for (let i = 0; i < 3; i++) block(p, w[i], 4.2, 5 - i * 0.9, 0, i * 4.2, -i * 0.5, i * 2);
    // Drei Stufen: jeder Fall sitzt vor seiner Stufe
    for (let i = 0; i < 3; i++) {
      const fz = 2.6 - i * 0.95;
      const y = i * 4.2;
      p.add(box(2.6 - i * 0.4, 4.1, 0.3), dim ? B.lava : A.water, tf(0, y + 2.05, fz), dim ? 1.1 : 0.55, 0, 0);
      p.add(box(0.7, 4.0, 0.34), dim ? B.flame : A.foam, tf(-0.3 + i * 0.3, y + 2.05, fz + 0.04), dim ? 1.4 : 0.7, 0, 0);
      p.add(sph(0.9, 7, 4), dim ? B.flame : A.foam, tf(0, y + 0.25, fz + 0.3, 0, 0, 0, 1.6 - i * 0.2, 0.45, 0.8), dim ? 1.2 : 0.6, 0, 0);
    }
    // Becken am Fuß
    p.add(cyl(3.4, 3.7, 0.7, 12), dim ? B.goldDark : A.stoneDark, tf(0, 0.35, 4.4));
    p.add(cyl(3.0, 3.0, 0.1, 12), dim ? B.lava : A.water, tf(0, 0.72, 4.4), dim ? 0.9 : 0.4, 0, 0);
    // Quelle: Maul über der obersten Stufe
    p.add(box(3.0, 2.2, 2.6), dim ? B.gold : A.stoneLight, tf(0, 13.6, -0.6), dim ? 0.15 : 0);
    p.add(box(1.7, 0.7, 1.2), dim ? B.goldDark : A.stoneDark, tf(0, 13.1, 0.5));
    for (const sx of [-0.8, 0.8]) p.add(sph(0.36, 7, 5), dim ? B.ruby : A.jade, tf(sx, 14.2, 0.75), 1, 0, 0);
    for (const sx of [-1, 1]) p.add(cone(0.6, 2.4, 5), dim ? B.goldLight : A.leaf, tf(sx * 1.6, 15.2, -0.8, 0, 0, -sx * 0.5));
    if (!dim) {
      for (let i = 0; i < 6; i++) fronds(p, (i % 2 ? 1 : -1) * (w[i >> 1] / 2 - 0.9), (i >> 1) * 4.2 + 4.3, 1.4 - (i >> 1) * 0.6, 5, 2.2, A.leaf, A.leafLight, 0.05);
    } else {
      for (const sx of [-1, 1]) {
        p.add(cyl(0.5, 0.35, 0.7, 7), B.goldDark, tf(sx * 3.6, 4.6, 1.6));
        flame(p, sx * 3.6, 5, 1.6, 2.2);
      }
    }
  }
}

/** Tempeltor über der Strecke: Kragbogen mit Wächterfratze (A) ↔ Goldtor, darunter pendeln Klingen hoch über der Straße (B). */
function templeGate(b: SkinBuilder, z: number): void {
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, 0, z, 0, 1, dim, OL);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) block(p, 3.4 - i * 0.12, 1.9, 3.2 - (i % 2) * 0.3, sx * 7.4, i * 1.9, 0, i);
      // Kragsteine rücken nach oben zur Mitte
      for (let i = 0; i < 3; i++) block(p, 3.2, 1.1, 2.8, sx * (6.4 - i * 1.5), 9.5 + i * 1.1, 0, i + 1);
      if (dim) {
        p.add(cyl(0.6, 0.4, 0.6, 7), B.goldDark, tf(sx * 5.4, 4.2, 1.8));
        flame(p, sx * 5.4, 4.5, 1.8, 2);
      } else {
        for (let i = 0; i < 3; i++) {
          const l = 2.6 + i * 1.1;
          p.add(box(0.14, l, 0.14), A.vine, tf(sx * (2.4 + i * 1.3), 12.4 - Math.max(0, i - 0.5) * 1.3 - l / 2, 1.5), 0, 0.05, 0);
          p.add(sph(0.28, 6, 4), i === 1 ? A.flower : A.leafLight, tf(sx * (2.4 + i * 1.3), 12.4 - Math.max(0, i - 0.5) * 1.3 - l, 1.5), i === 1 ? 0.35 : 0, 0.05, 0);
        }
      }
    }
    p.add(box(15, 1.4, 3), dim ? B.gold : A.stoneDark, tf(0, 13.5, 0), dim ? 0.12 : 0);
    // Fratze in der Mitte
    p.add(box(3.4, 3, 1), dim ? B.goldLight : A.stoneLight, tf(0, 14.2, 1.5), dim ? 0.12 : 0);
    for (const sx of [-0.85, 0.85]) p.add(box(0.8, 0.45, 0.2), dim ? B.ruby : A.jade, tf(sx, 14.7, 2.05, 0, 0, sx * -0.25), 1, 0, 0);
    p.add(box(2.2, 0.55, 0.2), dim ? B.wallDark : A.stoneDark, tf(0, 13.4, 2.02), 0, 0, 0);
    for (let i = 0; i < 5; i++) p.add(cone(0.16, 0.42, 4), dim ? 0xffffff : A.stoneLight, tf(-0.8 + i * 0.4, 13.45, 2.12, Math.PI, 0, 0), 0, 0, 0);
    for (let i = 0; i < 7; i++) p.add(cone(0.55, 1.9 - Math.abs(i - 3) * 0.2, 4), i % 2 ? (dim ? B.ruby : A.leaf) : dim ? B.gold : A.moss, tf(-3.3 + i * 1.1, 15.6 - Math.abs(i - 3) * 0.15, 0.3, 0, 0, -(i - 3) * 0.1, 1, 1, 0.6), dim ? 0.2 : 0);
    if (dim) {
      // Klingenpendel (Drehpunkt 12,8 m hoch): schwingen im Beat, Schneide bleibt über 7,5 m
      for (const [k, dir] of [[-1, 1], [1, -1]] as const) {
        const px = k * 2.1;
        const pz = -1 + k * 0.7;
        p.add(box(0.16, 3.6, 0.16), B.goldDark, tf(px, 11, pz), 0, dir * (5 + 1.8 / 16), 0);
        // Halbmond-Klinge, Schneide unten
        p.add(new THREE.CylinderGeometry(1.7, 1.7, 0.14, 12, 1, false, 0, Math.PI), 0x8c9cd0, tf(px, 9.6, pz, 0, 0, -Math.PI / 2).multiply(tf(0, 0, 0, Math.PI / 2, 0, 0)), 0.15, dir * (5 + 3.9 / 16), 0);
        p.add(box(1.1, 0.4, 0.3), B.gold, tf(px, 9.6, pz), 0.3, dir * (5 + 3.2 / 16), 0);
      }
    }
  }
}

/** Wurzelbogen über der Strecke, Lianen und Blüten (A) ↔ goldene Riesenschlange mit Rubin-Augen (B). */
function rootArch(b: SkinBuilder, z: number, side: number): void {
  const R = 9;
  const n = 12;
  const a = at(b, 0, -0.5, z, 0, 1, 0, OL);
  const g = at(b, 0, -0.5, z, 0, 1, 1, OL);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const ang = t * Math.PI;
    const x = Math.cos(ang) * R * side;
    const y = Math.sin(ang) * R * 1.12;
    const dz = Math.sin(t * 9) * 0.9;
    const th = 1.35 - Math.sin(ang) * 0.45;
    const rz = side * ang;
    a.add(cyl(th * 0.92, th, 3.3, 7), i % 2 ? A.bark : A.barkDark, tf(x, y, dz, 0, 0, rz));
    a.add(cyl(0.3, 0.34, 3.5, 5), A.bark, tf(x * 1.07, y * 1.05 + 0.2, -dz + 1.1, 0.2, 0, rz));
    if (i % 2 === 0) a.add(sph(1.35, 7, 4), i % 4 ? A.leafLight : A.leaf, tf(x * 1.1, y + 1.0, dz - 0.4, 0, 0, 0, 1.3, 0.6, 1.1));
    if (i > 2 && i < n - 3) {
      const l = 1.4 + ((i * 5) % 3) * 0.7;
      a.add(box(0.12, l, 0.12), A.vine, tf(x, y - 0.9 - l / 2, dz + 0.3), 0, 0.05, 0);
      a.add(sph(0.3, 6, 4), i % 2 ? A.flower : A.flower2, tf(x, y - 1 - l, dz + 0.3), 0.4, 0.05, 0);
    }
    // Schlange: Goldglieder mit dunklem Rücken und Schuppen-Edelsteinen
    const st = 0.95 - 0.5 * t;
    g.add(sph(st + 0.5, 9, 6), i % 2 ? B.gold : B.goldDark, tf(x, y, dz, 0, 0, rz, 1, 1.35, 1), 0.12);
    g.add(cone(0.34, 1.0, 4), B.ruby, tf(x * (1 + 0.12 * (1.4 - 0.5 * t)), y * (1 + 0.12) + 0.3, dz, 0, 0, side * (ang - Math.PI / 2)), 0.4, 0, 0);
  }
  // Kopf der Schlange ruht neben der Straße, Maul offen
  const hd = at(b, side * 9.3, 0, z + 2.2, -side * 0.3, 1, 1, OL);
  hd.add(sph(1.5, 9, 6), B.gold, tf(0, 2.1, 0.4, 0, 0, 0, 1.1, 0.8, 1.5), 0.12);
  hd.add(box(2.0, 0.5, 2.6), B.goldDark, tf(0, 0.8, 0.9, 0.25, 0, 0));
  for (const sx of [-0.8, 0.8]) {
    hd.add(sph(0.34, 7, 5), B.ruby, tf(sx, 2.8, 1.4), 1.1, 0, 0);
    hd.add(cone(0.15, 0.8, 5), 0xffffff, tf(sx, 1.35, 2.2, Math.PI, 0, 0));
  }
  hd.add(box(0.2, 0.06, 1.8), B.ruby, tf(0, 1.15, 2.9, -0.1, 0, 0), 0.5, 0, 0);
}

/** Stufenpyramide mit Treppe und Tempelhaus (A) ↔ Schatzberg mit goldenem Idol auf dem Thron (B). */
function pyramid(b: SkinBuilder, z: number, side: number): void {
  for (const dim of [0, 1] as const) {
    const p = at(b, side * 14.5, 0, z, -side * 0.6, 1, dim, OL);
    if (dim === 0) {
      for (let i = 0; i < 5; i++) block(p, 12 - i * 2.2, 2.2, 12 - i * 2.2, 0, i * 2.2, 0, i * 2 + (i % 2));
      for (let i = 0; i < 9; i++) p.add(box(2.4, 0.5, 0.9), i % 2 ? A.stoneLight : A.stone, tf(0, 0.6 + i * 1.18, 6.6 - i * 0.6), 0, 0, 0);
      p.add(box(2.8, 2.4, 2.4), A.stoneLight, tf(0, 12.2, 0));
      p.add(box(1.0, 1.6, 0.2), A.jade, tf(0, 11.9, 1.25), 0.9, 0, 0);
      p.add(box(3.4, 0.7, 3), A.stoneDark, tf(0, 13.7, 0));
      p.add(sph(1.8, 8, 4), A.moss, tf(0.4, 14, 0, 0, 0, 0, 1, 0.4, 1));
      for (let i = 0; i < 6; i++) fronds(p, (i % 2 ? 1 : -1) * (5.2 - (i >> 1) * 1.1), 2.2 + (i >> 1) * 2.2, 5 - (i >> 1) * 1.1, 5, 1.9, A.leaf, A.leafLight, 0.05);
    } else {
      p.add(hemi(7, 12, 5), B.gold, tf(0, 0, 0, 0, 0, 0, 1.05, 0.62, 1), 0.2);
      p.add(hemi(4, 9, 4), B.goldLight, tf(3.8, 0, 3, 0, 0, 0, 1.1, 0.6, 1), 0.22);
      p.add(hemi(3.4, 9, 4), B.goldDark, tf(-4.2, 0, 2.8, 0, 0, 0, 1.1, 0.6, 1), 0.15);
      for (let i = 0; i < 10; i++) p.add(cyl(0.45, 0.45, 0.12, 8), i % 2 ? B.goldLight : B.gold, tf(Math.sin(i * 2.4) * 4.6, 1.4 + ((i * 7) % 5) * 0.5, 3.6 + Math.cos(i * 1.9) * 1.6, 0.9, i, 0.4), 0.4, 0, 0);
      for (let i = 0; i < 6; i++) p.add(gem(0.6), GEMS[i % 3], tf(-4.6 + i * 1.8, 2.3 + (i % 2) * 0.7, 4.6 - Math.abs(i - 2.5) * 0.3, 0.3, i, 0.4), 0.9, 0, 0);
      // Idol: sitzt im Schneidersitz, hält einen Riesen-Smaragd
      p.add(box(4.4, 1.4, 3.4), B.wallDark, tf(0, 5, 0));
      p.add(sph(1.9, 9, 6), B.gold, tf(0, 7.2, 0, 0, 0, 0, 1, 1.15, 0.8), 0.15);
      for (const sx of [-1, 1]) {
        p.add(sph(1.0, 8, 5), B.gold, tf(sx * 1.6, 6, 0.9, 0, 0, 0, 1.4, 0.65, 1), 0.15);
        p.add(cyl(0.4, 0.45, 2.4, 6), B.goldLight, tf(sx * 1.7, 7.4, 0.8, -0.9, 0, sx * -0.5), 0.15);
      }
      p.add(gem(0.95), B.emerald, tf(0, 7.1, 2.0), 1.1, 0, 0);
      p.add(sph(1.5, 9, 6), B.goldLight, tf(0, 10, 0.1), 0.15);
      for (const sx of [-0.55, 0.55]) p.add(box(0.6, 0.26, 0.1), B.ruby, tf(sx, 10.2, 1.5), 1.2, 0, 0);
      // Sonnenrad hinter dem Kopf tickt im Beat
      p.add(new THREE.RingGeometry(2.1, 2.8, 24), B.gold, tf(0, 10.2, -0.9), 0.5, 0, 0);
      for (let i = 0; i < 12; i++) p.add(cone(0.4, 1.3, 4), i % 2 ? B.ruby : B.goldLight, tf(Math.cos((i / 12) * 6.283) * 3.4, 10.2 + Math.sin((i / 12) * 6.283) * 3.4, -0.9, 0, 0, (i / 12) * 6.283 - Math.PI / 2, 1, 1, 0.4), 0.5, 0, 0);
    }
  }
}

const BUDGET = 11000;

export function buildJungleScenery(seed: number, L: number): THREE.BufferGeometry {
  DETAIL = 0.68;
  // Helle Goldtöne der Kulisse gedämpft (Hindernisse behalten das volle Gold)
  CALM = 0.25;
  const bright = { gold: B.gold, goldLight: B.goldLight, goldDark: B.goldDark };
  Object.assign(B, { gold: 0xc8842c, goldLight: 0xe8b456, goldDark: 0x84502c });
  const g = scenery(seed, L);
  Object.assign(B, bright);
  CALM = 1;
  return g;
}

function scenery(seed: number, L: number): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const r = rng(seed * 5279 + 97);
  const heroSide = seed % 2 ? 1 : -1;
  const hz = -L * 0.2;
  const hero = seed % 4;
  if (hero === 1) templeGate(b, hz);
  else if (hero === 2) rootArch(b, hz, heroSide);
  else if (hero === 3) pyramid(b, hz, heroSide);
  else cascade(b, hz, heroSide);
  const nearBlocked = (side: number, z: number): boolean =>
    ((hero === 1 || hero === 2) && Math.abs(z - hz) < 5) || ((hero === 0 || hero === 3) && side === heroSide && Math.abs(z - hz - 2) < 6);
  const farBlocked = (side: number, z: number): boolean => (hero === 0 || hero === 3) && side === heroSide && Math.abs(z - hz) < 11;

  for (const side of [-1, 1]) {
    b.add(box(26, 0.5, L), { color: A.ground, dim: 0 }, tf(side * 16.9, -0.27, 0));
    b.add(box(26, 0.5, L), { color: B.floor, dim: 1 }, tf(side * 16.9, -0.27, 0));
    // Bordstein: bemooste Quader ↔ Goldleiste
    b.add(box(0.5, 0.3, L), { color: A.stoneDark, dim: 0 }, tf(side * 4.15, 0.05, 0));
    b.add(box(0.5, 0.3, L), { color: B.goldDark, dim: 1 }, tf(side * 4.15, 0.05, 0));
    b.add(box(0.52, 0.05, L), { color: A.jade, dim: 0, glow: 0.35 }, tf(side * 4.15, 0.22, 0));
    b.add(box(0.52, 0.05, L), { color: B.gold, dim: 1, glow: 0.5 }, tf(side * 4.15, 0.22, 0));
    // Boden: Hügel ↔ Teppichbahn und Münzfelder
    for (let i = 0; i < 2; i++) {
      const dz = (r() - 0.5) * L * 0.8;
      const dx = side * (15 + r() * 7);
      const s = 3 + r() * 2.5;
      b.add(hemi(s, 9, 3), { color: i ? A.groundLight : A.groundDark, dim: 0 }, tf(dx, 0, dz, 0, r() * 3, 0, 2, 0.6, 1.2));
      b.add(hemi(s, 9, 3), { color: i ? B.gold : B.goldDark, dim: 1, glow: 0.12 }, tf(dx, 0, dz, 0, r() * 3, 0, 1.7, 0.5, 1.2));
    }
    b.add(box(1.5, 0.04, L), { color: A.groundLight, dim: 0 }, tf(side * 5.4, 0.0, 0));
    b.add(box(1.5, 0.04, L), { color: B.floorLight, dim: 1 }, tf(side * 5.4, 0.0, 0));
    // Hintere Wand: Blätterwand ↔ Hallenwand mit Goldfries
    for (let z = -L / 2 + 4; z < L / 2; z += 8) {
      b.add(sph(4.4, 7, 5), { color: Math.round(z / 8) % 2 ? A.leafDark : A.groundDark, dim: 0 }, tf(side * (24 + r() * 2), 2.5, z, 0, 0, 0, 1, 1.2 + r() * 0.5, 1.2));
    }
    b.add(box(1.5, 13, L), { color: B.wall, dim: 1 }, tf(side * 25, 6.5, 0));
    b.add(box(1.7, 1.2, L), { color: B.gold, dim: 1, glow: 0.15 }, tf(side * 25, 10.5, 0));
    b.add(box(1.7, 0.4, L), { color: B.goldDark, dim: 1 }, tf(side * 25, 3, 0));

    // Nahe Reihe
    for (let z = -L / 2 + 2 + r() * 3; z < L / 2 - 1; z += 4.6 + r() * 3.8) {
      if (nearBlocked(side, z)) continue;
      const x = side * (6 + r() * 1.6);
      const k = r();
      if (k < 0.4) fern(b, x, z, r);
      else if (k < 0.7) ruin(b, x + side * 0.6, z, side, r);
      else palm(b, x + side * 0.7, z, side, r);
    }
    // Hintere Reihe: Urwaldriesen ↔ Säulen, Wächterköpfe, Ruinensäulen
    let n = 0;
    for (let z = -L / 2 + 3 + r() * 2; z < L / 2 - 2; z += 7.5 + r() * 3.5) {
      if (b.triangleCount > BUDGET * (side < 0 ? 0.6 : 0.9)) break;
      if (farBlocked(side, z)) continue;
      const k = (n + (side > 0 ? 1 : 0) + seed) % 3;
      n++;
      const x = side * (10.8 + r() * 2.6);
      if (k === 1) idolHead(b, x, z, side, 0.95 + r() * 0.35);
      else if (k === 2) {
        const h = 4 + r() * 2.5;
        pillar(b, x, z, side, 1, 0, h);
        pillar(b, x, z, side, 1, 1, h + 3);
      } else tree(b, x, z, side, r, 1 + r() * 0.25);
    }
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

export function buildJungleObstacles(o: { width: number; lowHeight: number; wallHeight: number; riftHeight: number }): ObstacleSkins {
  DETAIL = 1;
  const W = o.width;
  const sk = (fn: (p: P) => void, bar = false): THREE.BufferGeometry => {
    const b = new SkinBuilder();
    for (const dim of [0, 1] as const) fn(at(b, 0, 0, 0, 0, 1, dim, OL));
    if (bar) dangerBar(b, W, 0.02, 0.34, 6);
    return b.build();
  };

  // low 0: bemooster Baumstamm ↔ Goldbarren-Stapel
  const low0 = sk((p) => {
    if (p.dim === 0) {
      p.add(cyl(0.27, 0.27, W * 0.94, 9), A.bark, tf(0, 0.27, 0, 0, 0, Math.PI / 2));
      for (const sx of [-1, 1]) p.add(cyl(0.21, 0.21, 0.04, 9), A.rope, tf(sx * W * 0.475, 0.27, 0, 0, 0, Math.PI / 2), 0, 0, 0);
      p.add(box(1.2, 0.09, 0.34), A.moss, tf(-0.1, 0.52, 0));
      for (let i = 0; i < 3; i++) p.add(hemi(0.13, 7, 3), i % 2 ? A.flower2 : A.flower, tf(-0.55 + i * 0.5, 0.54, 0.05), 0.3, 0, 0);
    } else {
      for (let i = 0; i < 3; i++) p.add(box(0.56, 0.27, 0.42), i % 2 ? B.goldLight : B.gold, tf(-0.62 + i * 0.62, 0.14, 0), 0.2);
      for (let i = 0; i < 2; i++) p.add(box(0.56, 0.27, 0.42), i ? B.gold : B.goldLight, tf(-0.31 + i * 0.62, 0.42, 0), 0.2);
    }
  }, true);
  // low 1: umgestürzte Steinquader ↔ rote Truhen
  const low1 = sk((p) => {
    for (let i = 0; i < 2; i++) {
      const x = -0.47 + i * 0.94;
      if (p.dim === 0) {
        p.add(box(0.86, 0.48, 0.48), i ? A.stoneLight : A.stone, tf(x, 0.24, 0, 0, (i - 0.5) * 0.2, 0));
        p.add(box(0.88, 0.1, 0.5), A.moss, tf(x, 0.47, 0, 0, (i - 0.5) * 0.2, 0));
        p.add(box(0.24, 0.24, 0.04), A.stoneDark, tf(x, 0.24, 0.27, 0, 0, Math.PI / 4), 0, 0, 0);
      } else {
        p.add(box(0.86, 0.4, 0.48), B.wood, tf(x, 0.2, 0));
        p.add(box(0.88, 0.12, 0.5), B.gold, tf(x, 0.42, 0), 0.2);
        p.add(hemi(0.34, 8, 3), B.goldLight, tf(x, 0.46, 0, 0, 0, 0, 1.1, 0.4, 0.6), 0.45);
        p.add(gem(0.1), GEMS[i], tf(x, 0.3, 0.27), 1, 0, 0);
      }
    }
  }, true);
  // low 2: Farn und Pilze ↔ Vasen und Kelche
  const low2 = sk((p) => {
    for (let i = 0; i < 3; i++) {
      const x = -0.6 + i * 0.6;
      if (p.dim === 0) {
        p.add(cyl(0.11, 0.14, 0.34, 7), A.stoneLight, tf(x, 0.17, 0));
        p.add(hemi(0.3, 9, 4), i % 2 ? A.flower2 : A.flower, tf(x, 0.32, 0, 0, 0, 0, 1, 0.8, 1), 0.15);
        for (let k = 0; k < 3; k++) p.add(sph(0.05, 5, 3), 0xffffff, tf(x + (k - 1) * 0.13, 0.5, 0.15 - Math.abs(k - 1) * 0.04), 0, 0, 0);
      } else {
        p.add(sph(0.25, 9, 6), i % 2 ? B.wallLight : B.gold, tf(x, 0.26, 0), i % 2 ? 0 : 0.2);
        p.add(cyl(0.16, 0.1, 0.16, 7), B.goldDark, tf(x, 0.52, 0));
        p.add(cyl(0.262, 0.262, 0.06, 9), i % 2 ? B.gold : B.ruby, tf(x, 0.26, 0), 0.4, 0, 0);
      }
    }
  }, true);

  // wall 0: Steinpfeiler mit Fratze ↔ Goldpfeiler mit Rubinen
  const wall0 = sk((p) => {
    const c = p.dim ? [B.gold, B.goldLight, B.goldDark] : [A.stone, A.stoneLight, A.stoneDark];
    for (let j = 0; j < 4; j++) p.add(box(1.78 - (j % 2) * 0.14, 0.68, 0.86), c[j % 3], tf(0, 0.34 + j * 0.68, 0), p.dim ? 0.1 : 0);
    eyes(p, 2.0, 0.46, 1);
    p.add(box(0.95, 0.34, 0.1), p.dim ? B.wallDark : A.barkDark, tf(0, 1.2, 0.44), 0, 0, 0);
    for (let i = 0; i < 4; i++) p.add(cone(0.1, 0.26, 4), 0xffffff, tf(-0.33 + i * 0.22, 1.24, 0.5, Math.PI, 0, 0), 0, 0, 0);
    if (p.dim === 0) {
      p.add(box(1.7, 0.14, 0.9), A.moss, tf(0, 2.7, 0));
      for (const sx of [-0.72, 0.74]) p.add(box(0.12, 1.3, 0.06), A.vine, tf(sx, 2.05, 0.46), 0, 0, 0);
    } else for (const sx of [-0.65, 0.65]) p.add(gem(0.15), B.emerald, tf(sx, 0.5, 0.46), 0.9, 0, 0);
    spikes(p, 1.6, 2.74, 4, 0.32);
  });
  // wall 1: Pfeilwand – Steinplatte mit Schlitzen, aus denen Pfeile ragen
  const wall1 = sk((p) => {
    p.add(box(1.82, 2.7, 0.6), p.dim ? B.wall : A.stone, tf(0, 1.35, 0));
    p.add(box(1.9, 0.3, 0.75), p.dim ? B.gold : A.stoneDark, tf(0, 0.15, 0), p.dim ? 0.15 : 0);
    p.add(box(1.9, 0.3, 0.75), p.dim ? B.gold : A.moss, tf(0, 2.62, 0), p.dim ? 0.15 : 0);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2 + (j % 2); i++) {
      const x = j % 2 ? -0.55 + i * 0.55 : -0.32 + i * 0.64;
      const y = 0.75 + j * 0.62;
      p.add(cyl(0.17, 0.17, 0.05, 8), p.dim ? B.wallDark : A.barkDark, tf(x, y, 0.31, Math.PI / 2, 0, 0), 0, 0, 0);
      p.add(cyl(0.035, 0.035, 0.4, 5), p.dim ? B.goldLight : A.rope, tf(x, y, 0.48, Math.PI / 2, 0, 0), 0, 0, 0);
      p.add(cone(0.1, 0.26, 4), D, tf(x, y, 0.78, Math.PI / 2, 0, 0), 1, 0, 0);
    }
    spikes(p, 1.6, 2.76, 4, 0.3);
  });
  // wall 2: fleischfressende Pflanze ↔ Schatz-Mimik (Truhe mit Zähnen)
  const wall2 = sk((p) => {
    if (p.dim === 0) {
      p.add(cyl(0.2, 0.3, 1.4, 7), A.vine, tf(0, 0.7, 0));
      for (let i = 0; i < 4; i++) p.add(cone(0.28, 1.1, 4), i % 2 ? A.leaf : A.leafLight, tf((i % 2 ? 1 : -1) * 0.55, 0.35 + (i >> 1) * 0.3, 0.1, 0, 0, (i % 2 ? -1 : 1) * 1.1, 1, 1, 0.4));
      p.add(sph(0.85, 11, 7), 0xd03a6a, tf(0, 2.15, -0.05, -0.25, 0, 0, 1, 0.62, 0.8));
      p.add(sph(0.82, 11, 7), A.leaf, tf(0, 1.55, 0.1, 0.25, 0, 0, 1, 0.5, 0.85));
      p.add(box(1.2, 0.3, 0.5), 0x4a0a24, tf(0, 1.85, 0.38), 0, 0, 0);
      for (let i = 0; i < 5; i++) p.add(cone(0.1, 0.32, 4), 0xffffff, tf(-0.5 + i * 0.25, i % 2 ? 1.75 : 2.0, 0.66 - Math.abs(i - 2) * 0.05, i % 2 ? 0 : Math.PI, 0, 0), 0, 0, 0);
      eyes(p, 2.35, 0.6, 0.8);
    } else {
      p.add(box(1.75, 1.15, 0.95), B.wood, tf(0, 0.57, 0));
      p.add(box(1.8, 0.2, 1.0), B.gold, tf(0, 1.12, 0), 0.15);
      p.add(box(1.55, 0.6, 0.7), 0x3a0818, tf(0, 1.5, -0.05), 0, 0, 0);
      p.add(box(1.75, 0.85, 0.95), B.wood, tf(0, 2.25, -0.12, -0.3, 0, 0));
      p.add(box(1.8, 0.18, 1.0), B.gold, tf(0, 1.88, -0.02, -0.3, 0, 0), 0.15);
      for (let i = 0; i < 5; i++) {
        p.add(cone(0.12, 0.32, 4), 0xffffff, tf(-0.62 + i * 0.31, 1.34, 0.42), 0, 0, 0);
        p.add(cone(0.12, 0.3, 4), 0xffffff, tf(-0.62 + i * 0.31, 1.68, 0.44, Math.PI, 0, 0), 0, 0, 0);
      }
      eyes(p, 2.25, 0.5, 1);
    }
    spikes(p, 1.4, 2.66, 4, 0.32);
  });

  // mover: rollende Steinkugel mit Fratzen ↔ goldene Kugel mit Rubinen. Mitte auf Höhe des Radius (rollt)
  const mover = new SkinBuilder();
  const BR = TUNING.obstacles.boulderRadius;
  for (const dim of [0, 1] as const) {
    const p = at(mover, 0, BR, 0, 0, 1, dim, OL);
    p.add(new THREE.IcosahedronGeometry(BR * 0.97, 2), dim ? 0x3a1a78 : 0x9a6e4a, tf(0, 0, 0), dim ? 0.2 : 0);
    p.add(arc(BR * 0.95, 0.13, 5, 22, Math.PI * 2), dim ? B.goldLight : A.stoneLight, tf(0, 0, 0, 0, Math.PI / 2, 0));
    // Vier Fratzen rundum in Rollrichtung: egal wie sie liegt, sie schaut einen an
    for (let i = 0; i < 4; i++) {
      const q = new P(mover, tf(0, BR, 0).multiply(tf(0, 0, 0, (i / 4) * Math.PI * 2, 0, 0)), dim, 0);
      for (const sx of [-1, 1]) {
        q.add(cyl(0.17, 0.17, 0.12, 8), D, tf(sx * 0.42, 0.2, BR * 0.88, Math.PI / 2, 0, 0), 1, 0, 0);
        if (dim) q.add(gem(0.15), B.emerald, tf(sx * 0.9, 0, BR * 0.45), 0.9, 0, 0);
        else q.add(sph(0.26, 6, 4), A.moss, tf(sx * 0.82, 0.1, BR * 0.55, 0, 0, 0, 1, 1, 0.6), 0, 0, 0);
      }
      q.add(box(0.7, 0.16, 0.1), D, tf(0, -0.2, BR * 0.94), 0.9, 0, 0);
    }
  }

  // riftwall: Tempeltor ↔ Goldtor (Membran bleibt eigenes Mesh)
  const rift = new SkinBuilder();
  const RW = 7.6;
  const RH = o.riftHeight;
  for (const dim of [0, 1] as const) {
    const p = at(rift, 0, 0, 0, 0, 1, dim, OL);
    for (const sx of [-1, 1]) {
      for (let j = 0; j < 4; j++) block(p, 1.05 - (j % 2) * 0.12, RH / 4, 1.05, (sx * RW) / 2, j * (RH / 4), 0, j);
      p.add(cone(0.4, 1.3, 4), dim ? B.ruby : A.leaf, tf((sx * RW) / 2, RH + 1.3, 0, 0, 0, -sx * 0.2, 1, 1, 0.6), dim ? 0.3 : 0);
    }
    p.add(box(RW + 1.7, 0.85, 1.25), dim ? B.gold : A.stoneDark, tf(0, RH + 0.42, 0), dim ? 0.15 : 0);
    for (let i = 0; i < 7; i++) p.add(dim ? gem(0.24) : box(0.34, 0.34, 0.1), dim ? GEMS[i % 3] : A.jade, tf(-3 + i, RH + 0.42, 0.66, 0, 0, dim ? 0 : Math.PI / 4), 0.9, 0, 0);
    if (dim === 0) {
      p.add(box(RW + 1.2, 0.16, 1.2), A.moss, tf(0, RH + 0.88, 0));
      for (let i = 0; i < 6; i++) p.add(box(0.11, 0.8 + (i % 3) * 0.5, 0.06), i % 2 ? A.vine : A.leafLight, tf(-3.1 + i * 1.25, RH - 0.35 - (i % 3) * 0.25, 0.6), 0, 0.15, 0);
    }
    spikes(p, RW, RH + 0.9, 9, 0.4);
  }

  // tentacle: Riesenschlange im Laub ↔ goldene Schlange mit Rubin-Schuppen
  const tent = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const v = at(tent, 0, 0, 0, 0, 1, dim, OL);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = -1.55 + t * 2.7;
      const y = Math.max(0, t - 0.72) * 1.9;
      const s = 0.3 + 0.12 * (1 - t);
      const zz = Math.sin(i * 1.5) * 0.16;
      v.add(sph(s * 0.72, 8, 6), dim ? (i % 2 ? B.gold : B.goldDark) : i % 2 ? A.leaf : 0xd8c23a, tf(x, y + s * 0.72, zz, 0, 0, 0, 1.3, 1, 1), dim ? 0.15 : 0);
      if (i < n - 1) v.add(cone(0.09, 0.2, 4), D, tf(x, y + s * 1.5, zz, 0, Math.PI / 4, 0), 1, 0, 0);
    }
    v.add(sph(0.27, 9, 6), dim ? B.goldLight : A.leafLight, tf(1.38, 0.78, 0, 0, 0, 0, 1.4, 0.8, 1.05), dim ? 0.15 : 0);
    for (const sz of [-0.17, 0.17]) v.add(sph(0.07, 5, 4), D, tf(1.5, 0.92, sz), 1, 0, 0);
    v.add(box(0.36, 0.03, 0.05), D, tf(1.85, 0.72, 0), 1, 0, 0);
  }

  const lowV = [low0, low1, low2];
  const wallV = [wall0, wall1, wall2];
  const tr = trapParts();
  return {
    low: lowV[0],
    wall: wallV[0],
    lowVariants: lowV,
    wallVariants: wallV,
    mover: mover.build(),
    riftFrame: rift.build(),
    ...buildExtras('jungle'), tentacle: tent.build(),
    trap: tr.spikes,
    trapBase: tr.base,
    moverRolls: true,
  };
}

/**
 * Stachelfalle: Bündel aus fünf mannshohen Speerspitzen für eine Spur (fährt als Ganzes hoch und runter)
 * und eine flache Steinplatte über alle Spuren mit drei Löchern. Spitzen leuchten in Gefahren-Rot.
 */
function trapParts(): { spikes: THREE.BufferGeometry; base: THREE.BufferGeometry } {
  const H = TUNING.obstacles.trapHeight;
  const sp = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(sp, 0, 0, 0, 0, 1, dim, OL);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x = -0.76 + i * 0.38;
      const z = i % 2 ? 0.14 : -0.14;
      const h = H - 0.55 - (i % 2) * 0.12;
      p.add(cyl(0.12, 0.13, h, 7), dim ? (i % 2 ? B.wall : B.wallDark) : i % 2 ? A.stoneLight : A.stone, tf(x, h / 2 - 0.4, z));
      p.add(cyl(0.16, 0.16, 0.12, 7), dim ? B.goldLight : A.barkDark, tf(x, h - 0.4, z), dim ? 0.3 : 0, 0, 0);
      p.add(cone(0.17, 0.9, 6), D, tf(x, h + 0.05, z), 0.9, 0, 0.03);
    }
    // Querband hält das Bündel zusammen
    p.add(box(1.9, 0.16, 0.5), dim ? B.gold : A.moss, tf(0, H * 0.42, 0), dim ? 0.2 : 0);
  }
  const base = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(base, 0, 0, 0, 0, 1, dim, 0);
    // Rahmen vor und hinter den Löchern, Stege dazwischen
    for (const sz of [-0.62, 0.62]) p.add(box(7.0, 0.1, 0.4), dim ? B.gold : A.stoneDark, tf(0, 0.05, sz), dim ? 0.2 : 0);
    p.add(box(6.9, 0.03, 0.9), dim ? 0x1a0408 : 0x17200f, tf(0, 0.02, 0));
    for (const x of [-3.35, -1.1, 1.1, 3.35]) p.add(box(0.24, 0.12, 1.5), dim ? B.goldDark : A.stone, tf(x, 0.06, 0), dim ? 0.1 : 0);
    for (let i = 0; i < 8; i++) p.add(box(0.22, 0.03, 0.2), dim ? GEMS[i % 3] : A.jade, tf(-3.0 + i * 0.857, 0.11, 0.62, 0, Math.PI / 4, 0), 0.7);
  }
  base.add(box(6.8, 0.06, 0.1), { color: D, glow: 1, dim: 2 }, tf(0, 0.08, 0.88));
  return { spikes: sp.build(), base: base.build() };
}

// ================= Waggons: Floß-Karren aus Bambus ↔ Schatz-Lore =================

export function buildJungleWagons(o: { height: number; carLength: number; rampLength: number }): WagonSkins {
  DETAIL = 1;
  const H = o.height;
  const L = o.carLength;
  const lime = PALETTE.boost;
  const car = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(car, 0, 0, 0, 0, 1, dim, OL);
    // Räder: Steinscheiben ↔ Goldräder
    for (let i = 0; i < 4; i++) for (const sx of [-0.86, 0.86]) {
      p.add(cyl(0.34, 0.34, 0.14, 10), dim ? B.gold : A.stoneDark, tf(sx, 0.34, -L / 2 + 1.3 + i * ((L - 2.6) / 3), 0, 0, Math.PI / 2), dim ? 0.15 : 0);
    }
    const bot = 0.42;
    const top = H - 0.14;
    p.add(box(1.72, top - bot, L - 0.5), dim ? B.wallDark : A.barkDark, tf(0, (top + bot) / 2, 0));
    if (dim === 0) {
      // Seitenwand aus Bambusrohren, mit Seilen gebunden, Fracht: Früchte und Blätter
      for (const sx of [-0.86, 0.86]) {
        for (let j = 0; j < 4; j++) p.add(cyl(0.16, 0.16, L - 0.5, 6), j % 2 ? A.wood : A.rope, tf(sx, bot + 0.18 + j * 0.36, 0, Math.PI / 2, 0, 0), 0, 0, 0);
        for (let i = 0; i < 4; i++) p.add(box(0.1, top - bot, 0.2), A.leaf, tf(sx * 1.17, (top + bot) / 2, -L / 2 + 1.6 + i * ((L - 3.2) / 3)), 0, 0, 0);
      }
    } else {
      p.add(box(1.8, 0.16, L - 0.45), B.gold, tf(0, bot + 0.1, 0), 0.2);
      p.add(box(1.8, 0.16, L - 0.45), B.gold, tf(0, top - 0.2, 0), 0.2);
      for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
        p.add(box(0.06, 0.85, 1.1), B.wallLight, tf(sx * 0.87, (top + bot) / 2, -L / 2 + 1.3 + i * ((L - 2.6) / 5)), 0, 0, 0);
        p.add(gem(0.2), GEMS[i % 3], tf(sx * 0.9, (top + bot) / 2, -L / 2 + 1.3 + i * ((L - 2.6) / 5)), 0.9, 0, 0);
      }
    }
    // Dach: begehbar, Leuchtkanten
    p.add(box(1.92, 0.12, L - 0.4), dim ? 0xa8323e : A.rope, tf(0, H - 0.06, 0));
    for (let i = 0; i < 7; i++) p.add(box(1.9, 0.02, 0.16), dim ? B.gold : A.wood, tf(0, H + 0.005, -L / 2 + 1 + i * ((L - 2) / 6)), dim ? 0.3 : 0, 0, 0);
    for (const sx of [-0.92, 0.92]) p.add(box(0.06, 0.05, L - 0.5), dim ? B.goldLight : A.jade, tf(sx, H + 0.02, 0), 0.9, 0, 0);
    for (const sz of [-1, 1]) {
      p.add(box(1.6, 0.12, 0.06), D, tf(0, 0.85, sz * (L / 2 - 0.22)), 1, 0, 0);
      p.add(cyl(0.42, 0.42, 0.1, 10), dim ? B.goldLight : A.stoneLight, tf(0, 1.35, sz * (L / 2 - 0.24), Math.PI / 2, 0, 0), dim ? 0.3 : 0, 0, 0);
      for (const sx of [-0.15, 0.15]) p.add(box(0.14, 0.1, 0.14), dim ? B.ruby : A.jade, tf(sx, 1.42, sz * (L / 2 - 0.24)), 1, 0, 0);
    }
  }
  const ramp = new SkinBuilder();
  const RL = o.rampLength;
  const slope = Math.atan2(H, RL);
  const len = Math.hypot(H, RL);
  ramp.add(wedgeGeo(1.8, H, RL), { color: A.stoneDark, dim: 0, outline: OL });
  ramp.add(wedgeGeo(1.8, H, RL), { color: B.wall, dim: 1, outline: OL });
  for (let i = 0; i < 6; i++) {
    const f = (i + 0.5) / 6;
    ramp.add(box(1.84, 0.05, 0.3), { color: i % 2 ? A.moss : A.stoneLight, dim: 0 }, tf(0, H * (1 - f) + 0.01, -RL / 2 + f * RL, slope, 0, 0));
    ramp.add(box(1.84, 0.05, 0.3), { color: i % 2 ? B.goldDark : B.gold, dim: 1, glow: 0.15 }, tf(0, H * (1 - f) + 0.01, -RL / 2 + f * RL, slope, 0, 0));
  }
  for (const sx of [-0.92, 0.92]) ramp.add(box(0.09, 0.09, len), { color: lime, glow: 1, dim: 2 }, tf(sx, H / 2 + 0.015, 0, slope, 0, 0));
  for (const f of [0.2, 0.5, 0.8]) {
    const z = RL / 2 - f * RL;
    const y = H * f + 0.05;
    for (const sx of [-1, 1]) ramp.add(box(0.6, 0.06, 0.14), { color: lime, glow: 1, dim: 2 }, tf(sx * 0.25, y, z + 0.15, slope, sx * 0.6, 0));
  }
  return { car: car.build(), ramp: ramp.build() };
}

// ================= Horizont: Karstberge mit Wasserfällen, Sonnenpyramide ↔ Säulenhalle mit Goldgott und Sonnenscheibe =================

export function buildJungleBackdrop(): THREE.BufferGeometry {
  DETAIL = 1;
  const b = new SkinBuilder();
  // A: steile, runde Karstberge in zwei Staffeln
  const hills: [number, number, number, number][] = [[-128, 17, 44, 0], [-98, 13, 60, -4], [-66, 15, 40, 2], [-36, 11, 30, 4], [70, 14, 46, -2], [102, 15, 62, -4], [134, 18, 42, 2]];
  hills.forEach(([x, w, h, z], i) => {
    const p = at(b, x, -8, z, 0, 1, 0);
    p.add(cyl(w * 0.62, w, h, 9), i % 2 ? 0x58b89a : 0x4aa88e, tf(0, h / 2, 0, 0, i, 0, 1, 1, 0.4));
    p.add(hemi(w * 0.72, 9, 4), i % 2 ? 0x86d860 : 0x68c85a, tf(0, h - 1, 0, 0, 0, 0, 1, 0.7, 0.5));
    p.add(hemi(w * 0.55, 8, 3), 0xa8ea62, tf(w * 0.45, h * 0.62, 3, 0, 0, 0, 1, 0.5, 0.5));
    if (i % 2) p.add(box(2.2, h * 0.7, 0.6), A.foam, tf(-w * 0.2, h * 0.42, w * 0.4), 0.7);
  });
  // A: Sonnenpyramide links der Bildmitte
  {
    const p = at(b, -8, -8, 6, 0, 1, 0);
    for (let i = 0; i < 6; i++) p.add(box(44 - i * 6.6, 5, 10 - i), i % 2 ? 0xc9ae78 : 0xb59a68, tf(0, 2.5 + i * 5, 0));
    p.add(box(6, 30, 1.2), 0xe4cf9f, tf(0, 15, 5.2));
    p.add(box(9, 6, 5), 0xd8c08c, tf(0, 33, 0));
    p.add(box(3, 4, 0.6), A.jade, tf(0, 32, 2.8), 1);
    p.add(box(11, 1.6, 6), 0x9a8258, tf(0, 36.6, 0));
  }
  // B: Hallenwand mit Säulenreihe und Goldfries
  {
    const p = at(b, 0, -8, 0, 0, 1, 1);
    p.add(box(320, 74, 2), 0x331038, tf(0, 37, -9));
    for (let i = 0; i < 14; i++) {
      const x = -138 + i * 21;
      if (Math.abs(x + 8) < 16) continue;
      p.add(cyl(4, 4.6, 62, 9), i % 2 ? 0x7a2458 : 0x64204e, tf(x, 31, -2));
      for (const y of [6, 30, 56]) p.add(cyl(5, 5, 2.4, 9), 0xd89a30, tf(x, y, -2), 0.12);
      p.add(cone(1.8, 6, 6), B.fire, tf(x + 10.5, 21, 0), 1.2, 0.02);
      p.add(cone(1.8, 3, 6), B.goldDark, tf(x + 10.5, 17, 0, Math.PI, 0, 0), 0.2);
    }
    p.add(box(320, 6, 4), 0xc88a30, tf(0, 66, -4), 0.05);
    // Münzgebirge am Fuß
    for (const [x, s] of [[-100, 26], [-58, 18], [52, 22], [92, 30], [130, 20]] as const) p.add(hemi(s, 11, 4), 0xe8a828, tf(x, 0, 4, 0, 0, 0, 1.3, 0.6, 0.4), 0.2);
  }
  // B: Goldgott auf dem Thron, wo in A die Pyramide steht
  {
    const p = at(b, -8, -8, 6, 0, 1, 1);
    for (let i = 0; i < 3; i++) p.add(box(44 - i * 8, 5, 10 - i), i % 2 ? 0xa8323e : 0x7a2236, tf(0, 2.5 + i * 5, 0));
    p.add(box(20, 18, 7), B.gold, tf(0, 24, 0), 0.2);
    for (const sx of [-1, 1]) {
      p.add(box(6, 14, 8), B.goldDark, tf(sx * 13, 22, 1), 0.15);
      p.add(box(5, 5, 9), B.goldLight, tf(sx * 13, 16, 3), 0.2);
    }
    p.add(box(14, 13, 7), B.goldLight, tf(0, 40, 0.5), 0.2);
    for (const sx of [-3.4, 3.4]) p.add(box(3.6, 1.6, 0.6), B.ruby, tf(sx, 42, 4.4), 1.4);
    p.add(box(6, 1.4, 0.6), B.wallDark, tf(0, 36.5, 4.4));
    for (let i = 0; i < 7; i++) p.add(cone(2, 9 - Math.abs(i - 3), 4), i % 2 ? B.ruby : B.gold, tf(-9 + i * 3, 50 - Math.abs(i - 3) * 0.6, 0, 0, 0, -(i - 3) * 0.14, 1, 1, 0.5), 0.35);
  }
  // Sonne (A) ↔ goldene Sonnenscheibe mit Strahlenkranz (B)
  const mx = 24;
  const my = 44;
  const sa = at(b, mx, my, -11, 0, 1, 0);
  sa.add(cyl(10, 10, 0.5, 28), 0xfff0b0, tf(0, 0, 0, Math.PI / 2, 0, 0), 1);
  const sb = at(b, mx, my, -5, 0, 1, 1);
  sb.add(cyl(9, 9, 0.6, 28), B.goldLight, tf(0, 0, 0, Math.PI / 2, 0, 0), 0.8);
  sb.add(arc(11.5, 0.9, 4, 32, Math.PI * 2), B.gold, tf(0, 0, 0.2), 0.7);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    sb.add(cone(1.6, i % 2 ? 4 : 6, 4), i % 2 ? B.ruby : B.gold, tf(Math.cos(a) * 15, Math.sin(a) * 15, 0, 0, 0, a - Math.PI / 2, 1, 1, 0.4), 0.7);
  }
  for (const sx of [-3, 3]) sb.add(cyl(1.1, 1.1, 0.5, 10), B.goldDark, tf(sx, 1.6, 0.6, Math.PI / 2, 0, 0), 0.3);
  sb.add(arc(4, 0.5, 4, 14, Math.PI), B.goldDark, tf(0, -0.8, 0.6, 0, 0, Math.PI), 0.3);
  return b.build();
}
