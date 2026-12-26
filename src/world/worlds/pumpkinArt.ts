// Kürbis-Nacht (A) und Bonbon-Welt (B): dieselbe Stadt in zwei Dimensionen.
// Jedes Objekt hat an derselben Stelle ein Gegenstück – die Welle verwandelt die Welt Stück für Stück:
//   Kürbis ↔ Gummibonbon · Grabstein ↔ Keks · Laterne ↔ Lolli · toter Baum ↔ Zuckerwatte-Baum
//   Hexenturm ↔ Zuckerstangen-Turm · Kürbishaus ↔ Cupcake-Haus · Tentakel ↔ Gummiwurm
//   Riss-Kristalle zeigen das Licht der jeweils anderen Dimension (das Multiversum leckt durch).
import * as THREE from 'three';
import { PALETTE } from '../../config/palette';
import { SkinBuilder, rng, tf, type SkinDim } from '../../render/skin';
import { buildExtras } from './extras';
import type { ObstacleSkins, WagonSkins } from './WorldConfig';

const D = PALETTE.danger;
const OL = 0.035; // Outline-Dicke für Hindernisse

// --- Farben ---
const A = {
  pumpkin: 0xff7b00,
  pumpkinDark: 0xd85a00,
  stem: 0x4a6b2a,
  face: 0xffc23a,
  stone: 0x4a3d63,
  stoneDark: 0x2c2240,
  wood: 0x2a1a33,
  roof: 0x1c1030,
  tower: 0x33244d,
  window: 0xffb43a,
  tentacle: 0x5e2585,
  sucker: 0xd99cff,
  ground: 0x1d1030,
  groundTop: 0x2a1742,
  mushroom: 0x7dffb0,
  crystal: 0x5ff0ff,
};
const B = {
  gum: [0xff8fc8, 0x8ff0c0, 0xfff07a, 0xb59cff, 0x8fd8ff],
  cookie: 0xe9b06c,
  icing: 0xffffff,
  stick: 0xfff4e0,
  candy: 0xff5f9e,
  cane: 0xff3d6e,
  cotton: [0xffb3e0, 0xa8e6ff, 0xd8b8ff],
  wafer: 0xf2c58a,
  roof: 0xff9ad5,
  cherry: 0xff2050,
  window: 0x6ff0ff,
  jelly: [0x7dff6a, 0xfff36b, 0xff6fb5, 0x6fd8ff],
  ground: 0xf7d2e6,
  groundTop: 0xffe9f4,
  crystal: 0xff9a2e,
  chocolate: 0x7a3f1d,
};

/** Detailgrad: Hindernisse/Fahrzeuge (nah, wenige) runder als die Deko (viele). */
let DETAIL = 1;
const seg = (n: number): number => Math.max(3, Math.round(n * DETAIL));
/** Lange Quader bekommen Zwischenschritte in z, damit sie sich in Kurven mitbiegen. */
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d, 1, 1, d > 4 ? Math.ceil(d / 4) : 1);
const sph = (r: number, ws = 7, hs = 5): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs));
const cyl = (rt: number, rb: number, h: number, s = 7): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, seg(s));
const cone = (r: number, h: number, s = 6): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, s <= 4 ? s : seg(s));
const torus = (r: number, t: number, rs: number, ts: number, arc = Math.PI * 2): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, seg(rs), seg(ts), arc);

/** Gruppen-Transformation: alle lokalen Teile hängen an G. */
class Place {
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

const at = (b: SkinBuilder, x: number, y: number, z: number, ry: number, s: number, dim: SkinDim, outline = 0, sy = s): Place =>
  new Place(b, tf(x, y, z, 0, ry, 0, s, sy, s), dim, outline);

// ================= Dimension A: Kürbis-Nacht =================

/** Kürbis mit geschnitztem Gesicht (Gesicht zeigt nach +z). */
export function pumpkin(p: Place, face = A.face, angry = false): void {
  const lobes: [number, number][] = [[-0.22, 0.12], [0.22, 0.12], [-0.2, -0.14], [0.2, -0.14], [0, 0]];
  lobes.forEach(([x, z], i) => p.add(sph(0.42), i % 2 ? A.pumpkinDark : A.pumpkin, tf(x, 0.4, z, 0, 0, 0, 1, 0.92, 1)));
  p.add(cyl(0.05, 0.08, 0.24, 5), A.stem, tf(0.02, 0.86, 0, 0, 0, 0.25), 0, 0, 0);
  // Augen (Dreiecke), Mund mit Zacken
  for (const sx of [-1, 1]) p.add(cone(0.11, 0.17, 3), face, tf(sx * 0.17, 0.52, 0.5, Math.PI / 2, 0, angry ? sx * 0.5 + Math.PI : Math.PI, 1, 1, 0.3), 1, 0, 0);
  p.add(box(0.42, 0.08, 0.06), face, tf(0, 0.27, 0.49, 0, 0, 0), 1, 0, 0);
  for (const sx of [-0.12, 0.12]) p.add(box(0.07, 0.1, 0.06), face, tf(sx, 0.33, 0.49), 1, 0, 0);
}

function gravestone(p: Place, r: () => number): void {
  p.add(box(0.7, 0.85, 0.18), A.stone, tf(0, 0.42, 0));
  p.add(cyl(0.35, 0.35, 0.18, 10), A.stone, tf(0, 0.85, 0, Math.PI / 2, 0, 0));
  p.add(box(0.9, 0.12, 0.4), A.stoneDark, tf(0, 0.04, 0.05));
  // leuchtende Rune
  p.add(box(0.06, 0.34, 0.04), A.window, tf(0, 0.62, 0.1), 0.9);
  p.add(box(0.24, 0.06, 0.04), A.window, tf(0, 0.68, 0.1), 0.9);
  if (r() < 0.5) p.add(sph(0.12, 6, 4), A.mushroom, tf(0.42, 0.06, 0.1, 0, 0, 0, 1, 0.5, 1), 0.8);
}

function lantern(p: Place): void {
  p.add(cyl(0.05, 0.08, 3.2, 6), A.wood, tf(0, 1.6, 0));
  p.add(box(0.7, 0.06, 0.06), A.wood, tf(0.3, 3.1, 0));
  p.add(box(0.32, 0.42, 0.32), A.wood, tf(0.6, 2.75, 0));
  p.add(box(0.24, 0.32, 0.36), A.window, tf(0.6, 2.75, 0), 1);
  p.add(cone(0.24, 0.2, 4), A.roof, tf(0.6, 3.05, 0, 0, Math.PI / 4, 0));
}

function deadTree(p: Place, r: () => number): void {
  p.add(cyl(0.12, 0.26, 3.2, 6), A.wood, tf(0, 1.6, 0, 0, 0, (r() - 0.5) * 0.2));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r();
    p.add(cyl(0.03, 0.08, 1.5, 5), A.wood, tf(Math.cos(a) * 0.4, 2.4 + i * 0.25, Math.sin(a) * 0.4, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9));
  }
  // Hängende Mini-Laterne
  p.add(sph(0.1, 6, 4), A.window, tf(0.7, 2.6, 0.3), 1);
}

function witchTower(p: Place, r: () => number, h: number): void {
  const rad = 1.2 + r() * 0.6;
  p.add(cyl(rad, rad * 1.15, h, 8), A.tower, tf(0, h / 2, 0, 0, 0, (r() - 0.5) * 0.08));
  p.add(cone(rad * 1.5, h * 0.5, 8), A.roof, tf(0, h + h * 0.22, 0, 0, 0, (r() - 0.5) * 0.35));
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI * 2;
    p.add(box(0.3, 0.5, 0.2), A.window, tf(Math.sin(a) * rad, h * (0.3 + r() * 0.55), Math.cos(a) * rad, 0, a, 0), 1);
  }
  p.add(box(0.05, 1.2, 0.05), A.wood, tf(0, h * 1.45, 0));
  p.add(box(0.6, 0.35, 0.03), D, tf(0.32, h * 1.45 + 0.35, 0), 0.6, 1);
}

function pumpkinHouse(p: Place): void {
  pumpkin(p, A.window);
  p.add(box(0.18, 0.3, 0.06), A.window, tf(0, 0.13, 0.52), 1);
}

/** Tentakel aus dem Abgrund (wackelt). */
function tentacle(p: Place, r: () => number, h: number, jelly = false): void {
  const n = 11;
  const curl = (r() < 0.5 ? -1 : 1) * (1.5 + r());
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = Math.sin(t * Math.PI * 0.9) * curl * (0.4 + t);
    const y = -4 + t * (h + 4);
    const rad = 0.85 * (1 - t) + 0.15;
    const color = jelly ? B.jelly[i % B.jelly.length] : A.tentacle;
    p.add(sph(rad, 6, 4), color, tf(x, y, 0, 0, 0, 0, 1, 1.25, 1), jelly ? 0.25 : 0, t);
    if (!jelly && i % 2 === 1 && i < n - 1) p.add(sph(rad * 0.35, 6, 4), A.sucker, tf(x - Math.sign(curl) * rad * 0.8, y, rad * 0.3), 0.5, t);
  }
}

function crystal(p: Place, color: number, s: number): void {
  p.add(new THREE.OctahedronGeometry(0.6, 0), color, tf(0, 0, 0, 0, 0, 0, s, s * 1.8, s), 1, 0.3);
}

// ================= Dimension B: Bonbon-Welt =================

function gumdrop(p: Place, r: () => number): void {
  const c = B.gum[Math.floor(r() * B.gum.length)];
  p.add(cyl(0.32, 0.5, 0.5, 10), c, tf(0, 0.25, 0), 0.12);
  p.add(sph(0.33, 10, 6), c, tf(0, 0.5, 0, 0, 0, 0, 1, 0.7, 1), 0.12);
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2;
    p.add(box(0.05, 0.05, 0.05), i % 2 ? 0xffffff : B.gum[(i + 2) % 5], tf(Math.cos(a) * 0.38, 0.25 + r() * 0.35, Math.sin(a) * 0.38, r(), r(), r()), 0.3);
  }
}

function cookieStone(p: Place): void {
  p.add(box(0.72, 0.85, 0.2), B.cookie, tf(0, 0.42, 0));
  p.add(cyl(0.36, 0.36, 0.2, 10), B.cookie, tf(0, 0.85, 0, Math.PI / 2, 0, 0));
  p.add(cyl(0.38, 0.38, 0.06, 10), B.icing, tf(0, 0.88, 0.09, Math.PI / 2, 0, 0), 0.2);
  for (const x of [-0.2, 0, 0.2]) p.add(sph(0.06, 6, 4), B.candy, tf(x, 0.5, 0.11), 0.5);
}

function lollipop(p: Place): void {
  p.add(cyl(0.05, 0.05, 2.8, 6), B.stick, tf(0, 1.4, 0));
  p.add(cyl(0.6, 0.6, 0.12, 16), B.candy, tf(0, 3.0, 0, Math.PI / 2, 0, 0), 0.35);
  p.add(cyl(0.4, 0.4, 0.14, 14), 0xffffff, tf(0, 3.0, 0, Math.PI / 2, 0, 0), 0.35);
  p.add(cyl(0.2, 0.2, 0.16, 10), B.candy, tf(0, 3.0, 0, Math.PI / 2, 0, 0), 0.5);
}

function cottonTree(p: Place, r: () => number): void {
  p.add(cyl(0.08, 0.11, 2.4, 6), B.stick, tf(0, 1.2, 0));
  for (let i = 0; i < 3; i++) {
    p.add(sph(0.7 + r() * 0.3, 8, 6), B.cotton[i % 3], tf((r() - 0.5) * 0.8, 2.6 + i * 0.35, (r() - 0.5) * 0.6), 0.15);
  }
}

function caneTower(p: Place, r: () => number, h: number): void {
  const rad = 1.2 + r() * 0.6;
  const seg = 7;
  for (let i = 0; i < seg; i++) p.add(cyl(rad, rad * 1.05, h / seg, 10), i % 2 ? B.cane : 0xffffff, tf(0, (i + 0.5) * (h / seg), 0));
  p.add(cone(rad * 1.4, h * 0.45, 10), B.roof, tf(0, h + h * 0.2, 0), 0.1);
  p.add(sph(0.45, 8, 6), B.cherry, tf(0, h * 1.45, 0), 0.4);
  for (let i = 0; i < 4; i++) {
    const a = r() * Math.PI * 2;
    p.add(sph(0.22, 6, 4), B.window, tf(Math.sin(a) * rad, h * (0.3 + r() * 0.55), Math.cos(a) * rad), 1);
  }
}

function cupcakeHouse(p: Place, r: () => number): void {
  p.add(cyl(0.45, 0.33, 0.45, 10), B.wafer, tf(0, 0.22, 0));
  p.add(sph(0.5, 10, 6), B.gum[Math.floor(r() * 5)], tf(0, 0.5, 0, 0, 0, 0, 1, 0.75, 1), 0.15);
  p.add(sph(0.12, 6, 4), B.cherry, tf(0, 0.92, 0), 0.4);
  p.add(box(0.16, 0.22, 0.06), B.window, tf(0, 0.14, 0.42), 1);
}


// ================= Wahrzeichen (ein großes Bauwerk in Block 1 und 3) =================
// Über der Strecke bleibt alles über 8 m (höchster Sprung ≈ 5,5 m).

/** Spukvilla mit zwei Türmen, Riesen-Kürbis vor der Tür, Fledermäuse ↔ Lebkuchen-Schloss mit Zuckerguss. */
function mansion(b: SkinBuilder, z: number, side: number, r: () => number): void {
  const X = side * 12.5;
  const ry = side < 0 ? 0.45 : -0.45;
  const a = at(b, X, 0, z, ry, 1.2, 0, 0.05);
  const g = at(b, X, 0, z, ry, 1.2, 1, 0.05);
  // Hauptbau + Dach
  a.add(box(9, 8, 6), 0x4a3868, tf(0, 4, 0));
  a.add(cone(7, 4.5, 4), A.roof, tf(0, 10.2, 0, 0, Math.PI / 4, 0, 1, 1, 0.75));
  // Holzbalken (schief) und viele Fenster
  for (let i = 0; i < 3; i++) a.add(box(9.2, 0.3, 0.2), A.wood, tf(0, 1.6 + i * 2.6, 3.05, 0, 0, (i - 1) * 0.04));
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
    if (r() < 0.1) continue;
    a.add(box(1.1, 1.5, 0.1), A.window, tf(-3.3 + i * 2.2, 2.6 + j * 2.8, 3.06), 1);
    a.add(box(0.1, 1.3, 0.12), A.wood, tf(-3.3 + i * 2.2, 2.6 + j * 2.8, 3.1));
  }
  // Türme
  for (const sx of [-1, 1]) {
    const h = sx < 0 ? 15 : 12;
    a.add(cyl(1.8, 2, h, 8), 0x5a4878, tf(sx * 5.4, h / 2, 0.6));
    for (let k = 0; k < 3; k++) a.add(box(0.6, 0.9, 0.1), A.window, tf(sx * 5.4, 3 + k * 3, 2.6), 1);
    a.add(cone(2.6, 5, 8), A.roof, tf(sx * 5.4, h + 2.5, 0.6, 0, 0, sx * 0.12));
    a.add(box(0.7, 1.1, 0.1), A.window, tf(sx * 5.4, h - 2, 2.55), 1);
    a.add(sph(0.3, 6, 4), D, tf(sx * 5.4 + sx * 0.5, h + 5.2, 0.6), 1);
  }
  // Riesen-Kürbis vor der Tür (grinst)
  pumpkin(at(b, X + (side < 0 ? 1 : -1) * 0.5, 0, z + 4.6, ry, 2.6, 0), A.face, true);
  // Fledermäuse um den hohen Turm (flattern)
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const bx = -5.4 + Math.cos(ang) * 3.5;
    const by = 17 + Math.sin(ang * 2) * 1.5;
    const bz = 0.6 + Math.sin(ang) * 3.5;
    for (const sx of [-1, 1]) a.add(cone(0.35, 0.9, 3), 0x1a0a24, tf(bx + sx * 0.4, by, bz, 0, 0, sx * (Math.PI / 2 + 0.3)), 0, 1, 0);
    a.add(sph(0.08, 4, 3), D, tf(bx, by + 0.1, bz + 0.15), 1, 1, 0);
  }
  // B: Lebkuchen-Schloss – gleiche Form, Zuckerguss-Kanten, Bonbon-Fenster, Lolli-Türme
  g.add(box(9, 8, 6), B.wafer, tf(0, 4, 0));
  g.add(cone(7, 4.5, 4), B.chocolate, tf(0, 10.2, 0, 0, Math.PI / 4, 0, 1, 1, 0.75));
  for (let i = 0; i < 3; i++) g.add(box(9.2, 0.3, 0.2), B.icing, tf(0, 1.6 + i * 2.6, 3.05), 0.2);
  for (let i = 0; i < 9; i++) g.add(sph(0.3, 6, 4), B.icing, tf(-4.2 + i * 1.05, 8.05 - (i % 2) * 0.25, 3.05), 0.2);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) g.add(sph(0.5, 8, 5), B.gum[(i + j) % 5], tf(-3.3 + i * 2.2, 2.6 + j * 2.8, 3.05, 0, 0, 0, 1, 1.2, 0.4), 0.5);
  for (const sx of [-1, 1]) {
    const h = sx < 0 ? 15 : 12;
    for (let k = 0; k < 6; k++) g.add(cyl(1.8, 1.8, h / 6, 8), k % 2 ? 0xffffff : B.cane, tf(sx * 5.4, (k + 0.5) * (h / 6), 0.6));
    g.add(cone(2.6, 5, 8), B.roof, tf(sx * 5.4, h + 2.5, 0.6), 0.1);
    g.add(sph(0.6, 8, 5), B.cherry, tf(sx * 5.4, h + 5.4, 0.6), 0.4);
  }
  // Riesen-Cupcake vor der Tür, Gummibärchen-Wolke statt Fledermäusen
  cupcakeHouse(at(b, X + (side < 0 ? 1 : -1) * 0.5, 0, z + 4.6, ry, 4.5, 1), r);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    g.add(sph(0.45, 6, 4), B.gum[i % 5], tf(-5.4 + Math.cos(ang) * 3.5, 17 + Math.sin(ang * 2) * 1.5, 0.6 + Math.sin(ang) * 3.5), 0.4, 1);
  }
}

/** Zwei tote Riesenbäume biegen sich über die Straße, dazwischen ein Spinnennetz mit Riesenspinne
 *  ↔ zwei Zuckerwatte-Bäume, dazwischen ein Herz aus Zuckerstangen. */
function webArch(b: SkinBuilder, z: number): void {
  const a = at(b, 0, 0, z, 0, 1, 0, 0.04);
  const g = at(b, 0, 0, z, 0, 1, 1, 0.04);
  const TOP = 12;
  for (const sx of [-1, 1]) {
    // Stamm in Segmenten, biegt sich zur Mitte
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const x = sx * (7.5 - t * t * 5.5);
      const y = t * TOP;
      a.add(cyl(0.45 - t * 0.2, 0.6 - t * 0.2, 2.6, 7), 0x5a4070, tf(x, y + 1.2, 0, 0, 0, sx * t * 0.9));
      g.add(cyl(0.3, 0.3, 2.6, 7), i % 2 ? 0xffffff : B.cane, tf(x, y + 1.2, 0, 0, 0, sx * t * 0.9));
      // Leuchtpilze am Stamm (zeichnen den Bogen nachts nach)
      a.add(sph(0.28, 6, 4), A.mushroom, tf(x - sx * 0.45, y + 1.2, 0.35, 0, 0, 0, 1, 0.5, 1), 1, 0, 0);
    }
    // Äste mit Laternen ↔ Zuckerwatte-Wolken
    for (let i = 0; i < 2; i++) {
      const y = 6 + i * 3;
      const x = sx * (6.8 - i * 1.6);
      a.add(cyl(0.08, 0.16, 2.2, 5), A.wood, tf(x + sx * 0.8, y, 0.4, 0.3, 0, sx * 1.1));
      a.add(box(0.5, 0.7, 0.5), A.window, tf(x + sx * 1.6, y - 1.1, 0.6), 1, 0.4);
      g.add(sph(1.6, 8, 6), B.cotton[i % 3], tf(x + sx * 0.6, y + 0.4, 0), 0.2, 0.2);
    }
    g.add(sph(2.4, 9, 6), B.cotton[sx < 0 ? 0 : 1], tf(sx * 7.5, 2.4, -0.5, 0, 0, 0, 1, 0.8, 1), 0.15);
  }
  // Spinnennetz zwischen den Kronen (Unterkante ≈ 9 m)
  const cy = 12;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI;
    a.add(box(0.1, 6, 0.1), 0xe8e0ff, tf(Math.cos(ang + Math.PI / 2) * 1.5, cy + Math.sin(ang + Math.PI / 2) * 1.5, 0, 0, 0, ang), 1);
  }
  for (let k = 1; k <= 2; k++) a.add(torus(k * 1.25, 0.07, 3, 16), 0xe8e0ff, tf(0, cy, 0), 1);
  // Spinne mit roten Augen (schwingt leicht)
  a.add(sph(0.9, 8, 6), 0x1a0a24, tf(0, cy - 2.6, 0.2), 0, 0.3);
  a.add(sph(0.6, 8, 6), 0x1a0a24, tf(0, cy - 1.8, 0.2), 0, 0.3);
  for (const sx of [-1, 1]) {
    a.add(sph(0.12, 5, 4), D, tf(sx * 0.22, cy - 1.75, 0.75), 1, 0.3, 0);
    for (let l = 0; l < 3; l++) a.add(cyl(0.05, 0.05, 1.6, 4), 0x1a0a24, tf(sx * 0.9, cy - 2.4 + l * 0.35, 0.2, 0, 0, sx * (1.0 - l * 0.35)), 0, 0.3);
  }
  a.add(cyl(0.02, 0.02, 1.3, 3), 0xd8d0f0, tf(0, cy - 0.9, 0.2), 0.6);
  // B: Herz aus Zuckerstangen (zwei Bögen) mit Gummi-Herz in der Mitte
  for (const sx of [-1, 1]) g.add(new THREE.TorusGeometry(1.6, 0.25, 6, 14, Math.PI * 1.25), B.cane, tf(sx * 1.2, cy + 0.4, 0, 0, 0, sx < 0 ? -0.1 : Math.PI * -0.15), 0.2);
  g.add(cone(2.6, 2.8, 4), B.cane, tf(0, cy - 1.7, 0, Math.PI, Math.PI / 4, 0, 1, 1, 0.3), 0.2);
  g.add(sph(0.9, 8, 6), B.cherry, tf(0, cy - 0.2, 0.2), 0.6, 0.3);
}

// ================= Deko-Block neben der Strecke =================

/** Baut einen Deko-Block (Länge L, Mitte z = 0) mit beiden Dimensionen in einer Geometrie. */
/**
 * Torbogen über die ganze Fahrbahn (beide Dimensionen): A Grabstein-Tor mit Kürbis-Schlussstein und
 * Laternen ↔ B Zuckerstangen-Tor mit Lolli und Gummi-Girlande. style 1: schlanker Eisen-/Lakritzbogen mit Bannern.
 */
function roadArch(b: SkinBuilder, z: number, style: number, r: () => number): void {
  const R = 4.6;
  const Y0 = style === 0 ? 4.6 : 5.4;
  const N = style === 0 ? 11 : 13;
  const segLen = ((Math.PI * R) / N) * 1.08;
  const pa = at(b, 0, 0, z, 0, 1, 0, OL);
  const pb = at(b, 0, 0, z, 0, 1, 1, OL);
  const S1 = 0x7a68a3;
  const S2 = 0x5c4d85;
  const th = style === 0 ? 0.75 : 0.32;
  // Pfeiler
  for (const sx of [-1, 1]) {
    const x = sx * R;
    if (style === 0) {
      pa.add(box(1, Y0, 1), S1, tf(x, Y0 / 2, 0));
      pa.add(box(1.25, 0.4, 1.25), S2, tf(x, 0.2, 0));
      pa.add(box(1.2, 0.3, 1.2), S2, tf(x, Y0, 0));
      pa.add(box(0.12, Y0 * 0.7, 0.05), A.crystal, tf(x, Y0 * 0.5, 0.52), 1, 0, 0);
      pa.add(box(0.05, Y0 * 0.7, 0.12), A.crystal, tf(x - sx * 0.52, Y0 * 0.5, 0), 1, 0, 0);
    } else {
      pa.add(cyl(0.16, 0.2, Y0, 6), 0x4a3a66, tf(x, Y0 / 2, 0));
      pa.add(sph(0.22, 6, 4), A.window, tf(x, Y0 + 0.1, 0), 1);
    }
    // Zuckerstange: rot-weiß gestreift
    const n = style === 0 ? 8 : 6;
    const rad = style === 0 ? 0.42 : 0.2;
    for (let i = 0; i < n; i++) {
      const h = Y0 / n;
      pb.add(cyl(rad, rad, h * 1.02, 8), i % 2 ? 0xffffff : B.cherry, tf(x, h * (i + 0.5), 0), i % 2 ? 0 : 0.15);
    }
  }
  // Bogen aus Segmenten (biegt sich in Kurven mit)
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI;
    const x = Math.cos(a) * R;
    const y = Y0 + Math.sin(a) * R;
    const rz = a + Math.PI / 2;
    if (style === 0) {
      pa.add(box(segLen, th, 0.9), i % 2 ? S1 : S2, tf(x, y, 0, 0, 0, rz));
      // Leuchtende Innenkante (Runen-Licht)
      const ix = Math.cos(a) * (R - th / 2 - 0.03);
      const iy = Y0 + Math.sin(a) * (R - th / 2 - 0.03);
      pa.add(box(segLen * 0.96, 0.08, 0.5), A.crystal, tf(ix, iy, 0, 0, 0, rz), 1, 0, 0);
    } else {
      pa.add(box(segLen, th, 0.3), 0x4a3a66, tf(x, y, 0, 0, 0, rz));
      if (i % 3 === 1) pa.add(sph(0.14, 5, 4), A.window, tf(x, y - 0.22, 0), 1, 0, 0);
    }
    pb.add(box(segLen, th * 0.9, style === 0 ? 0.85 : 0.3), i % 2 ? 0xffffff : style === 0 ? B.cherry : B.chocolate, tf(x, y, 0, 0, 0, rz), i % 2 ? 0 : 0.1);
    // Zuckerguss-Tropfen ↔ Spinnweben-Fäden
    if (style === 0 && i % 2 === 1) pb.add(sph(0.18, 5, 3), 0xffffff, tf(x * 0.9, y - 0.45 * Math.sin(a) - 0.2, 0.3, 0, 0, 0, 1, 1.6, 1));
  }
  const top = Y0 + R;
  if (style === 0) {
    // Kürbis als Schlussstein ↔ großer Lolli
    pumpkin(at(b, 0, top - 0.2, z + 0.1, 0, 1.25, 0), A.face, true);
    pb.add(cyl(1.05, 1.05, 0.22, 16), B.gum[0], tf(0, top + 0.5, 0.1, Math.PI / 2, 0, 0), 0.5);
    pb.add(torus(0.7, 0.12, 5, 16), 0xffffff, tf(0, top + 0.5, 0.25), 0.3);
    pb.add(torus(0.35, 0.1, 5, 12), B.gum[2], tf(0, top + 0.5, 0.25), 0.4);
    // Hängende Laternen ↔ Gummibonbons
    for (const sx of [-1, 1]) {
      const x = sx * 2.3;
      const y = Y0 + Math.sin(Math.acos(x / R)) * R - 0.3;
      pa.add(cyl(0.02, 0.02, 1.1, 4), A.wood, tf(x, y - 0.55, 0));
      pa.add(box(0.36, 0.5, 0.36), A.wood, tf(x, y - 1.3, 0));
      pa.add(box(0.28, 0.4, 0.4), A.window, tf(x, y - 1.3, 0), 1, 0.3);
      pb.add(cyl(0.02, 0.02, 1.1, 4), 0xffffff, tf(x, y - 0.55, 0));
      pb.add(sph(0.32, 7, 5), B.gum[(sx + 4) % 5], tf(x, y - 1.25, 0), 0.5, 0.3);
    }
  } else {
    // Banner mit leuchtendem Auge ↔ Gummi-Girlande
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 1.6;
      const y = Y0 + Math.sin(Math.acos(x / R)) * R - 0.2;
      pa.add(box(0.9, 1.4, 0.04), i % 2 ? 0x3b1f52 : 0x2a143d, tf(x, y - 0.75, 0, 0, 0, (r() - 0.5) * 0.1), 0, 0.5);
      pa.add(sph(0.15, 6, 4), i % 2 ? A.crystal : A.window, tf(x, y - 0.7, 0.04, 0, 0, 0, 1, 1, 0.3), 1);
      pb.add(sph(0.22, 6, 4), B.gum[i % 5], tf(x, y - 0.35, 0), 0.4, 0.4);
      pb.add(sph(0.16, 6, 4), B.gum[(i + 2) % 5], tf(x + 0.8, y - 0.55, 0), 0.4, 0.4);
    }
  }
}

export function buildSceneryBlock(seed: number, L: number): THREE.BufferGeometry {
  DETAIL = 0.75; // Kulisse ist meist weit weg
  const b = new SkinBuilder();
  const r = rng(seed * 7919 + 13);
  for (const side of [-1, 1]) {
    // Gehweg-Streifen: Kopfsteinpflaster ↔ Zuckerguss mit Tropfen
    b.add(box(3.4, 0.5, L), { color: A.ground, dim: 0 }, tf(side * 5.65, -0.27, 0));
    b.add(box(3.4, 0.5, L), { color: B.ground, dim: 1 }, tf(side * 5.65, -0.27, 0));
    for (let z = -L / 2 + 1; z < L / 2; z += 2.8) {
      b.add(sph(0.22, 5, 3), { color: B.gum[Math.floor(r() * 5)], dim: 1, glow: 0.2 }, tf(side * 4.05, -0.05, z, 0, 0, 0, 1, 1.6, 1));
      if (r() < 0.6) b.add(box(0.5, 0.06, 0.5), { color: A.groundTop, dim: 0 }, tf(side * (4.6 + r() * 2.2), 0.0, z + r(), 0, r(), 0));
    }

    // Nahe Objekte am Rand
    for (let z = -L / 2 + 2 + r() * 3; z < L / 2 - 1; z += 4.5 + r() * 4) {
      const x = side * (5.0 + r() * 1.8);
      const ry = side < 0 ? 0.7 + r() * 0.4 : -0.7 - r() * 0.4;
      const k = r();
      const s = 0.6 + r() * 0.45;
      if (k < 0.34) {
        pumpkin(at(b, x, 0, z, ry, s, 0));
        gumdrop(at(b, x, 0, z, ry, s * 1.1, 1), r);
      } else if (k < 0.58) {
        gravestone(at(b, x, 0, z, ry + (r() - 0.5) * 0.4, 1, 0), r);
        cookieStone(at(b, x, 0, z, ry, 1, 1));
      } else if (k < 0.8) {
        const lx = side * 4.6;
        lantern(at(b, lx, 0, z, side < 0 ? 0 : Math.PI, 1, 0));
        lollipop(at(b, lx, 0, z, side < 0 ? 0.3 : -0.3, 1, 1));
      } else {
        deadTree(at(b, x + side * 0.6, 0, z, r() * 6, 1, 0), r);
        cottonTree(at(b, x + side * 0.6, 0, z, r() * 6, 1, 1), r);
      }
    }

    // Tentakel ↔ Gummiwurm im Abgrund zwischen Gehweg und Inseln
    if (r() < 0.45 && !(seed === 1 && side < 0)) {
      const z = (r() - 0.5) * L * 0.8;
      const h = 6 + r() * 5;
      const s = 0.9 + r() * 0.4;
      const ry = side < 0 ? 0 : Math.PI;
      const tx = side * (9 + r() * 2);
      tentacle(at(b, tx, 0, z, ry, s, 0), rng(seed + 77), h);
      tentacle(at(b, tx, 0, z, ry, s, 1), rng(seed + 77), h, true);
    }

    // Schwebende Inseln mit Türmen und Häusern
    const islands = seed === 1 && side < 0 ? 0 : 1 + (r() < 0.6 ? 1 : 0); // Platz für die Spukvilla
    for (let i = 0; i < islands; i++) {
      const ir = 5 + r() * 6;
      const ix = side * (13 + ir + r() * 6);
      const iz = -L / 2 + (i + 0.5) * (L / islands) + (r() - 0.5) * 6;
      const iy = -0.6 - r() * 2;
      b.add(cyl(ir, ir * 0.45, 3, 9), { color: A.ground, dim: 0 }, tf(ix, iy - 1.5, iz, 0, r(), 0));
      b.add(cyl(ir * 1.02, ir, 0.25, 9), { color: A.groundTop, dim: 0 }, tf(ix, iy, iz));
      b.add(cyl(ir, ir * 0.45, 3, 9), { color: B.cookie, dim: 1 }, tf(ix, iy - 1.5, iz, 0, r(), 0));
      b.add(cyl(ir * 1.04, ir * 1.02, 0.3, 9), { color: B.groundTop, dim: 1, glow: 0.1 }, tf(ix, iy, iz));
      const n = 1 + Math.floor(r() * 3);
      for (let j = 0; j < n; j++) {
        const ox = ix + (r() - 0.5) * ir * 1.1;
        const oz = iz + (r() - 0.5) * ir * 1.1;
        const k = r();
        if (k < 0.45) {
          const h = 5 + r() * 8;
          witchTower(at(b, ox, iy, oz, r() * 6, 1, 0), rng(seed + j * 31), h);
          caneTower(at(b, ox, iy, oz, 0, 1, 1), rng(seed + j * 31), h);
        } else if (k < 0.75) {
          const s = 2.5 + r() * 2;
          const ry = side < 0 ? 0.8 : -0.8;
          pumpkinHouse(at(b, ox, iy, oz, ry, s, 0));
          cupcakeHouse(at(b, ox, iy, oz, ry, s, 1), r);
        } else {
          deadTree(at(b, ox, iy, oz, r() * 6, 1.6, 0), r);
          cottonTree(at(b, ox, iy, oz, r() * 6, 1.6, 1), r);
        }
      }
      // Leuchtpilze ↔ Zuckerperlen am Inselrand
      for (let j = 0; j < 4; j++) {
        const a = r() * Math.PI * 2;
        const mx = ix + Math.cos(a) * ir * 0.85;
        const mz = iz + Math.sin(a) * ir * 0.85;
        b.add(sph(0.35, 6, 4), { color: A.mushroom, dim: 0, glow: 0.9 }, tf(mx, iy + 0.25, mz, 0, 0, 0, 1, 0.5, 1));
        b.add(sph(0.3, 6, 4), { color: B.gum[j % 5], dim: 1, glow: 0.4 }, tf(mx, iy + 0.3, mz));
      }
    }
  }
  // Wahrzeichen: Spukvilla (Block 1) und Spinnennetz-Bogen (Block 3)
  if (seed === 1) mansion(b, -L * 0.15, -1, r);
  if (seed === 3) webArch(b, -L * 0.2);
  // Torbogen über die Strecke (jeder zweite Block, zwei Bauarten)
  if (seed % 2 === 0) roadArch(b, -L * 0.2, seed === 2 ? 0 : 1, r);
  // Riss-Kristalle (Licht der anderen Dimension)
  for (let i = 0; i < 2; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const x = side * (7 + r() * 10);
    const y = 3 + r() * 6;
    const z = (r() - 0.5) * L;
    const s = 0.6 + r() * 0.8;
    crystal(at(b, x, y, z, r() * 3, 1, 0), A.crystal, s);
    crystal(at(b, x, y, z, r() * 3, 1, 1), B.crystal, s);
  }
  DETAIL = 1;
  return b.build();
}

// ================= Hindernis-Skins (Hitbox bleibt gleich) =================

/** Gefahren-Sprache für beide Dimensionen: pink-rote Leuchtkante mit Zacken. */
function dangerBar(b: SkinBuilder, w: number, y: number, z: number, n: number): void {
  b.add(box(w, 0.08, 0.12), { color: D, glow: 1 }, tf(0, y, z));
  for (let i = 0; i < n; i++) b.add(cone(0.1, 0.2, 4), { color: D, glow: 1 }, tf(-w / 2 + (i + 0.5) * (w / n), y + 0.13, z));
}

function spikesRow(p: Place, w: number, y: number, n: number, size: number, color = D): void {
  for (let i = 0; i < n; i++) p.add(cone(size * 0.5, size, 4), color, tf(-w / 2 + (i + 0.5) * (w / n), y + size / 2, 0), 1, 0, 0);
}

export function buildObstacleSkins(o: { width: number; lowHeight: number; wallHeight: number; riftHeight: number }): ObstacleSkins {
  const W = o.width;
  DETAIL = 1;

  // --- low: Kürbisreihe ↔ Zuckerstangen-Hürde ---
  const low = new SkinBuilder();
  for (const x of [-0.62, 0, 0.62]) pumpkin(at(low, x, 0, 0, 0, 0.66, 0, OL), D);
  for (let i = 0; i < 8; i++) {
    low.add(cyl(0.14, 0.14, 0.24, 8), { color: i % 2 ? B.cane : 0xffffff, dim: 1, outline: OL }, tf(-0.84 + i * 0.24, 0.42, 0, 0, 0, Math.PI / 2));
  }
  for (const x of [-0.8, 0.8]) gumdrop(at(low, x, 0, 0, 0, 0.55, 1, OL), rng(x > 0 ? 3 : 4));
  dangerBar(low, W, 0.04, 0.32, 6);

  // --- wall: Grabmal ↔ Lebkuchen-Wand ---
  const wall = new SkinBuilder();
  {
    const p = at(wall, 0, 0, 0, 0, 1, 0, OL);
    p.add(box(1.8, 2.4, 0.5), A.stone, tf(0, 1.2, 0));
    p.add(cyl(0.9, 0.9, 0.5, 14), A.stone, tf(0, 2.4, 0, Math.PI / 2, 0, 0, 1, 1, 0.62));
    p.add(box(2.0, 0.22, 0.7), A.stoneDark, tf(0, 0.11, 0));
    // geschnitztes, glühendes Gesicht
    for (const sx of [-1, 1]) p.add(cone(0.22, 0.34, 3), D, tf(sx * 0.4, 2.0, 0.27, Math.PI / 2, 0, sx * 0.4 + Math.PI, 1, 1, 0.25), 1, 0, 0);
    p.add(box(1.0, 0.14, 0.06), D, tf(0, 1.4, 0.27), 1, 0, 0);
    for (const sx of [-0.3, 0, 0.3]) p.add(box(0.12, 0.18, 0.06), D, tf(sx, 1.52, 0.27), 1, 0, 0);
    p.add(box(0.08, 0.7, 0.06), 0x6a5a88, tf(0.55, 0.75, 0.27, 0, 0, 0.3), 0, 0, 0);
    spikesRow(p, 1.6, 2.92, 4, 0.4);
  }
  {
    const p = at(wall, 0, 0, 0, 0, 1, 1, OL);
    p.add(box(1.8, 2.7, 0.5), 0xb46a32, tf(0, 1.35, 0));
    // Zuckerguss-Rahmen und Zickzack
    p.add(box(1.7, 0.08, 0.06), B.icing, tf(0, 2.6, 0.27), 0.25, 0, 0);
    p.add(box(1.7, 0.08, 0.06), B.icing, tf(0, 0.15, 0.27), 0.25, 0, 0);
    for (const sx of [-0.82, 0.82]) p.add(box(0.08, 2.45, 0.06), B.icing, tf(sx, 1.37, 0.27), 0.25, 0, 0);
    for (let i = 0; i < 4; i++) p.add(box(0.5, 0.07, 0.06), B.icing, tf(-0.56 + i * 0.37, 1.9, 0.27, 0, 0, i % 2 ? 0.6 : -0.6), 0.25, 0, 0);
    for (const y of [0.7, 1.25]) p.add(sph(0.13, 8, 6), D, tf(0, y, 0.28), 1, 0, 0);
    spikesRow(p, 1.6, 2.7, 4, 0.4);
  }

  // --- mover: Riesen-Kürbiskopf ↔ Riesen-Donut ---
  const mover = new SkinBuilder();
  pumpkin(at(mover, 0, 0, 0, 0, 1.45, 0, OL, 3.0), D, true);
  {
    const p = at(mover, 0, 0, 0, 0, 1, 1, OL);
    p.add(new THREE.TorusGeometry(0.6, 0.36, 8, 18), 0xe8a860, tf(0, 1.45, 0));
    p.add(new THREE.TorusGeometry(0.6, 0.3, 8, 18), B.candy, tf(0, 1.45, 0.12), 0.2, 0, 0);
    const r = rng(5);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      p.add(box(0.06, 0.16, 0.05), B.gum[i % 5], tf(Math.cos(a) * 0.6, 1.45 + Math.sin(a) * 0.6, 0.4, 0, 0, r() * 3), 0.4, 0, 0);
    }
    spikesRow(p, 1.0, 2.35, 3, 0.4);
  }

  // --- riftwall: Tor-Rahmen (Membran bleibt eigenes Mesh) – oft mehrere im Bild, daher sparsam ---
  DETAIL = 0.9;
  const rift = new SkinBuilder();
  const RW = 7.6;
  const RH = o.riftHeight;
  {
    const p = at(rift, 0, 0, 0, 0, 1, 0, OL);
    for (const sx of [-1, 1]) {
      p.add(box(0.55, RH, 0.55), A.stone, tf(sx * RW / 2, RH / 2, 0));
      p.add(box(0.75, 0.3, 0.75), A.stoneDark, tf(sx * RW / 2, 0.15, 0));
    }
    // Spitzbogen aus zwei Balken
    const half = RW / 2 + 0.2;
    const ang = Math.atan2(1.0, half);
    for (const sx of [-1, 1]) p.add(box(Math.hypot(half, 1.0), 0.35, 0.4), A.stone, tf(sx * half / 2, RH + 0.5, 0, 0, 0, -sx * ang));
    spikesRow(p, RW - 0.4, RH - 0.05, 9, 0.5);
  }
  for (const sx of [-1, 1]) pumpkin(at(rift, sx * RW / 2, RH + 0.15, 0, 0, 0.8, 0, OL), A.face);
  {
    const p = at(rift, 0, 0, 0, 0, 1, 1, OL);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 8; i++) p.add(cyl(0.27, 0.27, RH / 8, 10), i % 2 ? B.cane : 0xffffff, tf(sx * RW / 2, (i + 0.5) * (RH / 8), 0));
      p.add(sph(0.45, 8, 6), B.cherry, tf(sx * RW / 2, RH + 0.3, 0), 0.4);
    }
    // Regenbogen-Bogen
    const cols = [B.candy, 0xfff07a, 0x7ee8fa];
    cols.forEach((c, i) => {
      const rad = RW / 2 - 0.15 + i * 0.28;
      p.add(new THREE.TorusGeometry(rad, 0.15, 6, 24, Math.PI), c, tf(0, RH - rad + 0.9, 0, 0, 0, 0, 1, (rad * 0.3) / rad, 1), 0.3, 0, 0);
    });
    spikesRow(p, RW - 0.4, RH - 0.05, 9, 0.5);
  }

  DETAIL = 1;
  // --- tentacle: liegt quer über der Spur ↔ Gummiwurm ---
  const tent = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = -1.5 + t * 2.7;
      const y = 0.32 + Math.max(0, t - 0.75) * 2.4;
      const rad = 0.36 * (1 - t) + 0.14;
      const color = dim === 0 ? (i % 2 ? 0xa456d8 : 0x8a3cc0) : B.jelly[i % 4];
      tent.add(sph(rad, 7, 5), { color, dim, outline: OL, glow: dim === 1 ? 0.25 : 0.3 }, tf(x, y, 0, 0, 0, 0, 1.2, 1, 1));
      // Saugnäpfe ↔ Zuckerpunkte in Gefahrenfarbe
      if (i < n - 1) tent.add(sph(rad * 0.42, 6, 4), { color: D, dim, glow: 1 }, tf(x, y + rad * 0.8, 0.12));
    }
  }

  const lowV = [low.build(), lowCoffin(W), lowFence(W), lowCauldron(W)];
  const wallV = [wall.build(), wallWardrobe(), wallStack()];
  const out = { low: lowV[0], wall: wallV[0], lowVariants: lowV, wallVariants: wallV, mover: mover.build(), riftFrame: rift.build(), ...buildExtras('pumpkin'), tentacle: tent.build() };
  DETAIL = 1;
  return out;
}

// --- Varianten: niedrig (springen) ---

/** Sarg quer über der Spur ↔ Schokoriegel mit halb offenem Papier. */
function lowCoffin(W: number): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const a = at(b, 0, 0, 0, 0, 1, 0, OL);
  a.add(box(1.75, 0.42, 0.62), A.wood, tf(0, 0.21, 0));
  a.add(box(1.85, 0.1, 0.7), 0x4a2e5c, tf(0, 0.46, 0));
  a.add(box(0.12, 0.04, 0.5), A.window, tf(-0.2, 0.52, 0), 1, 0, 0);
  a.add(box(0.5, 0.04, 0.12), A.window, tf(-0.2, 0.52, 0.06), 1, 0, 0);
  for (const sx of [-0.8, 0.8]) a.add(box(0.1, 0.12, 0.66), 0x8a7aa8, tf(sx, 0.28, 0), 0, 0, 0);
  a.add(sph(0.1, 6, 4), A.mushroom, tf(0.55, 0.55, 0.1, 0, 0, 0, 1, 0.6, 1), 0.9, 0, 0);
  const c = at(b, 0, 0, 0, 0, 1, 1, OL);
  c.add(box(1.75, 0.38, 0.6), B.chocolate, tf(0, 0.19, 0));
  for (let i = 0; i < 5; i++) c.add(box(0.28, 0.1, 0.48), 0x8a4a22, tf(-0.56 + i * 0.28, 0.42, 0));
  c.add(box(0.62, 0.46, 0.66), B.candy, tf(0.6, 0.23, 0), 0.15);
  c.add(box(0.1, 0.47, 0.67), 0xffffff, tf(0.42, 0.23, 0), 0.2, 0, 0);
  c.add(box(0.5, 0.05, 0.04), 0xfff07a, tf(0.62, 0.3, 0.34), 0.6, 0, 0);
  dangerBar(b, W, 0.04, 0.38, 6);
  return b.build();
}

/** Knochenzaun mit Schädel ↔ Lakritz-Zaun mit Gummibonbons. */
function lowFence(W: number): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const a = at(b, 0, 0, 0, 0, 1, 0, OL);
  for (const x of [-0.8, 0, 0.8]) a.add(cyl(0.06, 0.08, 0.58, 6), 0xe8dcc8, tf(x, 0.29, 0));
  for (const y of [0.22, 0.46]) {
    a.add(cyl(0.05, 0.05, 1.6, 6), 0xe8dcc8, tf(0, y, 0, 0, 0, Math.PI / 2));
    for (const sx of [-0.82, 0.82]) for (const dz of [-0.05, 0.05]) a.add(sph(0.07, 6, 4), 0xf4ecdc, tf(sx, y, dz));
  }
  // Schädel auf dem Mittelpfosten
  a.add(sph(0.2, 8, 6), 0xf4ecdc, tf(0, 0.66, 0, 0, 0, 0, 1, 0.9, 1));
  for (const sx of [-0.07, 0.07]) a.add(sph(0.05, 6, 4), D, tf(sx, 0.68, 0.17), 1, 0, 0);
  const c = at(b, 0, 0, 0, 0, 1, 1, OL);
  for (const y of [0.2, 0.44]) {
    for (let i = 0; i < 6; i++) c.add(cyl(0.07, 0.07, 0.27, 6), i % 2 ? 0x1a0d14 : 0xd8203c, tf(-0.68 + i * 0.27, y, 0, 0.6 * i, 0, Math.PI / 2));
  }
  for (const x of [-0.82, 0, 0.82]) gumdrop(at(b, x, 0, 0, 0, 0.42, 1, OL), rng(Math.round(x * 10) + 9));
  dangerBar(b, W, 0.04, 0.3, 6);
  return b.build();
}

/** Umgekippter Hexenkessel mit Glühschleim ↔ Wackelpudding-Blöcke. */
function lowCauldron(W: number): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const a = at(b, 0, 0, 0, 0, 1, 0, OL);
  a.add(sph(0.42, 10, 8), 0x1e1a24, tf(-0.45, 0.36, -0.05, 0, 0, 1.2, 1, 0.9, 1));
  a.add(new THREE.TorusGeometry(0.34, 0.05, 6, 16), 0x3a3448, tf(-0.12, 0.5, -0.05, 0, Math.PI / 2, 1.2), 0, 0, 0);
  // Schleim läuft quer über die Spur
  for (let i = 0; i < 5; i++) a.add(sph(0.3, 8, 5), 0x7dff6a, tf(-0.1 + i * 0.26, 0.12, 0.05 + (i % 2) * 0.08, 0, 0, 0, 1.2, 0.35, 1), 0.7, 0, 0);
  for (let i = 0; i < 4; i++) a.add(sph(0.07, 6, 4), 0xc8ffb8, tf(-0.05 + i * 0.3, 0.32 + (i % 2) * 0.12, 0.1), 1, 0, 0);
  const c = at(b, 0, 0, 0, 0, 1, 1, OL);
  B.jelly.slice(0, 3).forEach((col, i) => {
    const x = -0.6 + i * 0.6;
    c.add(box(0.52, 0.5, 0.52), col, tf(x, 0.25, 0, 0, 0.2 * (i - 1), 0), 0.35);
    c.add(box(0.36, 0.06, 0.36), 0xffffff, tf(x, 0.52, 0, 0, 0.2 * (i - 1), 0), 0.4, 0, 0);
  });
  c.add(sph(0.11, 8, 6), B.cherry, tf(0, 0.64, 0), 0.4, 0, 0);
  dangerBar(b, W, 0.04, 0.38, 6);
  return b.build();
}

// --- Varianten: Wand (ausweichen) ---

/** Spukschrank mit glühenden Augen im Türspalt ↔ Riesen-Geschenk mit Schleife. */
function wallWardrobe(): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const a = at(b, 0, 0, 0, 0, 1, 0, OL);
  a.add(box(1.75, 2.75, 0.6), 0x2e1c3c, tf(0, 1.4, 0));
  a.add(box(1.9, 0.18, 0.7), A.roof, tf(0, 2.83, 0));
  a.add(box(0.8, 2.3, 0.06), 0x452a58, tf(-0.43, 1.35, 0.31, 0, -0.12, 0), 0, 0, 0);
  a.add(box(0.8, 2.3, 0.06), 0x452a58, tf(0.43, 1.35, 0.31, 0, 0.12, 0), 0, 0, 0);
  a.add(box(0.1, 2.2, 0.04), 0x05020a, tf(0, 1.35, 0.33), 0, 0, 0);
  for (const sx of [-0.12, 0.12]) a.add(sph(0.07, 6, 4), D, tf(sx, 1.95, 0.36), 1, 0, 0);
  for (const sx of [-0.12, 0.12]) a.add(sph(0.05, 6, 4), 0xffc23a, tf(sx, 1.2, 0.36), 1, 0, 0);
  for (const sx of [-0.7, 0.7]) a.add(cone(0.14, 0.4, 4), D, tf(sx, 3.12, 0), 1, 0, 0);
  a.add(sph(0.14, 8, 6), A.pumpkin, tf(0, 3.05, 0), 0.4, 0, 0);
  const c = at(b, 0, 0, 0, 0, 1, 1, OL);
  c.add(box(1.75, 2.5, 1.0), 0xff6fb5, tf(0, 1.25, 0), 0.1);
  c.add(box(0.3, 2.52, 1.02), 0xffffff, tf(0, 1.25, 0), 0.2, 0, 0);
  c.add(box(1.77, 0.3, 1.02), 0xffffff, tf(0, 1.6, 0), 0.2, 0, 0);
  for (const sx of [-1, 1]) c.add(new THREE.TorusGeometry(0.3, 0.1, 8, 16), 0xffffff, tf(sx * 0.3, 2.75, 0, 0, 0, sx * 0.5, 1, 0.7, 1), 0.3, 0, 0);
  c.add(sph(0.14, 8, 6), 0xfff07a, tf(0, 2.72, 0), 0.5, 0, 0);
  for (const y of [0.6, 2.1]) for (const sx of [-0.5, 0.5]) c.add(sph(0.1, 6, 4), D, tf(sx, y, 0.52), 1, 0, 0);
  return b.build();
}

/** Kürbis-Turm (drei Köpfe übereinander) ↔ Macaron-Turm. */
function wallStack(): THREE.BufferGeometry {
  const b = new SkinBuilder();
  pumpkin(at(b, 0, 0, 0, 0, 1.15, 0, OL), D, true);
  pumpkin(at(b, 0, 0.95, 0, 0.3, 0.98, 0, OL), A.face);
  pumpkin(at(b, 0, 1.78, 0, -0.25, 0.82, 0, OL), D, true);
  const c = at(b, 0, 0, 0, 0, 1, 1, OL);
  const cols = [0xff9ad5, 0x8ff0c0, 0xfff07a, 0xb59cff];
  cols.forEach((col, i) => {
    const y = 0.3 + i * 0.68;
    const r = 0.85 - i * 0.06;
    c.add(cyl(r, r, 0.26, 16), col, tf(0, y, 0), 0.12);
    c.add(cyl(r * 0.92, r * 0.92, 0.14, 16), 0xfff8f0, tf(0, y + 0.2, 0), 0.2, 0, 0);
    c.add(cyl(r, r, 0.26, 16), col, tf(0, y + 0.4, 0), 0.12);
  });
  c.add(sph(0.18, 8, 6), B.cherry, tf(0, 2.95, 0), 0.4, 0, 0);
  for (const y of [0.55, 1.9]) c.add(sph(0.1, 6, 4), D, tf(0, y, 0.84), 1, 0, 0);
  return b.build();
}

// ================= Waggons (zweite Ebene) =================

/** Keil (für Rampen) als eigene Geometrie mit Normalen. */
export function wedgeGeo(w: number, h: number, l: number): THREE.BufferGeometry {
  const hw = w / 2;
  const v = [[-hw, 0, l / 2], [hw, 0, l / 2], [hw, 0, -l / 2], [-hw, 0, -l / 2], [-hw, h, -l / 2], [hw, h, -l / 2]];
  const tri = [[0, 1, 5], [0, 5, 4], [3, 4, 5], [3, 5, 2], [0, 4, 3], [1, 2, 5], [0, 3, 2], [0, 2, 1]];
  const pos: number[] = [];
  for (const t of tri) for (const i of t) pos.push(...v[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Geisterbahn-Waggon (A) ↔ Bonbon-Zug (B). */
export function buildWagonSkins(o: { height: number; carLength: number; rampLength: number }): WagonSkins {
  DETAIL = 0.7;
  const H = o.height;
  const L = o.carLength;
  const lime = PALETTE.boost;
  const car = new SkinBuilder();
  {
    const p = at(car, 0, 0, 0, 0, 1, 0, OL);
    p.add(box(1.7, 0.22, L - 0.4), 0x18121f, tf(0, 0.45, 0));
    for (const sz of [-L / 2 + 1.3, L / 2 - 1.3]) {
      for (const sx of [-0.78, 0.78]) {
        p.add(cyl(0.34, 0.34, 0.18, 9), 0x2a2433, tf(sx, 0.34, sz, 0, 0, Math.PI / 2), 0, 0, 0);
        p.add(cyl(0.12, 0.12, 0.2, 5), A.pumpkin, tf(sx * 1.02, 0.34, sz, 0, 0, Math.PI / 2), 0.9, 0, 0);
      }
    }
    p.add(box(1.8, H - 0.62, L - 0.6), 0x3a2450, tf(0, 0.56 + (H - 0.62) / 2, 0));
    // Dach: helle Planken mit glühenden Kanten (von oben gut lesbar)
    p.add(box(1.92, 0.1, L - 0.4), 0x6a4890, tf(0, H - 0.05, 0));
    for (let z = -L / 2 + 0.8; z < L / 2 - 0.4; z += 0.9) p.add(box(1.8, 0.02, 0.05), 0x3a2450, tf(0, H + 0.005, z), 0, 0, 0);
    for (const sx of [-0.9, 0.9]) p.add(box(0.06, 0.04, L - 0.5), A.pumpkin, tf(sx, H + 0.01, 0), 0.9, 0, 0);
    // Fenster mit Geistergesichtern
    for (const sx of [-1, 1]) {
      for (const z of [-2.4, 0, 2.4]) {
        p.add(box(0.05, 0.6, 1.3), A.window, tf(sx * 0.91, 1.3, z * (L / 8)), 1, 0, 0);
        for (const ez of [-0.18, 0.18]) p.add(box(0.06, 0.14, 0.1), 0x1a0a20, tf(sx * 0.93, 1.38, z * (L / 8) + ez), 0, 0, 0);
        p.add(box(0.06, 0.1, 0.3), 0x1a0a20, tf(sx * 0.93, 1.14, z * (L / 8)), 0, 0, 0);
      }
      p.add(box(0.04, 0.08, L - 0.7), A.pumpkin, tf(sx * 0.92, 0.8, 0), 0.8, 0, 0);
    }
    // Stirnseiten: Gefahrenkante und Kürbis-Emblem
    for (const sz of [-1, 1]) {
      p.add(box(1.6, 0.12, 0.06), D, tf(0, 0.78, sz * (L / 2 - 0.28)), 1, 0, 0);
      p.add(cyl(0.3, 0.3, 0.06, 12), A.pumpkin, tf(0, 1.4, sz * (L / 2 - 0.28), Math.PI / 2, 0, 0), 0.7, 0, 0);
    }
    // Laternen an den Dachecken
    for (const sx of [-0.82, 0.82]) for (const sz of [-L / 2 + 0.5, L / 2 - 0.5]) p.add(box(0.14, 0.22, 0.14), A.window, tf(sx, H + 0.1, sz), 1, 0, 0);
  }
  {
    const p = at(car, 0, 0, 0, 0, 1, 1, OL);
    p.add(box(1.7, 0.22, L - 0.4), 0xffffff, tf(0, 0.45, 0));
    for (const sz of [-L / 2 + 1.3, L / 2 - 1.3]) {
      for (const sx of [-0.78, 0.78]) {
        p.add(cyl(0.34, 0.34, 0.16, 10), B.candy, tf(sx, 0.34, sz, 0, 0, Math.PI / 2), 0.2, 0, 0);
        p.add(cyl(0.22, 0.22, 0.18, 8), 0xffffff, tf(sx, 0.34, sz, 0, 0, Math.PI / 2), 0.2, 0, 0);
        p.add(cyl(0.1, 0.1, 0.2, 5), B.candy, tf(sx, 0.34, sz, 0, 0, Math.PI / 2), 0.4, 0, 0);
      }
    }
    p.add(box(1.8, H - 0.72, L - 0.6), B.wafer, tf(0, 0.56 + (H - 0.72) / 2, 0));
    // Zuckerguss-Dach mit Tropfen und Streuseln
    p.add(box(1.94, 0.18, L - 0.4), 0xffcfe6, tf(0, H - 0.09, 0));
    const r = rng(77);
    for (const sx of [-1, 1]) {
      for (let z = -L / 2 + 0.6; z < L / 2 - 0.4; z += 2.2) p.add(sph(0.1, 5, 3), 0xffcfe6, tf(sx * 0.95, H - 0.22, z, 0, 0, 0, 1, 1.8, 1), 0, 0, 0);
      for (const z of [-2.4, 0, 2.4]) p.add(cyl(0.3, 0.3, 0.05, 8), B.window, tf(sx * 0.91, 1.2, z * (L / 8), 0, 0, Math.PI / 2), 1, 0, 0);
      p.add(box(0.04, 0.12, L - 0.7), B.candy, tf(sx * 0.92, 0.75, 0), 0.4, 0, 0);
    }
    for (let i = 0; i < 16; i++) p.add(box(0.16, 0.04, 0.05), B.gum[i % 5], tf((r() - 0.5) * 1.6, H + 0.01, (r() - 0.5) * (L - 0.8), 0, r() * 3, 0), 0.5, 0, 0);
    for (const sz of [-1, 1]) {
      p.add(box(1.6, 0.12, 0.06), D, tf(0, 0.78, sz * (L / 2 - 0.28)), 1, 0, 0);
      p.add(sph(0.26, 10, 8), B.cherry, tf(0, 1.35, sz * (L / 2 - 0.28)), 0.5, 0, 0);
    }
  }
  const ramp = new SkinBuilder();
  const RL = o.rampLength;
  const slope = Math.atan2(H, RL);
  const len = Math.hypot(H, RL);
  {
    const p = at(ramp, 0, 0, 0, 0, 1, 0, OL);
    p.add(wedgeGeo(1.8, H, RL), 0x2a1a33, tf(0, 0, 0));
    for (let i = 0; i < 7; i++) {
      const f = (i + 0.5) / 7;
      p.add(box(1.84, 0.05, 0.5), i % 2 ? 0x4a3060 : 0x3a2450, tf(0, H * (1 - f) + 0.03, -RL / 2 + f * RL, slope, 0, 0), 0, 0, 0);
    }
  }
  {
    const p = at(ramp, 0, 0, 0, 0, 1, 1, OL);
    p.add(wedgeGeo(1.8, H, RL), B.chocolate, tf(0, 0, 0));
    for (let i = 0; i < 7; i++) {
      const f = (i + 0.5) / 7;
      p.add(box(1.84, 0.06, 0.8), 0x8a4a22, tf(0, H * (1 - f) + 0.03, -RL / 2 + f * RL, slope, 0, 0), 0, 0, 0);
    }
  }
  // Lime-Kanten und Pfeile: „hier rauf“ (beide Dimensionen)
  for (const sx of [-0.92, 0.92]) ramp.add(box(0.09, 0.09, len), { color: lime, glow: 1 }, tf(sx, H / 2 + 0.06, 0, slope, 0, 0));
  for (const f of [0.2, 0.5, 0.8]) {
    const z = RL / 2 - f * RL;
    const y = H * f + 0.08;
    for (const sx of [-1, 1]) ramp.add(box(0.6, 0.06, 0.14), { color: lime, glow: 1 }, tf(sx * 0.25, y, z + 0.15, slope, sx * 0.6, 0));
  }
  const out = { car: car.build(), ramp: ramp.build() };
  DETAIL = 1;
  return out;
}

// ================= Power-up-Kapseln =================

/** 0 = Zweites Ich (Doppelringe), 1 = Mondsprung (Mond mit Orbit), 2 = Phasenriss (gespaltener Kristall). */
export function buildPowerSkins(): THREE.BufferGeometry[] {
  DETAIL = 1.6;
  const lime = PALETTE.boost;
  const base = (b: SkinBuilder): void => {
    b.add(torus(0.62, 0.05, 6, 24), { color: lime, glow: 1 }, tf(0, -0.55, 0, Math.PI / 2, 0, 0));
    b.add(cyl(0.5, 0.62, 0.04, 20), { color: lime, glow: 0.35 }, tf(0, -0.58, 0));
  };
  const echo = new SkinBuilder();
  echo.add(torus(0.36, 0.07, 8, 20), { color: 0x5ff0ff, glow: 1 }, tf(-0.12, 0, 0, 0, 0.5, 0));
  echo.add(torus(0.36, 0.07, 8, 20), { color: 0xff5fd2, glow: 1 }, tf(0.12, 0, 0, 0, -0.5, 0));
  echo.add(sph(0.14, 8, 6), { color: 0xffffff, glow: 1 }, tf(0, 0, 0));
  base(echo);
  const moon = new SkinBuilder();
  moon.add(sph(0.32, 12, 9), { color: 0xcfe4ff, glow: 0.7, outline: 0.03 }, tf(0, 0, 0));
  for (const [x, y] of [[0.12, 0.1], [-0.1, -0.08], [0.02, -0.2]]) moon.add(sph(0.07, 6, 4), { color: 0x8aa8e0, glow: 0.5 }, tf(x, y, 0.28));
  moon.add(torus(0.5, 0.035, 6, 28), { color: 0x7fb8ff, glow: 1 }, tf(0, 0, 0, 1.2, 0.3, 0));
  for (const y of [-0.38, -0.25]) moon.add(cone(0.12, 0.12, 3), { color: 0xffffff, glow: 1 }, tf(0, y, 0.2));
  base(moon);
  const phase = new SkinBuilder();
  phase.add(new THREE.OctahedronGeometry(0.3, 0), { color: 0xc9a2ff, glow: 0.9, outline: 0.03 }, tf(-0.09, 0.05, 0, 0, 0, 0.15, 1, 1.6, 0.6));
  phase.add(new THREE.OctahedronGeometry(0.3, 0), { color: 0xff9a2e, glow: 0.9, outline: 0.03 }, tf(0.09, -0.05, 0, 0, 0, 0.15, 1, 1.6, 0.6));
  phase.add(box(0.03, 0.9, 0.03), { color: 0xffffff, glow: 1 }, tf(0, 0, 0.05, 0, 0, 0.15));
  base(phase);
  const out = [echo.build(), moon.build(), phase.build()];
  DETAIL = 1;
  return out;
}

// ================= Kulisse am Horizont =================

/** Silhouetten am Horizont: Burgen, Kürbis-Hügel, Riesenkreatur ↔ Bonbon-Berge, Cupcake-Burg, Gummi-Krake. */
export function buildBackdrop(): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const r = rng(4242);
  const flat = (w: number, h: number): THREE.BufferGeometry => box(w, h, 1);
  const far = 0x24103c;
  const mid = 0x30174f;
  // Hügel / Berge
  for (let i = 0; i < 14; i++) {
    const x = -130 + i * 20 + r() * 10;
    const h = 14 + r() * 20;
    const w = 26 + r() * 22;
    b.add(sph(1, 10, 5), { color: far, dim: 0 }, tf(x, -6, 0, 0, 0, 0, w / 2, h, 4));
    b.add(cone(w / 2.2, h * 1.4, 10), { color: 0xffb9de, dim: 1 }, tf(x, h * 0.5 - 6, 0));
    b.add(cone(w / 7, h * 0.42, 10), { color: 0xffffff, dim: 1, glow: 0.2 }, tf(x, h * 0.98 - 6, 0.5));
  }
  // Burg-Silhouetten mit Fenstern ↔ Cupcake-Burgen
  for (let i = 0; i < 7; i++) {
    const x = -105 + i * 35 + r() * 12;
    if (Math.abs(x + 28) < 18) continue;
    const n = 3 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) {
      const tx = x + (j - n / 2) * 5.5;
      const th = 22 + r() * 22;
      b.add(flat(5, th), { color: mid, dim: 0 }, tf(tx, th / 2 - 4, 8));
      b.add(cone(4.2, 9, 4), { color: mid, dim: 0 }, tf(tx, th + 0.5, 8, 0, Math.PI / 4, (r() - 0.5) * 0.3));
      for (let k = 0; k < 3; k++) b.add(flat(0.9, 1.4), { color: 0xffb43a, dim: 0, glow: 1 }, tf(tx + (r() - 0.5) * 2.5, 6 + r() * (th - 10), 8.6));
      b.add(cyl(3.2, 2.6, th * 0.7, 10), { color: j % 2 ? 0xfff0c8 : 0xffd6f0, dim: 1 }, tf(tx, th * 0.35 - 4, 8));
      b.add(sph(3.6, 10, 6), { color: B.gum[j % 5], dim: 1, glow: 0.15 }, tf(tx, th * 0.7 - 2, 8, 0, 0, 0, 1, 0.8, 1));
      b.add(sph(1, 8, 6), { color: B.cherry, dim: 1, glow: 0.4 }, tf(tx, th * 0.7 + 1.4, 8));
    }
  }
  // Riesenkreatur am Horizont (A: Kraken-Schatten mit Glühaugen ↔ B: freundliche Gummi-Krake)
  const cx = -28;
  b.add(sph(1, 14, 10), { color: 0x1a0a2c, dim: 0 }, tf(cx, 22, -4, 0, 0, 0, 15, 19, 6));
  for (const sx of [-1, 1]) b.add(sph(2.6, 10, 6), { color: 0xff2e63, dim: 0, glow: 1 }, tf(cx + sx * 6, 26, 2));
  b.add(sph(1, 14, 10), { color: 0xff8fd0, dim: 1, glow: 0.12 }, tf(cx, 22, -4, 0, 0, 0, 15, 19, 6));
  for (const sx of [-1, 1]) {
    b.add(sph(2.6, 10, 6), { color: 0xffffff, dim: 1, glow: 0.3 }, tf(cx + sx * 6, 26, 2));
    b.add(sph(1.3, 8, 6), { color: 0x2a1040, dim: 1 }, tf(cx + sx * 6, 26, 4));
  }
  b.add(new THREE.TorusGeometry(5, 0.8, 6, 16, Math.PI), { color: 0x2a1040, dim: 1 }, tf(cx, 19, 3, 0, 0, Math.PI));
  for (let i = 0; i < 6; i++) {
    const x = cx - 18 + i * 7;
    const arc = new THREE.TorusGeometry(7, 2.2 - i * 0.1, 6, 14, Math.PI * 1.1);
    const rot = i % 2 ? 0.4 : -0.4;
    b.add(arc.clone(), { color: 0x1a0a2c, dim: 0, sway: 0 }, tf(x, 4, 0, 0, 0, rot));
    b.add(arc, { color: B.jelly[i % 4], dim: 1, glow: 0.2 }, tf(x, 4, 0, 0, 0, rot));
  }
  // Mond mit Dimensionsriss ↔ Zucker-Sonne mit Donut-Ring
  const mx = 24;
  const my = 46;
  b.add(new THREE.CircleGeometry(11, 32), { color: 0xffe2a8, dim: 0, glow: 1 }, tf(mx, my, -10));
  for (let i = 0; i < 5; i++) b.add(new THREE.CircleGeometry(1.5 + r() * 2.5, 12), { color: 0xe8b878, dim: 0, glow: 0.8 }, tf(mx + (r() - 0.5) * 13, my + (r() - 0.5) * 13, -9.8));
  const crack: [number, number][] = [[-8, 6.5], [-3, 2], [-4.5, -1], [1.5, -3], [0, -6], [6, -8]];
  for (let i = 0; i < crack.length - 1; i++) {
    const [x1, y1] = crack[i];
    const [x2, y2] = crack[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    b.add(flat(len, 1.1), { color: 0x5ff0ff, dim: 0, glow: 1 }, tf(mx + (x1 + x2) / 2, my + (y1 + y2) / 2, -9.5, 0, 0, Math.atan2(y2 - y1, x2 - x1)));
  }
  b.add(new THREE.CircleGeometry(9.5, 32), { color: 0xfffbe0, dim: 1, glow: 1 }, tf(mx, my, -10));
  b.add(new THREE.TorusGeometry(14, 2.2, 8, 32), { color: 0xff9ad5, dim: 1, glow: 0.5 }, tf(mx, my, -10.5, 1.2, 0, 0.3));
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    b.add(flat(2.2, 0.7), { color: B.gum[i % 5], dim: 1, glow: 0.8 }, tf(mx + Math.cos(a) * 14, my + Math.sin(a) * 14 * Math.cos(1.2), -9, 0, 0, a * 3));
  }
  return b.build();
}
