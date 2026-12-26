// Spielzeugzimmer (A) und Monster unterm Bett (B): dasselbe Kinderzimmer, B ist dieselbe Nacht.
// A = winzig auf einer Plastik-Rennbahn am Boden: Riesen-Bauklötze, Wachsmalstifte, Kreisel, Schaukelpferd, Bücher.
// B = das Licht ist aus: dieselben Spielsachen dunkel und unheimlich, überall Leuchtaugen, Schleim, Staubmäuse.
// Kreisel drehen sich ruckweise im Beat, Schaukelpferde schaukeln im Takt (Skin-Shader, Stil ≥ 2).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../config/palette';
import { SkinBuilder, rng, tf, type SkinDim } from '../../render/skin';
import { buildExtras } from './extras';
import type { ObstacleSkins, WagonSkins } from './WorldConfig';
import { wedgeGeo } from './pumpkinArt';

const D = PALETTE.danger;
const OL = 0.035;

const A = {
  red: 0xe8413c,
  yellow: 0xffc93c,
  blue: 0x2f7de1,
  green: 0x4cc46a,
  orange: 0xff8a2a,
  pink: 0xff8fb0,
  purple: 0x9a6ae8,
  white: 0xfff6e8,
  wood: 0xe0a86a,
  woodDark: 0xb07a46,
  floor: 0xc98f58,
  floorLine: 0x9a6638,
  fur: 0xc8894a,
  furLight: 0xeec08a,
  black: 0x2a2230,
  sun: 0xfff0a0,
};
const B = {
  red: 0x8a3a6a,
  yellow: 0x9a8a4a,
  blue: 0x3a4a9a,
  green: 0x3a7a5a,
  wood: 0x5a4a78,
  woodDark: 0x40345a,
  floor: 0x2a2648,
  floorLine: 0x18142c,
  fur: 0x6a5a80,
  furDark: 0x4a3e60,
  slime: 0x7cff4f,
  eye: 0xfff06a,
  eyeG: 0x9cff5a,
  dust: 0x6a6a84,
  moon: 0xd8e6ff,
  tooth: 0xeae6d8,
  stuffing: 0xd8d4e8,
};
const TOYS = [A.red, A.yellow, A.blue, A.green, A.orange, A.purple];
const TOYS_B = [B.red, B.yellow, B.blue, B.green, B.wood, B.fur];

/** Achsen-Code fürs Ticken (Skin-Shader): Drehung um y. */
const SPIN_Y = 4;

let DETAIL = 1;
const seg = (n: number): number => Math.max(3, Math.round(n * DETAIL));
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d, 1, 1, d > 6 ? Math.ceil(d / 6) : 1);
const sph = (r: number, ws = 7, hs = 5): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs));
const cyl = (rt: number, rb: number, h: number, s = 8): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, seg(s));
const cone = (r: number, h: number, s = 6): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, s <= 4 ? s : seg(s));
const torus = (r: number, t: number, rs: number, ts: number): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, seg(rs), seg(ts));

/** Pendel-Code für den Skin-Shader: 5 = schwingt um z, 6 = um x; Bruchteil = Drehpunkt-Abstand / 16 m. */
function pendCode(axis: 'z' | 'x', dy: number, dir = 1): number {
  return dir * ((axis === 'z' ? 5 : 6) + Math.min(0.99, Math.max(0.01, dy / 16)));
}

/**
 * Teil-Mitte auf (x, z) zwingen: zwei unbenutzte Ecken spiegeln die Box.
 * So drehen/schaukeln alle Teile eines Objekts um dieselbe Achse.
 */
function pin(g: THREE.BufferGeometry, x: number, z: number): THREE.BufferGeometry {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const extra = [
    [2 * x - b.max.x, b.min.y, 2 * z - b.max.z],
    [2 * x - b.min.x, b.max.y, 2 * z - b.min.z],
  ];
  const out = new THREE.BufferGeometry();
  const idx = g.index ? Array.from(g.index.array) : [...Array(g.attributes.position.count).keys()];
  for (const name of ['position', 'normal'] as const) {
    const a = g.attributes[name];
    const arr = Array.from(a.array as Float32Array);
    for (const e of extra) arr.push(...(name === 'position' ? e : [0, 1, 0]));
    out.setAttribute(name, new THREE.Float32BufferAttribute(arr, 3));
  }
  out.setIndex(idx);
  g.dispose();
  return out;
}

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
  /** Teil, das mit allen anderen um den Drehpunkt (lokal) schaukelt (axis z: seitlich, x: vor/zurück). */
  rock(geo: THREE.BufferGeometry, color: number, local: THREE.Matrix4, pivot: THREE.Vector3, axis: 'z' | 'x', glow = 0): void {
    geo.applyMatrix4(this.G.clone().multiply(local));
    const pw = pivot.clone().applyMatrix4(this.G);
    const g = pin(geo, pw.x, pw.z);
    g.computeBoundingBox();
    const cy = (g.boundingBox!.min.y + g.boundingBox!.max.y) / 2;
    this.b.add(g, { color, glow, dim: this.dim, outline: 0, sway: pendCode(axis, pw.y - cy) });
  }
  /** Teil, das um die senkrechte Achse durch (x, z) lokal ruckweise dreht. */
  spin(geo: THREE.BufferGeometry, color: number, local: THREE.Matrix4, x: number, z: number, dir = 1, glow = 0): void {
    geo.applyMatrix4(this.G.clone().multiply(local));
    const pw = new THREE.Vector3(x, 0, z).applyMatrix4(this.G);
    this.b.add(pin(geo, pw.x, pw.z), { color, glow, dim: this.dim, outline: 0, sway: dir * SPIN_Y });
  }
}

const at = (b: SkinBuilder, x: number, y: number, z: number, ry: number, s: number, dim: SkinDim, outline = 0): P =>
  new P(b, tf(x, y, z, 0, ry, 0, s, s, s), dim, outline);

/** Zwei Leuchtaugen (B-Kulisse: gelb/grün, keine Gefahrenfarbe). face: Richtung der Augen (+z lokal). */
function glowEyes(p: P, x: number, y: number, z: number, s: number, color = B.eye, ry = 0): void {
  for (const sx of [-1, 1]) {
    p.add(sph(0.18 * s, 5, 4), color, tf(x + Math.cos(ry) * sx * 0.32 * s, y, z - Math.sin(ry) * sx * 0.32 * s, 0, 0, 0, 1, 0.7, 0.5), 1, 0, 0);
  }
}

/** Gefahren-Augen (Hindernisse). */
function eyes(p: P, y: number, z: number, s = 1): void {
  for (const sx of [-1, 1]) {
    p.add(cyl(0.13 * s, 0.13 * s, 0.06, 8), D, tf(sx * 0.3 * s, y, z, Math.PI / 2, 0, 0), 1, 0, 0);
    p.add(box(0.36 * s, 0.07 * s, 0.06), D, tf(sx * 0.32 * s, y + 0.2 * s, z, 0, 0, sx * 0.4), 1, 0, 0);
  }
}

/** Zahnreihe (weiße Kegel nach unten). */
function teeth(p: P, w: number, y: number, z: number, n: number, size: number, color = B.tooth): void {
  for (let i = 0; i < n; i++) p.add(cone(size * 0.4, size, 4), color, tf(-w / 2 + (i + 0.5) * (w / n), y - size / 2, z, Math.PI, Math.PI / 4, 0), 0.1, 0, 0);
}

/** Schleimpfütze (B): flach, leuchtet, Tropfen obenauf. */
function slime(p: P, x: number, z: number, s: number, r: () => number): void {
  p.add(cyl(s, s * 1.1, 0.05, 9), B.slime, tf(x, 0.03, z, 0, r() * 3, 0, 1, 1, 0.7 + r() * 0.5), 0.75);
  p.add(sph(s * 0.25, 5, 3), B.slime, tf(x + s * 0.3, 0.06, z, 0, 0, 0, 1, 0.5, 1), 0.9, 0.4);
}

// ================= Kulisse =================

/** Buchstaben-Klotz: Holzwürfel mit farbigen Feldern und erhabenem Symbol ↔ dunkler Klotz mit Kratzern. */
function letterBlock(p: P, x: number, y: number, z: number, s: number, ci: number, rot = 0, dark = false): void {
  const m = tf(x, y + s / 2, z, 0, rot, 0);
  const body = dark ? B.woodDark : A.wood;
  const face = dark ? TOYS_B[ci % TOYS_B.length] : TOYS[ci % TOYS.length];
  p.add(box(s, s, s), body, m);
  // Felder auf vier Seiten (etwas größer als der Würfel in einer Richtung → sichtbar)
  p.add(box(s * 0.82, s * 0.82, s * 1.04), face, m.clone());
  p.add(box(s * 1.04, s * 0.82, s * 0.82), face, m.clone());
  // Symbol vorne/hinten: Kreis, Dreieck oder Stern-Kreuz
  const k = ci % 3;
  const sym = dark ? 0x7a7aa8 : A.white;
  const sm = m.clone().multiply(tf(0, 0, 0));
  if (k === 0) p.add(cyl(s * 0.25, s * 0.25, s * 1.08, 10), sym, sm.clone().multiply(tf(0, 0, 0, Math.PI / 2, 0, 0)), dark ? 0.15 : 0);
  else if (k === 1) p.add(cyl(s * 0.3, s * 0.3, s * 1.08, 3), sym, sm.clone().multiply(tf(0, 0, 0, Math.PI / 2, 0, 0)), dark ? 0.15 : 0);
  else {
    p.add(box(s * 0.5, s * 0.14, s * 1.08), sym, sm.clone(), dark ? 0.15 : 0);
    p.add(box(s * 0.14, s * 0.5, s * 1.08), sym, sm.clone(), dark ? 0.15 : 0);
  }
}

/** Haufen Bauklötze (einer liegt schief obendrauf) ↔ dieselben dunkel, aus der Lücke schauen Augen. */
function blockPile(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const s = 0.9 + r() * 0.4;
  const rot = r() * 0.8;
  const c = Math.floor(r() * 6);
  for (const dim of [0, 1] as const) {
    const p = at(b, x, 0, z, rot, 1, dim);
    const dark = dim === 1;
    letterBlock(p, -s * 0.55, 0, 0, s, c, 0.1, dark);
    letterBlock(p, s * 0.55, 0, 0.1, s, c + 1, -0.15, dark);
    letterBlock(p, 0, s, 0.05, s, c + 2, dark ? 0.6 : 0.35, dark);
    if (dark) glowEyes(p, 0, s * 0.45, s * 0.52, 0.7, B.eyeG);
  }
}

/** Wachsmalstift (liegt) ↔ abgebrochen, Spitze im Schleim. */
function crayon(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const len = 2.2 + r() * 1.2;
  const rr = 0.24;
  const rot = r() * Math.PI;
  const ci = Math.floor(r() * 6);
  const a = at(b, x, rr, z, rot, 1, 0);
  a.add(cyl(rr, rr, len, 8), TOYS[ci], tf(0, 0, 0, 0, 0, Math.PI / 2));
  a.add(cyl(rr * 1.03, rr * 1.03, len * 0.6, 8), A.white, tf(0, 0, 0, 0, 0, Math.PI / 2));
  a.add(cyl(rr * 1.05, rr * 1.05, len * 0.08, 8), TOYS[ci], tf(-len * 0.15, 0, 0, 0, 0, Math.PI / 2));
  a.add(cone(rr, rr * 2.2, 8), TOYS[ci], tf(len / 2 + rr * 1.1, 0, 0, 0, 0, -Math.PI / 2));
  const g = at(b, x, rr, z, rot, 1, 1);
  g.add(cyl(rr, rr, len * 0.55, 8), TOYS_B[ci], tf(-len * 0.2, 0, 0, 0, 0, Math.PI / 2));
  g.add(cyl(rr, rr, len * 0.35, 8), TOYS_B[ci], tf(len * 0.35, -0.05, 0.3, 0, 0.5, Math.PI / 2));
  slime(g, len * 0.4, 0.4, 0.7, r);
}

/** Kreisel: dreht ruckweise im Beat ↔ umgefallen, aus dem Schatten leuchten Augen. */
function spinTop(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const s = 1.0 + r() * 0.5;
  const c1 = TOYS[Math.floor(r() * 6)];
  const c2 = TOYS[Math.floor(r() * 6)];
  const a = at(b, x, 0, z, 0, s, 0);
  const dir = r() < 0.5 ? 1 : -1;
  a.spin(cone(0.9, 0.9, 8), c1, tf(0, 0.45, 0, Math.PI, 0, 0), 0, 0, dir);
  a.spin(cyl(0.9, 0.9, 0.3, 8), c2, tf(0, 1.05, 0), 0, 0, dir);
  // Streifen: zwei schräge Felder → man sieht das Drehen
  a.spin(box(0.5, 0.32, 1.85), A.white, tf(0.45, 1.05, 0), 0, 0, dir);
  a.spin(box(0.5, 0.32, 1.85), A.white, tf(-0.45, 1.05, 0, 0, Math.PI / 2, 0), 0, 0, dir);
  a.spin(cone(0.75, 0.6, 8), c1, tf(0, 1.5, 0), 0, 0, dir);
  a.spin(cyl(0.08, 0.08, 0.8, 5), A.woodDark, tf(0, 2.1, 0), 0, 0, dir);
  const g = at(b, x, 0, z, r() * 3, s, 1);
  g.add(cone(0.9, 0.9, 8), B.wood, tf(0, 0.85, 0, -Math.PI / 2 + 0.25, 0, 0));
  g.add(cyl(0.9, 0.9, 0.3, 8), TOYS_B[Math.floor(r() * 6)], tf(0, 0.9, -0.55, Math.PI / 2 + 0.25, 0, 0));
  g.add(cyl(0.08, 0.08, 0.8, 5), B.woodDark, tf(0, 0.95, -1.4, Math.PI / 2, 0, 0));
}

/** Gummiball ↔ Staubmaus mit Augen. */
function ball(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const s = 0.7 + r() * 0.5;
  const a = at(b, x, 0, z, r() * 3, 1, 0);
  a.add(sph(s, 10, 7), TOYS[Math.floor(r() * 6)], tf(0, s, 0));
  a.add(torus(s * 1.005, s * 0.12, 4, 14), A.white, tf(0, s, 0, 0.4, 0, 0));
  const g = at(b, x, 0, z, 0, 1, 1);
  for (let i = 0; i < 5; i++) g.add(sph(s * (0.55 + r() * 0.2), 5, 4), B.dust, tf((r() - 0.5) * s, s * 0.6 + (r() - 0.3) * s * 0.4, (r() - 0.5) * s), 0, 0.3);
  glowEyes(g, 0, s * 0.75, s * 0.6, 0.6, B.eye, 0);
}

/** Spielzeugauto ↔ Wrack mit grün glühenden Scheinwerfer-Augen. */
function toyCar(b: SkinBuilder, x: number, z: number, side: number, r: () => number): void {
  const c = TOYS[Math.floor(r() * 3)];
  const ry = r() < 0.5 ? 0 : Math.PI;
  const a = at(b, x, 0, z, ry, 1.3, 0);
  a.add(box(1.1, 0.45, 2.2), c, tf(0, 0.5, 0));
  a.add(box(0.95, 0.4, 1.1), c, tf(0, 0.92, -0.15));
  a.add(box(0.97, 0.3, 0.9), 0xbfe8ff, tf(0, 0.92, -0.15), 0.15);
  for (const sx of [-0.55, 0.55]) for (const sz of [-0.7, 0.7]) a.add(cyl(0.26, 0.26, 0.2, 10), A.black, tf(sx, 0.26, sz, 0, 0, Math.PI / 2));
  for (const sx of [-0.35, 0.35]) a.add(cyl(0.09, 0.09, 0.05, 6), A.sun, tf(sx, 0.55, 1.11, Math.PI / 2, 0, 0), 0.9);
  const g = at(b, x, 0, z, ry + side * 0.3, 1.3, 1);
  g.add(box(1.1, 0.45, 2.2), TOYS_B[0], tf(0, 0.45, 0, 0, 0, 0.12));
  g.add(box(0.95, 0.4, 1.1), TOYS_B[0], tf(0, 0.88, -0.15, 0, 0, 0.12));
  for (const sx of [-0.55, 0.55]) g.add(cyl(0.26, 0.26, 0.2, 10), B.floorLine, tf(sx, 0.26, 0.7, 0, 0, Math.PI / 2));
  for (const sx of [-0.35, 0.35]) g.add(sph(0.12, 5, 4), B.slime, tf(sx, 0.55, 1.12), 1);
  teeth(g, 0.8, 0.38, 1.12, 5, 0.18);
}

/** Bücherstapel ↔ Bücher dunkel, eins steht offen und leuchtet grün. */
function books(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const n = 3 + Math.floor(r() * 3);
  let y = 0;
  const a = at(b, x, 0, z, r() * 0.5, 1, 0);
  const g = at(b, x, 0, z, r() * 0.5, 1, 1);
  for (let i = 0; i < n; i++) {
    const th = 0.5 + r() * 0.35;
    const w = 2.6 - i * 0.2 + r() * 0.3;
    const d = 3.2 - i * 0.2;
    const ry = (r() - 0.5) * 0.4;
    const ci = Math.floor(r() * 6);
    a.add(box(w, th, d), TOYS[ci], tf(0, y + th / 2, 0, 0, ry, 0));
    a.add(box(w * 0.96, th * 0.8, d * 1.01), A.white, tf(0.05, y + th / 2, 0, 0, ry, 0));
    g.add(box(w, th, d), TOYS_B[ci], tf(0, y + th / 2, 0, 0, ry, 0));
    y += th;
  }
  // B: aufgeschlagenes Buch oben, Licht leuchtet heraus
  g.add(box(1.3, 0.12, 1.8), B.wood, tf(-0.6, y + 0.2, 0, 0, 0, 0.35));
  g.add(box(1.3, 0.12, 1.8), B.wood, tf(0.6, y + 0.2, 0, 0, 0, -0.35));
  g.add(box(1.8, 0.05, 1.5), B.slime, tf(0, y + 0.12, 0), 0.9);
}

/** Schaukelpferd: schaukelt im Takt ↔ Albtraum-Pferd mit roten Augen, Mähne aus Schatten. */
function rockingHorse(b: SkinBuilder, x: number, z: number, s: number, dim: SkinDim): void {
  // Pferd schaut die Straße entlang (+z), schaukelt vor/zurück (Achse x)
  const p = at(b, x, 0, z, 0, s, dim);
  const R = 3.2;
  const piv = new THREE.Vector3(0, R, 0);
  const dark = dim === 1;
  const body = dark ? B.fur : A.white;
  const spot = dark ? B.furDark : A.red;
  const mane = dark ? 0x141024 : A.yellow;
  const rocker = dark ? B.woodDark : A.red;
  // Kufen: Kreisbögen
  for (const sx of [-0.45, 0.45]) {
    p.rock(new THREE.TorusGeometry(R, 0.1, 3, seg(12), 1.1), rocker, tf(sx, R, 0, 0, Math.PI / 2, -Math.PI / 2 - 0.55), piv, 'x');
  }
  for (const sz of [-0.9, 0.9]) for (const sx of [-0.45, 0.45]) p.rock(cyl(0.07, 0.07, 0.9, 5), dark ? B.wood : A.wood, tf(sx, 0.55, sz), piv, 'x');
  p.rock(box(0.75, 0.75, 2.0), body, tf(0, 1.3, 0), piv, 'x');
  p.rock(box(0.78, 0.4, 0.6), spot, tf(0, 1.45, -0.2), piv, 'x');
  p.rock(box(0.82, 0.12, 0.7), dark ? B.red : A.blue, tf(0, 1.72, 0.05), piv, 'x');
  // Hals + Kopf
  p.rock(box(0.5, 1.0, 0.5), body, tf(0, 2.0, 0.85, 0.35, 0, 0), piv, 'x');
  p.rock(box(0.55, 0.5, 1.0), body, tf(0, 2.5, 1.3, 0.2, 0, 0), piv, 'x');
  p.rock(box(0.2, 0.9, 0.5), mane, tf(0, 2.3, 0.6, 0.35, 0, 0), piv, 'x');
  p.rock(box(0.15, 0.6, 0.25), mane, tf(0, 1.4, -1.05, -0.5, 0, 0), piv, 'x');
  for (const sx of [-0.2, 0.2]) p.rock(cone(0.1, 0.3, 4), body, tf(sx, 2.85, 1.05), piv, 'x');
  for (const sx of [-0.29, 0.29]) p.rock(sph(0.08, 5, 4), dark ? D : A.black, tf(sx, 2.6, 1.45), piv, 'x', dark ? 1 : 0);
  if (dark) {
    for (let i = 0; i < 3; i++) p.rock(cone(0.05, 0.16, 4), B.tooth, tf(-0.15 + i * 0.15, 2.2, 1.8, Math.PI, 0, 0), piv, 'x');
  }
}

/** Stapel-Ringe (Ring-Pyramide) ↔ angefressen, Ringe schief, Schleim oben. */
function ringStack(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const s = 1.2 + r() * 0.4;
  const a = at(b, x, 0, z, 0, s, 0);
  a.add(cyl(0.9, 1.0, 0.3, 10), A.woodDark, tf(0, 0.15, 0));
  a.add(cyl(0.12, 0.12, 3.2, 6), A.wood, tf(0, 1.6, 0));
  const g = at(b, x, 0, z, 0, s, 1);
  g.add(cyl(0.9, 1.0, 0.3, 10), B.woodDark, tf(0, 0.15, 0));
  g.add(cyl(0.12, 0.12, 3.2, 6), B.wood, tf(0, 1.6, 0, 0, 0, 0.1));
  for (let i = 0; i < 5; i++) {
    const rr = 0.85 - i * 0.13;
    a.add(torus(rr, 0.22, 5, 12), TOYS[i], tf(0, 0.5 + i * 0.45, 0, Math.PI / 2, 0, 0));
    if (i < 3) g.add(torus(rr, 0.22, 5, 12), TOYS_B[i], tf(0.05 * i, 0.5 + i * 0.45, 0, Math.PI / 2 + i * 0.12, 0, 0));
  }
  a.add(sph(0.35, 8, 5), A.red, tf(0, 3.35, 0));
  g.add(torus(0.45, 0.2, 5, 12), TOYS_B[3], tf(1.1, 0.2, 0.3, Math.PI / 2, 0, 0));
  slime(g, -0.6, 0.6, 0.6, r);
  glowEyes(g, 0, 1.9, 0.5, 0.5, B.eyeG);
}

/** Spielzeugkiste mit offenem Deckel ↔ Kiste, aus dem Spalt greifen Klauen. */
function toyChest(b: SkinBuilder, x: number, z: number, side: number, r: () => number): void {
  const W = 4.2;
  const H = 2.4;
  const Dd = 2.6;
  const a = at(b, x, 0, z, 0, 1, 0);
  a.add(box(Dd, H, W), A.blue, tf(0, H / 2, 0));
  for (const y of [0.3, H - 0.3]) a.add(box(Dd * 1.02, 0.2, W * 1.02), A.yellow, tf(0, y, 0));
  a.add(box(Dd, 0.25, W), A.blue, tf(side * 0.6, H + 1.0, 0, 0, 0, side * 1.1));
  // Spielzeug schaut heraus
  a.add(sph(0.6, 8, 5), A.red, tf(-side * 0.3, H + 0.2, -0.8));
  a.add(cyl(0.2, 0.2, 2.2, 8), A.green, tf(0.2, H + 0.3, 0.9, 0.5, 0, 0.3));
  const g = at(b, x, 0, z, 0, 1, 1);
  g.add(box(Dd, H, W), B.blue, tf(0, H / 2, 0));
  for (const y of [0.3, H - 0.3]) g.add(box(Dd * 1.02, 0.2, W * 1.02), B.yellow, tf(0, y, 0));
  g.add(box(Dd, 0.25, W), B.blue, tf(0, H + 0.35, 0, 0, 0, side * 0.12));
  g.add(box(Dd * 0.9, 0.2, W * 0.9), 0x0a0814, tf(-side * 0.1, H + 0.12, 0));
  glowEyes(g, -side * (Dd / 2 + 0.01), H + 0.18, 0, 0.9, B.eye, Math.PI / 2);
  for (let i = 0; i < 4; i++) g.add(cone(0.08, 0.6, 4), B.tooth, tf(-side * (Dd / 2), H + 0.1, -1.2 + i * 0.8, 0, 0, side * 2.2), 0.1);
  void r;
}

/** Stuhl-/Tischbein weit hinten ↔ dasselbe dunkel, darunter Augenpaare. */
function furnitureLegs(b: SkinBuilder, x: number, z: number, side: number, h: number, r: () => number): void {
  const a = at(b, x, 0, z, 0, 1, 0);
  const g = at(b, x, 0, z, 0, 1, 1);
  for (const lz of [-4, 4]) {
    a.add(box(1.1, h, 1.1), A.woodDark, tf(0, h / 2, lz));
    g.add(box(1.1, h, 1.1), B.woodDark, tf(0, h / 2, lz));
  }
  a.add(box(3.6, 0.8, 11), A.wood, tf(side * 1.2, h + 0.4, 0));
  g.add(box(3.6, 0.8, 11), B.wood, tf(side * 1.2, h + 0.4, 0));
  // B: Augen im Dunkel darunter
  for (let i = 0; i < 3; i++) glowEyes(g, side * (0.5 + r() * 2), 0.8 + r() * 3, (r() - 0.5) * 6, 1.2, i % 2 ? B.eye : B.eyeG, -side * Math.PI / 2);
}

// ================= Wahrzeichen (Unterkanten über der Strecke > 8 m) =================

/** Riesen-Bett überspannt die Straße ↔ unterm Bett: Augen, Klauen, Tentakel. */
function bedBridge(b: SkinBuilder, z: number): void {
  const X = 11.5;
  const Y = 8.6;
  const L = 14;
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, 0, z, 0, 1, dim);
    const dark = dim === 1;
    const frame = dark ? B.woodDark : A.wood;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.add(box(1.0, Y + 0.6, 1.0), frame, tf(sx * (X - 0.5), (Y + 0.6) / 2, sz * (L / 2 - 0.5)));
    p.add(box(2 * X, 0.7, L), frame, tf(0, Y + 0.35, 0));
    p.add(box(2 * X - 0.6, 1.6, L - 0.6), dark ? 0x3a3a5a : A.white, tf(0, Y + 1.5, 0));
    // Kopfteil (hinten, Richtung Fahrt) mit runden Bullaugen, Fußteil vorn
    p.add(box(2 * X, 7, 0.8), frame, tf(0, Y + 3.5, -L / 2 - 0.2));
    for (const sx of [-6, 0, 6]) p.add(cyl(1.4, 1.4, 0.9, 12), dark ? B.blue : A.yellow, tf(sx, Y + 4.5, -L / 2 - 0.2, Math.PI / 2, 0, 0), dark ? 0 : 0.1);
    p.add(box(2 * X, 2.6, 0.6), frame, tf(0, Y + 1.3, L / 2 + 0.1));
    // Decke: hängt seitlich herab (außerhalb der Straße), Kissen
    p.add(box(2 * X + 1.0, 0.4, L * 0.7), dark ? B.blue : A.blue, tf(0, Y + 2.45, L * 0.12));
    for (const sx of [-1, 1]) p.add(box(0.4, 4.2, L * 0.7), dark ? B.blue : A.blue, tf(sx * (X + 0.5), Y + 0.4, L * 0.12));
    p.add(box(2 * X + 1.05, 0.42, 1.0), dark ? B.red : A.yellow, tf(0, Y + 2.46, L * 0.12 - L * 0.25));
    for (const sx of [-4.5, 4.5]) p.add(sph(2.2, 9, 5), dark ? 0x4a4a6a : A.white, tf(sx, Y + 2.7, -L / 2 + 2.2, 0, 0, 0, 1.4, 0.45, 0.8));
    if (!dark) {
      // Sterne auf der Decke
      for (let i = 0; i < 6; i++) p.add(cyl(0.5, 0.5, 0.45, 5), A.yellow, tf(-8 + i * 3.2, Y + 2.5, L * 0.12 + ((i % 2) - 0.5) * 3));
    } else {
      // Unterm Bett: viele Augenpaare im Dunkel, Klauen an der Bettkante, Tentakel an den Seiten
      for (let i = 0; i < 7; i++) glowEyes(p, -9 + i * 3, Y - 0.25 - (i % 2) * 0.2, -L / 2 + 2 + (i % 3) * 2.5, 1.6, i % 3 ? B.eye : B.eyeG);
      for (let i = 0; i < 9; i++) {
        const x = -10 + i * 2.5;
        const tip = Math.abs(x) < 5 ? 0.2 : 0.9;
        p.add(cone(0.18, tip + 0.3, 4), B.tooth, tf(x, Y - tip * 0.5 + 0.05, L / 2 + 0.45, Math.PI, 0, 0), 0.15);
      }
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
          const t = k / 4;
          p.add(sph(0.7 - t * 0.35, 6, 4), 0x2e5a3a, tf(sx * (X + 0.8 + t * 2.2), Y - 0.6 - t * 6.5, -L / 2 + 3 + Math.sin(t * 4) * 1.2), 0, 0.5);
        }
        p.add(cyl(3.5, 3.5, 0.05, 12), B.slime, tf(sx * (X + 3), 0.03, -L / 2 + 3), 0.6);
      }
    }
  }
}

/** Bogen aus Riesen-Bauklötzen über der Straße ↔ verrutscht, Augen in den Fugen, Schleim tropft. */
function blockArch(b: SkinBuilder, z: number): void {
  const S = 2.3;
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, 0, z, 0, 1, dim);
    const dark = dim === 1;
    let ci = 0;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) letterBlock(p, sx * 6.6 + (dark ? Math.sin(i * 2 + sx) * 0.2 : 0), i * S, 0, S, ci++, dark ? (i - 1.5) * 0.08 * sx : 0, dark);
    }
    // Sturz: Klötze von x −7.8 bis 7.8 auf Höhe 4 S (> 8 m)
    for (let i = 0; i < 7; i++) letterBlock(p, -6.9 + i * S, 4 * S, 0, S, ci++, dark ? (i % 3 - 1) * 0.06 : 0, dark);
    // Dach-Dreieck und Ball obenauf
    p.add(cyl(S * 1.6, S * 1.6, S, 3), dark ? B.red : A.red, tf(0, 5 * S + S * 0.75, 0, Math.PI / 2, 0, Math.PI / 2));
    p.add(sph(1.1, 10, 7), dark ? B.blue : A.blue, tf(0, 5 * S + S * 1.9, 0));
    if (dark) {
      for (let i = 0; i < 6; i++) p.add(box(0.18, 0.4 + (i % 3) * 0.3, 0.18), B.slime, tf(-6 + i * 2.4, 4 * S - 0.25 - (i % 3) * 0.15, S * 0.4), 0.9);
      for (let i = 0; i < 3; i++) glowEyes(p, -4 + i * 4, 4 * S + S * 0.5, S * 0.52, 1.1, i === 1 ? B.eyeG : B.eye);
    } else {
      for (let i = 0; i < 2; i++) p.add(sph(0.6, 8, 5), TOYS[i + 3], tf(-3 + i * 6, 5 * S + 0.6, 0));
    }
  }
}

/** Kugelbahn-Turm mit Brücke über die Straße: Murmeln kreisen im Takt ↔ Schleim läuft die Bahn herab. */
function marbleTower(b: SkinBuilder, z: number, side: number): void {
  const x = side * 11;
  const H = 18;
  for (const dim of [0, 1] as const) {
    const p = at(b, x, 0, z, 0, 1, dim);
    const dark = dim === 1;
    p.add(cyl(0.6, 0.8, H, 8), dark ? B.wood : A.wood, tf(0, H / 2, 0));
    p.add(cyl(2.6, 2.8, 0.8, 12), dark ? B.woodDark : A.woodDark, tf(0, 0.4, 0));
    const turns = 2.5;
    const n = 26;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const ang = t * turns * Math.PI * 2;
      const y = 2 + t * (H - 4);
      const col = dark ? (i % 5 === 2 ? B.blue : B.woodDark) : TOYS[i % 6];
      p.add(box(1.5, 0.15, 1.2), col, tf(Math.cos(ang) * 2.4, y, Math.sin(ang) * 2.4, 0, -ang, 0.2));
      if (dark && i % 2 === 0) p.add(box(0.8, 0.1, 0.7), B.slime, tf(Math.cos(ang) * 2.4, y + 0.1, Math.sin(ang) * 2.4, 0, -ang, 0.2), 0.85);
    }
    // Brücke: Röhre quer über die Straße auf 10 m zu einem Mast auf der anderen Seite
    const bridgeY = 10.5;
    p.add(cyl(0.55, 0.55, 22, 8), dark ? 0x2a3050 : 0xa8e0ff, tf(-side * 11, bridgeY, 0, 0, 0, Math.PI / 2), dark ? 0 : 0.2);
    p.add(cyl(0.4, 0.5, bridgeY, 6), dark ? B.wood : A.wood, tf(-side * 22, bridgeY / 2, 0));
    for (let i = 0; i < 4; i++) p.add(torus(0.6, 0.1, 3, 10), dark ? B.woodDark : A.yellow, tf(-side * (3 + i * 5), bridgeY, 0, 0, Math.PI / 2, 0));
    if (!dark) {
      // Murmelring: eine Geometrie um die Turmachse → dreht als Ganzes
      const ms: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const g = sph(0.5, 8, 6);
        g.translate(Math.cos(ang) * 2.4, 4 + k * 2.2, Math.sin(ang) * 2.4);
        ms.push(g);
      }
      const ring = mergeGeometries(ms)!;
      ms.forEach((g) => g.dispose());
      p.spin(ring, 0x7fd8ff, tf(0, 0, 0), 0, 0, 1, 0.8);
      for (let k = 0; k < 4; k++) p.add(sph(0.38, 7, 5), TOYS[k], tf(-side * (5 + k * 4.5), bridgeY, 0), 0.5, 0, 0);
      p.add(sph(1.0, 10, 7), A.red, tf(0, H + 1, 0));
    } else {
      p.add(sph(1.0, 10, 7), B.red, tf(0, H + 1, 0));
      glowEyes(p, 0, H + 1.1, 0.85, 1.1, B.eyeG);
      for (let i = 0; i < 5; i++) p.add(box(0.15, 0.6 + (i % 2) * 0.5, 0.15), B.slime, tf(-side * (4 + i * 3.6), bridgeY - 0.9, 0), 0.9);
      p.add(cyl(2.2, 2.2, 0.05, 10), B.slime, tf(0, 0.85, 0), 0.6);
    }
  }
}

/** Riesen-Teddy sitzt am Straßenrand ↔ Monster-Teddy: Knopfauge glüht, Zähne, Klauen, Füllung quillt. */
function giantTeddy(b: SkinBuilder, z: number, side: number): void {
  const x = side * 12.5;
  const ry = side > 0 ? -Math.PI / 2 : Math.PI / 2; // schaut zur Straße (+z lokal → −side·x)
  for (const dim of [0, 1] as const) {
    const p = at(b, x, 0, z, ry, 1.15, dim);
    const dark = dim === 1;
    const fur = dark ? B.fur : A.fur;
    const light = dark ? B.furDark : A.furLight;
    p.add(sph(4.2, 12, 9), fur, tf(0, 4.4, 0, 0, 0, 0, 1, 1.1, 0.9));
    p.add(sph(2.8, 10, 7), light, tf(0, 4.0, 2.4, 0, 0, 0, 1, 1.1, 0.5));
    // Beine nach vorn, Fußsohlen
    for (const sx of [-1, 1]) {
      p.add(sph(1.6, 9, 6), fur, tf(sx * 2.4, 1.5, 3.2, 0, 0, 0, 1, 0.9, 1.5));
      p.add(cyl(1.1, 1.1, 0.3, 10), light, tf(sx * 2.4, 1.5, 5.4, Math.PI / 2, 0, 0));
      p.add(sph(1.2, 8, 6), fur, tf(sx * 4.3, 5.2, 0.8, 0, 0, sx * 0.6, 1, 2.0, 1));
    }
    // Kopf
    p.add(sph(3.0, 12, 8), fur, tf(0, 10.2, 0.3));
    for (const sx of [-1, 1]) {
      p.add(sph(1.1, 8, 6), fur, tf(sx * 2.4, 12.6, 0, 0, 0, 0, 1, 1, 0.5));
      p.add(sph(0.65, 7, 5), light, tf(sx * 2.4, 12.6, 0.35, 0, 0, 0, 1, 1, 0.4));
    }
    p.add(sph(1.3, 10, 7), light, tf(0, 9.4, 2.8, 0, 0, 0, 1, 0.8, 0.8));
    p.add(sph(0.45, 7, 5), dark ? 0x0a0812 : A.black, tf(0, 9.9, 3.8));
    if (!dark) {
      for (const sx of [-1, 1]) p.add(sph(0.38, 7, 5), A.black, tf(sx * 1.1, 10.9, 2.75));
      // Schleife
      for (const sx of [-1, 1]) p.add(cone(0.9, 1.8, 6), A.red, tf(sx * 0.9, 7.6, 2.9, 0, 0, sx * Math.PI / 2));
      p.add(sph(0.5, 7, 5), A.red, tf(0, 7.6, 3.0));
      p.add(box(0.8, 0.8, 0.12), A.yellow, tf(-1.8, 5.0, 3.6, 0, 0, 0.3));
    } else {
      // ein Knopfauge glüht grün, das andere ist ein roter Schlitz; Naht, Zähne, Klauen, Füllung
      p.add(cyl(0.55, 0.55, 0.2, 8), B.eyeG, tf(-1.1, 10.9, 2.8, Math.PI / 2 - 0.3, 0, 0), 1);
      p.add(box(0.9, 0.18, 0.2), D, tf(1.1, 10.9, 2.75, 0, 0.3, -0.25), 1);
      for (let i = 0; i < 5; i++) p.add(box(0.1, 0.6, 0.1), B.tooth, tf(-1.2 + i * 0.6, 11.6 - Math.abs(i - 2) * 0.1, 2.7, 0.3, 0, 0.6), 0.1);
      teeth(p, 2.2, 8.9, 3.25, 7, 0.45);
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) p.add(cone(0.12, 0.7, 4), B.tooth, tf(sx * 4.8 + (k - 1) * 0.25 * sx, 3.0, 1.4 + k * 0.2, 0.3, 0, sx * 0.2), 0.1);
      for (let i = 0; i < 5; i++) p.add(sph(0.55, 6, 4), B.stuffing, tf(1.5 + (i % 2) * 0.5, 3.5 + i * 0.5, 3.0), 0.15, 0.3);
    }
  }
}

/** Dreiecks-Budget pro Kulissen-Block. */
const BUDGET = 11000;

export function buildToyScenery(seed: number, L: number): THREE.BufferGeometry {
  DETAIL = 0.65;
  const b = new SkinBuilder();
  const r = rng(seed * 6271 + 97);
  const heroSide = seed % 2 ? 1 : -1;
  const hz = -L * 0.2;
  const hero = seed % 4;
  if (hero === 1) bedBridge(b, hz);
  else if (hero === 2) blockArch(b, hz);
  else if (hero === 3) marbleTower(b, hz, heroSide);
  else giantTeddy(b, hz, heroSide);
  // Platz fürs Wahrzeichen: nahe Reihe (Bogen-Pfeiler, Teddy, Turm), hintere Reihe (Bettbeine, Teddy, Turm)
  const sideHero = (side: number, z: number, d: number): boolean => (hero === 0 || hero === 3) && side === heroSide && Math.abs(z - hz) < d;
  const nearBlocked = (side: number, z: number): boolean => (hero === 2 && Math.abs(z - hz) < 4) || sideHero(side, z, 8);
  const farBlocked = (side: number, z: number): boolean => (hero === 1 && Math.abs(z - hz) < 10) || sideHero(side, z, 10);

  for (const side of [-1, 1]) {
    // Fußboden: Dielen ↔ dunkle Dielen mit Mondstreifen; Bahn-Leitplanke rot-weiß ↔ dunkel mit Schleimkante
    b.add(box(24, 0.5, L), { color: A.floor, dim: 0 }, tf(side * 15.9, -0.27, 0));
    b.add(box(24, 0.5, L), { color: B.floor, dim: 1 }, tf(side * 15.9, -0.27, 0));
    for (let i = 0; i < 6; i++) {
      const lx = side * (5.2 + i * 2.6);
      b.add(box(0.08, 0.02, L), { color: A.floorLine, dim: 0 }, tf(lx, 0.0, 0));
      b.add(box(0.08, 0.02, L), { color: B.floorLine, dim: 1 }, tf(lx, 0.0, 0));
    }
    for (let z = -L / 2 + 1; z < L / 2; z += 2) {
      const red = Math.round((z + L) / 2) % 2 === 0;
      b.add(box(0.3, 0.35, 2), { color: red ? A.red : A.white, dim: 0 }, tf(side * 4.1, 0.1, z + 0.0));
    }
    b.add(box(0.3, 0.35, L), { color: B.woodDark, dim: 1 }, tf(side * 4.1, 0.1, 0));
    b.add(box(0.32, 0.06, L), { color: B.slime, dim: 1, glow: 0.3 }, tf(side * 4.1, 0.3, 0));
    // Mondstrahlen auf dem Boden (B)
    if (r() < 0.6) b.add(box(3.5, 0.02, 9), { color: B.moon, dim: 1, glow: 0.35 }, tf(side * (8 + r() * 4), 0.03, (r() - 0.5) * L * 0.6, 0, 0.5, 0));

    // Nahe Spielsachen
    for (let z = -L / 2 + 2 + r() * 3; z < L / 2 - 1; z += 5.5 + r() * 4.5) {
      if (nearBlocked(side, z)) continue;
      const x = side * (5.6 + r() * 1.6);
      const k = r();
      if (k < 0.24) blockPile(b, x + side * 0.4, z, r);
      else if (k < 0.42) crayon(b, x + side * 0.5, z, r);
      else if (k < 0.6) spinTop(b, x, z, r);
      else if (k < 0.76) ball(b, x, z, r);
      else toyCar(b, x, z, side, r);
      if (r() < 0.3) slime(at(b, 0, 0, 0, 0, 1, 1), x - side * 0.6, z + 1.5, 0.5 + r() * 0.4, r);
    }

    // Hintere Reihe: Bücher, Schaukelpferd, Ringe, Kiste
    let horse = false;
    let n = 0;
    for (let z = -L / 2 + 3 + r() * 2; z < L / 2 - 2; z += 7.5 + r() * 4) {
      if (b.triangleCount > BUDGET * (side < 0 ? 0.6 : 0.88)) break;
      if (farBlocked(side, z)) continue;
      const k = (n + (side > 0 ? 2 : 0) + seed) % 4;
      n++;
      const x = side * (10 + r() * 2.5);
      if (k === 0 && !horse) {
        horse = true;
        const s = 1.5 + r() * 0.5;
        rockingHorse(b, x, z, s, 0);
        rockingHorse(b, x, z, s, 1);
      } else if (k === 1) books(b, x, z, r);
      else if (k === 2) ringStack(b, x, z, r);
      else toyChest(b, x, z, side, r);
    }

    // Weit hinten: Möbelbeine (Tisch/Stuhl)
    if (r() < 0.7 && b.triangleCount < BUDGET * 0.85) furnitureLegs(b, side * (19 + r() * 4), (r() - 0.5) * L * 0.5, side, 9 + r() * 5, r);
  }
  // Schwebende Glitzer der anderen Dimension
  for (let i = 0; i < 3; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const x = side * (7 + r() * 9);
    const y = 3 + r() * 5;
    const z = (r() - 0.5) * L;
    b.add(new THREE.OctahedronGeometry(0.4 + r() * 0.3, 0), { color: B.slime, glow: 1, dim: 0, sway: 1 }, tf(x, y, z));
    b.add(new THREE.OctahedronGeometry(0.4 + r() * 0.3, 0), { color: A.yellow, glow: 1, dim: 1, sway: 1 }, tf(x, y, z));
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

export function buildToyObstacles(o: { width: number; lowHeight: number; wallHeight: number; riftHeight: number; marbleRadius?: number }): ObstacleSkins {
  DETAIL = 1;
  const W = o.width;

  // --- low 0: drei Bauklötze ↔ dunkle Klötze, der mittlere hat Augen ---
  const low0 = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(low0, 0, 0, 0, 0, 1, dim, OL);
    for (let i = 0; i < 3; i++) letterBlock(p, -0.62 + i * 0.62, 0, 0, 0.52, i * 2, (i - 1) * 0.12, dim === 1);
    if (dim === 1) eyes(p, 0.3, 0.28, 0.5);
  }
  dangerBar(low0, W, 0.02, 0.32, 6);

  // --- low 1: liegender Wachsmalstift ↔ zerbrochener Stift im Schleim ---
  const low1 = new SkinBuilder();
  {
    const a = at(low1, 0, 0, 0, 0, 1, 0, OL);
    a.add(cyl(0.24, 0.24, W * 0.85, 10), A.purple, tf(-0.1, 0.26, 0, 0, 0, Math.PI / 2));
    a.add(cyl(0.25, 0.25, W * 0.45, 10), A.white, tf(-0.15, 0.26, 0, 0, 0, Math.PI / 2));
    a.add(cone(0.24, 0.4, 10), A.purple, tf(W * 0.425 + 0.1, 0.26, 0, 0, 0, -Math.PI / 2));
    const g = at(low1, 0, 0, 0, 0, 1, 1, OL);
    g.add(cyl(0.24, 0.24, W * 0.45, 10), B.blue, tf(-0.45, 0.26, 0, 0, 0, Math.PI / 2 + 0.1));
    g.add(cyl(0.24, 0.24, W * 0.4, 10), B.blue, tf(0.5, 0.26, 0.05, 0, 0.3, Math.PI / 2 - 0.15));
    g.add(cyl(0.7, 0.8, 0.04, 10), B.slime, tf(0.05, 0.02, 0.1), 0.8, 0, 0);
    g.add(sph(0.16, 6, 4), B.slime, tf(0.05, 0.3, 0.05), 0.9, 0.5, 0);
  }
  dangerBar(low1, W, 0.02, 0.32, 6);

  // --- low 2: Spielzeugauto quer ↔ Auto-Monster mit Zähnen ---
  const low2 = new SkinBuilder();
  {
    const a = at(low2, 0, 0, 0, Math.PI / 2, 1, 0, OL);
    a.add(box(0.7, 0.32, 1.7), A.red, tf(0, 0.3, 0));
    a.add(box(0.6, 0.26, 0.8), A.red, tf(0, 0.55, -0.1));
    a.add(box(0.62, 0.18, 0.66), 0xbfe8ff, tf(0, 0.56, -0.1), 0.15);
    for (const sx of [-0.36, 0.36]) for (const sz of [-0.55, 0.55]) a.add(cyl(0.17, 0.17, 0.12, 10), A.black, tf(sx, 0.17, sz, 0, 0, Math.PI / 2));
    a.add(box(0.72, 0.06, 0.3), A.yellow, tf(0, 0.47, 0.6));
    const g = at(low2, 0, 0, 0, Math.PI / 2, 1, 1, OL);
    g.add(box(0.7, 0.32, 1.7), B.red, tf(0, 0.3, 0));
    g.add(box(0.6, 0.26, 0.8), B.red, tf(0, 0.55, -0.1));
    for (const sx of [-0.36, 0.36]) for (const sz of [-0.55, 0.55]) g.add(cyl(0.17, 0.17, 0.12, 10), B.floorLine, tf(sx, 0.17, sz, 0, 0, Math.PI / 2));
    for (const sz of [-1, 1]) g.add(sph(0.08, 6, 4), D, tf(0.36, 0.45, sz * 0.25), 1, 0, 0);
    for (let i = 0; i < 6; i++) g.add(cone(0.05, 0.12, 4), B.tooth, tf(0.36, 0.22, -0.5 + i * 0.2, 0, 0, Math.PI), 0.1, 0, 0);
  }
  dangerBar(low2, W, 0.02, 0.32, 6);

  // --- low 3: Dominosteine ↔ Staubmäuse mit Augen ---
  const low3 = new SkinBuilder();
  {
    const a = at(low3, 0, 0, 0, 0, 1, 0, OL);
    for (let i = 0; i < 4; i++) {
      const x = -0.69 + i * 0.46;
      a.add(box(0.36, 0.56, 0.14), A.white, tf(x, 0.28, (i % 2) * 0.08, 0.06 * (i - 1.5), 0, 0));
      a.add(box(0.3, 0.025, 0.15), A.black, tf(x, 0.28, (i % 2) * 0.08));
      for (let k = 0; k < 1 + (i % 3); k++) a.add(cyl(0.035, 0.035, 0.16, 6), A.black, tf(x - 0.08 + k * 0.08, 0.42, (i % 2) * 0.08, Math.PI / 2, 0, 0));
    }
    const g = at(low3, 0, 0, 0, 0, 1, 1, OL);
    const r = rng(17);
    for (let i = 0; i < 3; i++) {
      const x = -0.6 + i * 0.6;
      for (let k = 0; k < 4; k++) g.add(sph(0.22, 6, 4), B.dust, tf(x + (r() - 0.5) * 0.2, 0.24 + (r() - 0.5) * 0.12, (r() - 0.5) * 0.2), 0, 0.4);
      for (const sx of [-1, 1]) g.add(sph(0.05, 5, 4), B.eye, tf(x + sx * 0.08, 0.32, 0.22), 1, 0, 0);
    }
  }
  dangerBar(low3, W, 0.02, 0.32, 6);

  // --- wall 0: Klotz-Turm ↔ dunkler Turm mit Augen und Schleim ---
  const wall0 = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(wall0, 0, 0, 0, 0, 1, dim, OL);
    const dark = dim === 1;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) letterBlock(p, -0.45 + i * 0.9 + (j === 1 ? 0.04 : 0), j * 0.9, 0, 0.88, i + j * 2, dark ? (i - 0.5) * 0.1 : 0, dark);
    eyes(p, 1.9, 0.46, 0.9);
    if (dark) for (let i = 0; i < 3; i++) p.add(box(0.1, 0.5 + i * 0.2, 0.1), B.slime, tf(-0.5 + i * 0.5, 2.5 - i * 0.1, 0.46), 0.9, 0, 0);
    spikes(p, 1.6, 2.7, 4, 0.34);
  }

  // --- wall 1: Springteufel-Kiste ↔ Monster springt heraus ---
  const wall1 = new SkinBuilder();
  {
    const a = at(wall1, 0, 0, 0, 0, 1, 0, OL);
    a.add(box(1.7, 1.5, 0.9), A.blue, tf(0, 0.75, 0));
    for (const y of [0.15, 1.38]) a.add(box(1.74, 0.12, 0.94), A.yellow, tf(0, y, 0));
    a.add(cyl(0.3, 0.3, 0.06, 5), A.yellow, tf(0, 0.75, 0.46, Math.PI / 2, 0, 0));
    a.add(cyl(0.05, 0.05, 0.4, 6), A.woodDark, tf(0.9, 0.8, 0, 0, 0, Math.PI / 2));
    a.add(box(0.06, 0.4, 0.08), A.red, tf(1.1, 0.95, 0));
    for (let i = 0; i < 4; i++) a.add(torus(0.28, 0.06, 4, 10), A.white, tf(0, 1.6 + i * 0.2, 0, Math.PI / 2, 0, 0));
    a.add(sph(0.55, 12, 8), A.yellow, tf(0, 2.55, 0));
    a.add(sph(0.14, 6, 4), A.red, tf(0, 2.5, 0.53));
    eyes(a, 2.7, 0.5, 0.65);
    a.add(cone(0.5, 0.7, 6), A.red, tf(0, 3.2, 0, 0, 0, 0.2));
    spikes(a, 1.5, 1.5, 3, 0.3);
    const g = at(wall1, 0, 0, 0, 0, 1, 1, OL);
    g.add(box(1.7, 1.5, 0.9), B.blue, tf(0, 0.75, 0));
    for (const y of [0.15, 1.38]) g.add(box(1.74, 0.12, 0.94), B.yellow, tf(0, y, 0));
    g.add(cyl(0.22, 0.32, 0.8, 8), 0x2e5a3a, tf(0, 1.9, 0));
    g.add(sph(0.7, 12, 8), 0x3e7a4a, tf(0, 2.6, 0, 0, 0, 0, 1.1, 0.9, 0.9));
    eyes(g, 2.75, 0.62, 0.75);
    teeth(g, 0.9, 2.4, 0.6, 6, 0.2);
    for (const sx of [-1, 1]) g.add(cone(0.1, 0.6, 4), B.tooth, tf(sx * 0.95, 1.8, 0.2, 0, 0, sx * -0.5), 0.1, 0, 0);
    spikes(g, 1.5, 1.5, 3, 0.3);
  }

  // --- wall 2: Riesen-Buch steht hochkant ↔ Zauberbuch mit Auge und Ketten ---
  const wall2 = new SkinBuilder();
  {
    const a = at(wall2, 0, 0, 0, 0, 1, 0, OL);
    a.add(box(1.8, 2.7, 0.55), A.green, tf(0, 1.35, 0));
    a.add(box(1.7, 2.6, 0.5), A.white, tf(0.06, 1.35, 0));
    a.add(box(1.82, 2.72, 0.06), A.green, tf(0, 1.36, 0.27));
    a.add(cyl(0.35, 0.35, 0.05, 5), A.yellow, tf(0, 1.8, 0.31, Math.PI / 2, 0, 0));
    a.add(box(1.2, 0.18, 0.05), A.yellow, tf(0, 1.0, 0.31));
    eyes(a, 2.2, 0.32, 0.7);
    spikes(a, 1.6, 2.72, 4, 0.3);
    const g = at(wall2, 0, 0, 0, 0, 1, 1, OL);
    g.add(box(1.8, 2.7, 0.55), B.red, tf(0, 1.35, 0));
    g.add(box(1.82, 2.72, 0.06), B.red, tf(0, 1.36, 0.27));
    g.add(sph(0.42, 10, 7), B.eye, tf(0, 1.6, 0.3, 0, 0, 0, 1, 1, 0.35), 0.8, 0, 0);
    g.add(sph(0.16, 7, 5), D, tf(0, 1.6, 0.44), 1, 0, 0);
    for (const t of [-0.6, 0.6]) g.add(box(2.0, 0.1, 0.1), 0x8a8aa0, tf(0, 1.35 + t, 0.32, 0, 0, t * 0.6));
    eyes(g, 2.35, 0.32, 0.6);
    spikes(g, 1.6, 2.72, 4, 0.3);
  }

  // --- mover: Aufzieh-Teddy ↔ Zombie-Teddy ---
  const mover = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(mover, 0, 0, 0, 0, 1, dim, OL);
    const dark = dim === 1;
    const fur = dark ? B.fur : A.fur;
    const light = dark ? B.furDark : A.furLight;
    for (const sx of [-0.4, 0.4]) p.add(sph(0.38, 8, 6), fur, tf(sx, 0.35, 0.1, 0, 0, 0, 1, 1, 1.2));
    p.add(sph(0.8, 12, 8), fur, tf(0, 1.3, 0, 0, 0, 0, 1, 1.1, 0.85));
    p.add(sph(0.55, 10, 6), light, tf(0, 1.25, 0.4, 0, 0, 0, 1, 1.1, 0.5));
    for (const sx of [-1, 1]) p.add(sph(0.3, 8, 5), fur, tf(sx * 0.85, 1.55, 0.2, 0, 0, sx * 0.5, 1, 1.8, 1));
    p.add(sph(0.65, 12, 8), fur, tf(0, 2.45, 0));
    for (const sx of [-1, 1]) p.add(sph(0.25, 7, 5), fur, tf(sx * 0.5, 2.95, 0));
    p.add(sph(0.28, 8, 5), light, tf(0, 2.3, 0.55, 0, 0, 0, 1, 0.8, 0.7));
    eyes(p, 2.6, 0.6, 0.7);
    // Aufziehschlüssel hinten (tickt)
    p.add(cyl(0.05, 0.05, 0.4, 6), dark ? 0x6a6a80 : A.yellow, tf(0, 1.4, -0.85, Math.PI / 2, 0, 0));
    p.add(box(0.6, 0.22, 0.06), dark ? 0x6a6a80 : A.yellow, tf(0, 1.4, -1.05), 0, 2);
    if (dark) {
      teeth(p, 0.45, 2.2, 0.66, 5, 0.12);
      for (let i = 0; i < 3; i++) p.add(sph(0.14, 5, 4), B.stuffing, tf(0.3 + i * 0.1, 1.5 + i * 0.12, 0.62), 0.1, 0, 0);
    } else p.add(cone(0.35, 0.3, 6), A.red, tf(0, 1.95, 0.5, Math.PI / 2, 0, 0));
    spikes(p, 1.0, 3.05, 3, 0.32);
  }

  // --- riftwall: Bogen aus Klötzen (Membran bleibt eigenes Mesh) ---
  const rift = new SkinBuilder();
  const RW = 7.6;
  const RH = o.riftHeight;
  for (const dim of [0, 1] as const) {
    const p = at(rift, 0, 0, 0, 0, 1, dim, OL);
    const dark = dim === 1;
    const S = 0.84;
    let ci = 0;
    for (const sx of [-1, 1]) for (let j = 0; j < 5; j++) letterBlock(p, (sx * RW) / 2, j * S, 0, S, ci++, 0, dark);
    for (let i = 0; i < 10; i++) letterBlock(p, -RW / 2 + 0.2 + i * S, RH, 0, S, ci++, 0, dark);
    if (dark) for (let i = 0; i < 6; i++) p.add(box(0.12, 0.4 + (i % 2) * 0.3, 0.12), B.slime, tf(-3 + i * 1.2, RH - 0.2 - (i % 2) * 0.15, 0.3), 0.9, 0, 0);
    spikes(p, RW - 0.6, RH + S, 9, 0.4);
  }

  // --- tentacle: Holzschlange quer ↔ Schleim-Tentakel mit Saugnäpfen ---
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
        v.add(cyl(s * 0.5, s * 0.5, 0.42, 8), TOYS[i % 6], tf(x, y + s * 0.5, 0, 0, 0, Math.PI / 2));
      } else {
        v.add(sph(s * 0.55, 8, 6), 0x2e7a3a, tf(x, y + s * 0.5, 0, 0, 0, 0, 1.3, 1, 1));
        v.add(cyl(s * 0.18, s * 0.18, 0.05, 6), 0xbfe8a0, tf(x, y + s * 0.5, s * 0.5, Math.PI / 2, 0, 0), 0.4, 0, 0);
      }
      if (i < n - 1) v.add(cone(s * 0.18, s * 0.36, 4), D, tf(x, y + s * 1.05, 0, 0, Math.PI / 4, 0), 1, 0, 0);
    }
    v.add(sph(0.26, 8, 6), dim === 0 ? A.green : 0x3e9a4a, tf(1.35, 0.7, 0));
    v.add(sph(0.07, 5, 4), D, tf(1.42, 0.78, 0.2), 1, 0, 0);
  }

  const lowV = [low0.build(), low1.build(), low2.build(), low3.build()];
  const wallV = [wall0.build(), wall1.build(), wall2.build()];
  return { low: lowV[0], wall: wallV[0], lowVariants: lowV, wallVariants: wallV, mover: mover.build(), riftFrame: rift.build(), ...buildExtras('toy'), tentacle: tent.build(), marble: giantMarble(o.marbleRadius ?? 1.05) };
}

/** Riesen-Flummi (A): bunte Wirbel-Bänder, roter Gefahrenring ↔ Monster-Auge (B): Adern, grüne Iris schaut nach +z. */
function giantMarble(R: number): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const a = at(b, 0, 0, 0, 0, 1, 0, OL);
  a.add(sph(R, 18, 12), A.pink, tf(0, 0, 0));
  const bands = [A.yellow, A.blue, A.green, A.white];
  bands.forEach((c, i) => a.add(torus(R * 1.0, R * 0.09, 5, 24), c, tf(0, 0, 0, i * 0.8, i * 1.3, 0.4 + i * 0.5), 0.15, 0, 0));
  a.add(torus(R * 1.02, R * 0.06, 4, 28), D, tf(0, 0, 0, Math.PI / 2, 0, 0), 1, 0, 0);
  // Glanzpunkt
  a.add(sph(R * 0.22, 8, 6), 0xffffff, tf(-R * 0.45, R * 0.5, R * 0.6, 0, 0, 0, 1, 0.7, 0.4), 0.8, 0, 0);
  const g = at(b, 0, 0, 0, 0, 1, 1, OL);
  g.add(sph(R, 18, 12), 0xf2ecdc, tf(0, 0, 0));
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    g.add(box(0.05, R * 0.9, 0.05), 0xc03040, tf(Math.cos(ang) * R * 0.62, Math.sin(ang) * R * 0.62, R * 0.72, -Math.sin(ang) * 0.7, Math.cos(ang) * 0.7, ang + Math.PI / 2), 0.2, 0, 0);
  }
  g.add(cyl(R * 0.5, R * 0.5, 0.1, 20), B.slime, tf(0, 0, R * 0.88, Math.PI / 2, 0, 0), 1, 0, 0);
  g.add(torus(R * 0.5, R * 0.05, 4, 20), D, tf(0, 0, R * 0.92), 1, 0, 0);
  g.add(box(R * 0.14, R * 0.7, 0.08), 0x050208, tf(0, 0, R * 0.96), 0, 0, 0);
  g.add(sph(R * 0.12, 6, 4), 0xffffff, tf(R * 0.2, R * 0.2, R * 0.97, 0, 0, 0, 1, 1, 0.3), 1, 0, 0);
  return b.build();
}

// ================= Waggons: Holz-Spielzeugzug ↔ Geisterzug =================

export function buildToyWagons(o: { height: number; carLength: number; rampLength: number }): WagonSkins {
  DETAIL = 1;
  const H = o.height;
  const L = o.carLength;
  const lime = PALETTE.boost;
  const car = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(car, 0, 0, 0, 0, 1, dim, OL);
    const dark = dim === 1;
    p.add(box(1.7, 0.35, L - 0.4), dark ? B.woodDark : A.woodDark, tf(0, 0.4, 0));
    for (const sz of [-L / 2 + 1.6, -L / 6, L / 6, L / 2 - 1.6]) {
      for (const sx of [-0.86, 0.86]) {
        p.add(cyl(0.42, 0.42, 0.18, 12), dark ? B.floorLine : A.red, tf(sx, 0.42, sz, 0, 0, Math.PI / 2));
        p.add(cyl(0.15, 0.15, 0.2, 6), dark ? B.slime : A.yellow, tf(sx * 1.02, 0.42, sz, 0, 0, Math.PI / 2), dark ? 0.8 : 0);
      }
    }
    p.add(box(1.8, H - 0.75, L - 0.6), dark ? 0x2a2a48 : A.blue, tf(0, 0.55 + (H - 0.75) / 2, 0));
    p.add(box(1.84, 0.18, L - 0.55), dark ? B.red : A.yellow, tf(0, 0.7, 0));
    // Dach: helles Holz, Leuchtkanten
    p.add(box(1.92, 0.12, L - 0.4), dark ? 0x4a4a6a : 0xf6e2b8, tf(0, H - 0.06, 0));
    for (const sx of [-0.9, 0.9]) p.add(box(0.06, 0.05, L - 0.5), dark ? B.slime : A.yellow, tf(sx, H + 0.02, 0), 0.9, 0, 0);
    // Fenster: A gelbes Licht, B grünes Glimmen mit Augen
    for (const sx of [-1, 1]) {
      for (let z = -3; z <= 3; z += 2) {
        p.add(box(0.05, 0.55, 0.9), dark ? 0x1a3a1a : 0xbfe8ff, tf(sx * 0.91, 1.35, z * (L / 9)), dark ? 0.4 : 0.3, 0, 0);
        if (dark && z % 4 !== 0) for (const k of [-0.2, 0.2]) p.add(sph(0.07, 5, 4), B.eyeG, tf(sx * 0.94, 1.4, z * (L / 9) + k), 1, 0, 0);
      }
    }
    for (const sz of [-1, 1]) p.add(box(1.6, 0.12, 0.06), D, tf(0, 0.85, sz * (L / 2 - 0.28)), 1, 0, 0);
    if (dark) {
      for (let i = 0; i < 6; i++) p.add(box(0.12, 0.3 + (i % 3) * 0.2, 0.12), B.slime, tf(i % 2 ? 0.93 : -0.93, H - 0.3, -L / 2 + 1.5 + i * (L - 3) / 5), 0.9, 0, 0);
    } else {
      for (let i = 0; i < 3; i++) p.add(cyl(0.3, 0.3, 0.05, 5), A.red, tf(0.92, 1.35, (i - 1) * L * 0.33 + L / 9, 0, 0, Math.PI / 2));
    }
  }
  const ramp = new SkinBuilder();
  const RL = o.rampLength;
  const slope = Math.atan2(H, RL);
  const len = Math.hypot(H, RL);
  ramp.add(wedgeGeo(1.8, H, RL), { color: A.wood, dim: 0, outline: OL });
  ramp.add(wedgeGeo(1.8, H, RL), { color: B.wood, dim: 1, outline: OL });
  for (let i = 0; i < 6; i++) {
    const f = (i + 0.5) / 6;
    ramp.add(box(1.84, 0.05, 0.3), { color: TOYS[i % 3], dim: 0 }, tf(0, H * (1 - f) + 0.01, -RL / 2 + f * RL, slope, 0, 0));
    if (i % 2) ramp.add(cyl(0.3, 0.32, 0.04, 7), { color: B.slime, dim: 1, glow: 0.7 }, tf((i % 4) * 0.3 - 0.4, H * (1 - f) + 0.02, -RL / 2 + f * RL, slope, 0, 0));
  }
  for (const sx of [-0.92, 0.92]) ramp.add(box(0.09, 0.09, len), { color: lime, glow: 1, dim: 2 }, tf(sx, H / 2 + 0.015, 0, slope, 0, 0));
  for (const f of [0.2, 0.5, 0.8]) {
    const z = RL / 2 - f * RL;
    const y = H * f + 0.05;
    for (const sx of [-1, 1]) ramp.add(box(0.6, 0.06, 0.14), { color: lime, glow: 1, dim: 2 }, tf(sx * 0.25, y, z + 0.15, slope, sx * 0.6, 0));
  }
  return { car: car.build(), ramp: ramp.build() };
}

// ================= Horizont: Kinderzimmer-Möbel, Fenster mit Sonne ↔ Mond =================

export function buildToyBackdrop(): THREE.BufferGeometry {
  DETAIL = 1;
  const b = new SkinBuilder();
  const r = rng(733);
  // Möbel-Silhouetten: Schrank, Regal mit Spielzeug, Kommode mit Lampe, Klotz-Türme
  const items: [number, number][] = [[-120, 0], [-85, 1], [-50, 2], [-20, 3], [58, 1], [92, 0], [125, 2]];
  for (const [x, k] of items) {
    const z = k % 2 ? 4 : 0;
    const a = at(b, x, -8, z, 0, 1, 0);
    const g = at(b, x, -8, z, 0, 1, 1);
    if (k === 0) {
      // Kleiderschrank ↔ Tür einen Spalt offen, Augen im Spalt
      a.add(box(26, 52, 3), 0xd8a878, tf(0, 26, 0));
      a.add(box(0.5, 46, 0.4), 0xa87a50, tf(0, 27, 1.6));
      for (const sx of [-2, 2]) a.add(sph(0.8, 6, 4), A.yellow, tf(sx, 27, 1.8));
      g.add(box(26, 52, 3), 0x2a2440, tf(0, 26, 0));
      g.add(box(2.4, 46, 0.4), 0x05040a, tf(0, 27, 1.6));
      g.add(box(12, 46, 0.6), 0x332c4e, tf(-7, 27, 3.5, 0, 0.5, 0));
      for (let i = 0; i < 3; i++) for (const sx of [-0.5, 0.5]) g.add(sph(0.55, 6, 4), i === 1 ? B.eyeG : B.eye, tf(sx, 18 + i * 9, 2.2), 1);
    } else if (k === 1) {
      // Regal mit Spielzeug ↔ dunkel, Spielzeug mit Augen
      a.add(box(22, 40, 3), 0xe0b080, tf(0, 20, 0));
      g.add(box(22, 40, 3), 0x2c2644, tf(0, 20, 0));
      for (let j = 0; j < 3; j++) {
        const y = 8 + j * 12;
        a.add(box(22, 1, 3.4), 0xb88a5a, tf(0, y, 0.4));
        g.add(box(22, 1, 3.4), 0x1e1a30, tf(0, y, 0.4));
        for (let i = 0; i < 3; i++) {
          const ix = -7 + i * 7 + (r() - 0.5) * 2;
          const s = 2.5 + r() * 2;
          const c = TOYS[Math.floor(r() * 6)];
          if ((i + j) % 2) a.add(sph(s, 8, 6), c, tf(ix, y + 0.5 + s, 1.8));
          else a.add(box(s * 1.6, s * 1.6, s * 1.6), c, tf(ix, y + 0.5 + s * 0.8, 1.8, 0, 0.3, 0));
          g.add(box(s * 1.4, s * 1.4, 1), TOYS_B[(i + j) % 6], tf(ix, y + 0.5 + s * 0.7, 1.8));
          if (r() < 0.5) glowEyes(g, ix, y + s, 2.4, 2.2, r() < 0.5 ? B.eye : B.eyeG);
        }
      }
    } else if (k === 2) {
      // Kommode mit Schreibtischlampe ↔ Lampe aus, Schleim läuft die Schubladen herab
      a.add(box(24, 22, 3), 0x9fd0f0, tf(0, 11, 0));
      g.add(box(24, 22, 3), 0x262e50, tf(0, 11, 0));
      for (let j = 0; j < 3; j++) {
        a.add(box(22, 0.6, 0.4), 0x6fa0c8, tf(0, 5 + j * 6.5, 1.6));
        a.add(sph(0.8, 6, 4), A.red, tf(0, 2.5 + j * 6.5, 1.8));
        g.add(box(22, 0.6, 0.4), 0x161c36, tf(0, 5 + j * 6.5, 1.6));
      }
      a.add(cyl(0.6, 0.6, 14, 6), A.red, tf(6, 29, 0, 0, 0, 0.3));
      a.add(cone(4, 4, 10), A.red, tf(3, 37, 0, 0, 0, 0.9));
      a.add(sph(1.6, 8, 6), A.sun, tf(1.8, 35.5, 0), 1);
      g.add(cyl(0.6, 0.6, 14, 6), B.red, tf(6, 29, 0, 0, 0, 0.3));
      g.add(cone(4, 4, 10), B.red, tf(3, 37, 0, 0, 0, 0.9));
      for (let i = 0; i < 4; i++) g.add(box(1.2, 4 + i * 2, 0.4), B.slime, tf(-8 + i * 5, 20 - (2 + i), 1.8), 0.8);
    } else {
      // Klotz-Turm ↔ umgestürzt
      for (let j = 0; j < 5; j++) {
        const s = 7;
        a.add(box(s, s, s), TOYS[j % 6], tf((j % 2) * 1.2, s / 2 + j * s, 0, 0, j * 0.2, 0));
        if (j < 2) g.add(box(s, s, s), TOYS_B[j], tf(j * 1.5, s / 2 + j * s, 0, 0, j * 0.3, 0));
        else g.add(box(s, s, s), TOYS_B[j], tf(8 + j * 7, s / 2, 4, 0, j, 0));
      }
    }
  }
  // Fenster mit Sonne ↔ Mond (Position wie die Strahlen in Backdrop), Vorhänge
  const mx = 24;
  const my = 46;
  const wa = at(b, mx, my - 9, -10, 0, 1, 0);
  const wb = at(b, mx, my - 9, -10, 0, 1, 1);
  for (const [p, frame, pane] of [[wa, 0xffffff, 0xbfe6ff], [wb, 0x3a3a5a, 0x0e1030]] as const) {
    p.add(box(30, 30, 0.4), pane, tf(0, 0, -1), p === wa ? 0.4 : 0.1);
    for (const sx of [-15, 0, 15]) p.add(box(1.2, 31, 1), frame, tf(sx, 0, 0));
    for (const sy of [-15, 0, 15]) p.add(box(31, 1.2, 1), frame, tf(0, sy, 0));
    for (const sx of [-1, 1]) p.add(box(7, 36, 1), p === wa ? A.pink : 0x3a2a4a, tf(sx * 18.5, -1, 1, 0, 0, sx * 0.04));
  }
  wa.add(cyl(6.5, 6.5, 0.5, 20), A.sun, tf(4, 4, -0.5, Math.PI / 2, 0, 0), 1);
  for (let i = 0; i < 3; i++) wa.add(sph(2.6, 8, 5), 0xffffff, tf(-8 + i * 3.5, -7 + (i % 2) * 1.5, -0.4, 0, 0, 0, 1.4, 0.8, 0.5), 0.5);
  wb.add(cyl(6, 6, 0.5, 20), B.moon, tf(4, 4, -0.5, Math.PI / 2, 0, 0), 1);
  wb.add(cyl(5.4, 5.4, 0.5, 20), 0x0e1030, tf(6.5, 6, -0.3, Math.PI / 2, 0, 0));
  for (let i = 0; i < 8; i++) wb.add(sph(0.3, 4, 3), 0xffffff, tf(-12 + r() * 24, -12 + r() * 24, -0.5), 1);
  // Papierflieger ↔ Fledermaus-Schatten
  for (const [x, y, z] of [[-40, 30, 2], [80, 34, 2], [10, 22, 4]] as const) {
    const f = at(b, x, y, z, 0.3, 2.5, 0);
    f.add(cone(1.2, 4, 3), 0xffffff, tf(0, 0, 0, 0, 0, Math.PI / 2, 1, 1, 0.25), 0.3);
    const g = at(b, x, y, z, 0, 2.5, 1);
    for (const sx of [-1, 1]) g.add(box(1.6, 0.15, 0.4), 0x0a0814, tf(sx * 0.8, 0.2, 0, 0, 0, sx * -0.35), 0, 0.4);
    g.add(sph(0.35, 5, 4), 0x0a0814, tf(0, 0, 0));
  }
  return b.build();
}
