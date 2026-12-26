// Uhrwerk-Stadt (A) und Rost-Ruine (B): dieselbe Stadt, B ist 1000 Jahre später.
// A = glänzende Messing-Stadt bei Nacht, Zahnräder ticken im Takt, Dampf, warme Fenster.
// B = verrostet, überwachsen, still: Moos, Ranken, Farne, Bäume wachsen aus den Türmen.
//   Uhrturm ↔ abgebrochener Turm mit Baum · Zahnrad ↔ halb versunkenes Rostrad
//   Kessel mit Dampf ↔ Rosttank mit Farnen · Gaslaterne ↔ verbogener Pfahl mit Ranke
// Zahnräder drehen sich ruckweise (Skin-Shader, Stil 2: aSway ±2/±3/±4 = Achse z/x/y).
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
  brass: 0xd9a441,
  brassDark: 0xa8772a,
  copper: 0xc46a32,
  patina: 0x4fa89a,
  iron: 0x2f3b5c,
  ironDark: 0x1b2a4a,
  stone: 0x46507a,
  stoneDark: 0x323a5c,
  window: 0xffcf6a,
  face: 0xfff1c8,
  steam: 0xe6ecf5,
  ground: 0x1e2846,
  groundTop: 0x2c3860,
  glass: 0x8ff0ff,
};
const B = {
  rust: 0xb8743c,
  rustLight: 0xd89a5a,
  rustDark: 0x8a5a38,
  moss: 0x6f9e48,
  mossLight: 0x9fcf5a,
  leaf: [0x5e9a3e, 0x7fbf4a, 0x4a8034],
  stone: 0xb0a890,
  stoneDark: 0x8a8474,
  flower: [0xf2d64a, 0xffffff, 0xe87a9a],
  bark: 0x7a5638,
  ground: 0x6a8f48,
  groundTop: 0x82a85a,
  faceDead: 0xe0dcc4,
  wall: 0x9c8a74,
  hole: 0x2a2018,
  streak: 0x8a4a22,
};

/** Achsen-Code fürs Ticken (Skin-Shader Stil 2), Vorzeichen = Drehrichtung. */
const SPIN_Z = 2;
const SPIN_X = 3;
export const SPIN_Y = 4;

let DETAIL = 1;
const seg = (n: number): number => Math.max(3, Math.round(n * DETAIL));
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d, 1, 1, d > 4 ? Math.ceil(d / 4) : 1);
const sph = (r: number, ws = 7, hs = 5): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs));
const cyl = (rt: number, rb: number, h: number, s = 8): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, seg(s));
const cone = (r: number, h: number, s = 6): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, s <= 4 ? s : seg(s));
const torus = (r: number, t: number, rs: number, ts: number): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, seg(rs), seg(ts));

/** Zahnrad in der xy-Ebene (Achse z), mittig. Eine Geometrie → dreht sich als Ganzes. */
function gearGeo(r: number, teeth: number, depth: number, hole = 0): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const p = (Math.PI * 2) / teeth;
  const rr = r * 0.8;
  for (let i = 0; i < teeth; i++) {
    const a = i * p;
    const pts: [number, number][] = [
      [rr, a],
      [r, a + 0.14 * p],
      [r, a + 0.4 * p],
      [rr, a + 0.54 * p],
    ];
    pts.forEach(([rad, ang], j) => {
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0 && j === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  if (hole > 0) {
    const h = new THREE.Path();
    h.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: hole > 0 ? 2 : 1 });
  g.translate(0, 0, -depth / 2);
  return g;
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
  /**
   * Zahnrad mit Nabe und Speichen (alle Teile dieselbe Mitte, damit sie gemeinsam ticken).
   * axis: 'z' = Fläche nach vorn, 'x' = Fläche zur Straße. spin: 0 = steht, ±1 = Drehrichtung.
   */
  gear(x: number, y: number, z: number, r: number, color: number, axis: 'x' | 'z', spin: number, o: { teeth?: number; depth?: number; tilt?: number; hub?: number; spokes?: boolean } = {}): void {
    const teeth = o.teeth ?? Math.min(DETAIL < 1 ? 10 : 18, Math.max(8, Math.round(r * 9)));
    const depth = o.depth ?? Math.max(0.12, r * 0.18);
    const code = spin === 0 ? 0 : Math.sign(spin) * (axis === 'z' ? SPIN_Z : SPIN_X);
    const ry = axis === 'x' ? Math.PI / 2 : 0;
    const tilt = o.tilt ?? 0;
    this.add(gearGeo(r, teeth, depth, o.spokes === false ? 0 : r * 0.55), color, tf(x, y, z, tilt, ry, 0), 0, code);
    const hubR = o.hub ?? r * 0.22;
    // Nabe: Zylinder entlang der Achse
    this.add(cyl(hubR, hubR, depth * 1.6, 8), A.brassDark === color ? A.brass : darker(color), tf(x, y, z, Math.PI / 2 + tilt, ry, 0), 0, code);
    if (o.spokes !== false) {
      for (let k = 0; k < 2; k++) this.add(box(r * 1.15, r * 0.14, depth * 0.8), color, tf(x, y, z, tilt, ry, (k * Math.PI) / 2), 0, code);
    }
  }
}

/** Pendel-Code für den Skin-Shader: 5 = schwingt um z (quer), 6 = um x (längs); Bruchteil = Drehpunkt-Abstand / 16 m. */
function pendCode(axis: 'z' | 'x', dy: number, dir = 1): number {
  return dir * ((axis === 'z' ? 5 : 6) + Math.min(0.99, dy / 16));
}

/** Pendel: Stange + Leuchtgewicht, Drehpunkt (x, py, z) im Gruppenraum. */
function pendulum(p: P, x: number, py: number, z: number, len: number, bob: number, rod: number, bobColor: number, axis: 'z' | 'x' = 'z'): void {
  p.add(box(0.14, len, 0.14), rod, tf(x, py - len / 2, z), 0, pendCode(axis, len / 2));
  const rx = axis === 'z' ? Math.PI / 2 : 0;
  const rz = axis === 'x' ? Math.PI / 2 : 0;
  p.add(cyl(bob, bob, bob * 0.35, 14), bobColor, tf(x, py - len, z, rx, 0, rz), 0.9, pendCode(axis, len));
  p.add(torus(bob, bob * 0.12, 4, 14), rod, tf(x, py - len, z, axis === 'z' ? 0 : 0, axis === 'x' ? Math.PI / 2 : 0, 0), 0, pendCode(axis, len));
}

function darker(c: number): number {
  const col = new THREE.Color(c).multiplyScalar(0.7);
  return col.getHex();
}

const at = (b: SkinBuilder, x: number, y: number, z: number, ry: number, s: number, dim: SkinDim, outline = 0): P =>
  new P(b, tf(x, y, z, 0, ry, 0, s, s, s), dim, outline);

// ================= Kulisse =================

/** Moos-Polster (B) – kleine Kugeln, wackeln leicht. */
function moss(p: P, x: number, y: number, z: number, s: number, r: () => number): void {
  p.add(sph(s, 5, 3), r() < 0.5 ? B.moss : B.mossLight, tf(x, y, z, 0, 0, 0, 1, 0.55, 1));
}

/** Hängende Ranke (B) aus 2–3 Gliedern, schwingt. */
function vine(p: P, x: number, y: number, z: number, len: number): void {
  p.add(box(0.08, len, 0.08), B.leaf[0], tf(x, y - len / 2, z), 0, 0.8);
  p.add(sph(0.14, 4, 3), B.leaf[1], tf(x, y - len, z), 0, 0.8);
}

/** Uhrturm ↔ abgebrochener Rost-Turm mit Baum oben drauf. Ziffernblatt zeigt nach face (+z bzw. Straße). */
function clockTower(b: SkinBuilder, x: number, z: number, h: number, side: number, r: () => number): void {
  const w = 1.8 + r() * 0.6;
  const fy = h - w * 0.75;
  const fx = -side * (w / 2 + 0.06); // Ziffernblatt auf der Straßenseite
  const a = at(b, x, 0, z, 0, 1, 0);
  a.add(box(w, h, w), A.stone, tf(0, h / 2, 0));
  a.add(box(w * 1.12, 0.3, w * 1.12), A.brassDark, tf(0, h * 0.35, 0));
  a.add(box(w * 1.15, 0.35, w * 1.15), A.brass, tf(0, h, 0));
  for (let i = 0; i < 3; i++) a.add(box(0.06, 0.5, 0.3), A.window, tf(-side * (w / 2 + 0.02), h * (0.15 + i * 0.12), (i - 1) * 0.5), 1);
  // Ziffernblatt mit Messing-Ring und tickenden Zeigern (Zeiger mittig gebaut → drehen um die Mitte)
  a.add(cyl(w * 0.4, w * 0.4, 0.1, 14), A.face, tf(fx, fy, 0, 0, 0, Math.PI / 2), 0.85);
  a.add(torus(w * 0.4, 0.07, 4, 14), A.brass, tf(fx - side * 0.02, fy, 0, 0, Math.PI / 2, 0));
  a.add(box(0.05, w * 0.62, 0.08), A.ironDark, tf(fx - side * 0.07, fy, 0), 0, -side * SPIN_X);
  a.add(box(0.05, 0.08, w * 0.45), A.ironDark, tf(fx - side * 0.09, fy, 0), 0, side * SPIN_X);
  // Dach: Kupfer-Spitze mit Patina, Wetterfahne
  a.add(cone(w * 0.85, h * 0.32, 4), A.patina, tf(0, h + 0.17 + h * 0.16, 0, 0, Math.PI / 4, 0));
  a.add(sph(0.16, 5, 4), A.brass, tf(0, h + 0.2 + h * 0.32, 0), 0.6);

  // B: Turm abgebrochen bei ~70 %, Rost, Ziffernblatt tot, Baum oben, Ranken
  const hb = h * (0.62 + r() * 0.12);
  const g = at(b, x, 0, z, 0, 1, 1);
  g.add(box(w, hb, w), B.stone, tf(0, hb / 2, 0));
  g.add(box(w * 0.5, 0.6, w * 0.6), B.stoneDark, tf(w * 0.2, hb + 0.2, -w * 0.15, 0.2, 0, 0.3));
  g.add(box(w * 1.12, 0.3, w * 1.12), B.rust, tf(0, h * 0.35, 0));
  const fyb = Math.min(fy, hb - w * 0.5);
  g.add(cyl(w * 0.4, w * 0.4, 0.1, 14), B.faceDead, tf(fx, fyb, 0, 0, 0, Math.PI / 2));
  g.add(torus(w * 0.4, 0.07, 4, 14), B.rustDark, tf(fx - side * 0.02, fyb, 0, 0, Math.PI / 2, 0));
  g.add(box(0.05, w * 0.55, 0.08), B.rustDark, tf(fx - side * 0.07, fyb - w * 0.1, 0.05, 0.4, 0, 0));
  // Baum aus der Spitze
  g.add(cyl(0.12, 0.2, 1.6, 6), B.bark, tf(0, hb + 0.8, 0, 0, 0, 0.15));
  g.add(sph(1.1, 7, 5), B.leaf[1], tf(0.2, hb + 1.9, 0, 0, 0, 0, 1.2, 0.8, 1.1), 0, 0.4);
  g.add(sph(0.7, 6, 4), B.leaf[0], tf(-0.5, hb + 1.5, 0.4), 0, 0.4);
  for (let i = 0; i < 3; i++) vine(g, -side * (w / 2 + 0.05), hb - 0.1, (i - 1) * 0.55, 1.2 + r() * 1.6);
  moss(g, 0, hb, 0, w * 0.5, r);
}

/** Zahnrad am Mast (dreht) ↔ halb versunkenes Rostrad mit Moos. */
function gearPost(b: SkinBuilder, x: number, z: number, side: number, r: () => number): void {
  const rad = 0.9 + r() * 0.7;
  const y = rad + 0.3;
  const a = at(b, x, 0, z, 0, 1, 0);
  a.add(box(0.3, y, 0.3), A.ironDark, tf(side * 0.3, y / 2, 0));
  a.gear(0, y, 0, rad, r() < 0.5 ? A.brass : A.copper, 'x', r() < 0.5 ? 1 : -1);
  // kleines Gegenrad greift ein
  const r2 = rad * 0.45;
  a.gear(0.05, y + rad + r2 * 0.75, -rad * 0.35, r2, A.brassDark, 'x', -1, { spokes: false });
  const g = at(b, x, 0, z, 0, 1, 1);
  g.gear(0, rad * 0.35, 0, rad, B.rust, 'x', 0, { tilt: 0.35 });
  moss(g, 0, 0, rad * 0.4, rad * 0.55, r);
  moss(g, 0.2, 0, -rad * 0.6, rad * 0.4, r);
  g.add(cone(0.25, 0.9, 5), B.leaf[2], tf(0.3, 0.45, 0.8, 0.2, 0, 0.2));
  g.add(cone(0.22, 0.8, 5), B.leaf[1], tf(-0.2, 0.4, 0.9, -0.2, 0, -0.2));
}

/** Kessel mit Manometer und Schornstein-Dampf ↔ Rosttank mit Farnen. */
function boiler(b: SkinBuilder, x: number, z: number, side: number, r: () => number): void {
  const h = 1.6 + r() * 0.6;
  const a = at(b, x, 0, z, 0, 1, 0);
  a.add(cyl(0.75, 0.75, h, 10), A.copper, tf(0, h / 2, 0));
  a.add(torus(0.76, 0.06, 4, 12), A.brass, tf(0, h * 0.25, 0, Math.PI / 2, 0, 0));
  a.add(torus(0.76, 0.06, 4, 12), A.brass, tf(0, h * 0.75, 0, Math.PI / 2, 0, 0));
  a.add(sph(0.75, 10, 4), A.copper, tf(0, h, 0, 0, 0, 0, 1, 0.45, 1));
  a.add(cyl(0.18, 0.18, 0.08, 10), A.face, tf(-side * 0.76, h * 0.55, 0, 0, 0, Math.PI / 2), 0.9);
  a.add(box(0.03, 0.03, 0.14), D, tf(-side * 0.81, h * 0.55, 0.02, 0.6, 0, 0), 1, side * SPIN_X);
  a.add(cyl(0.14, 0.18, 1.4, 6), A.ironDark, tf(0.25, h + 0.7, -0.1));
  // Dampfwolken (wackeln, hell)
  for (let i = 0; i < 3; i++) a.add(sph(0.3 + i * 0.12, 6, 4), A.steam, tf(0.3 + i * 0.15, h + 1.6 + i * 0.5, -0.1), 0.35, 1);
  // Rohr zum Boden mit Ventilrad
  a.add(cyl(0.08, 0.08, 1.2, 6), A.brass, tf(-side * 0.7, 0.6, 0.5, 0, 0, side * 0.6));
  a.gear(-side * 0.95, 0.45, 0.55, 0.18, D, 'x', 0, { spokes: false, teeth: 6 });
  const g = at(b, x, 0, z, 0, 1, 1);
  g.add(cyl(0.75, 0.75, h, 10), B.rust, tf(0, h / 2, 0, 0, 0, 0.06));
  g.add(torus(0.76, 0.06, 4, 12), B.rustDark, tf(0, h * 0.25, 0, Math.PI / 2, 0, 0));
  g.add(sph(0.75, 10, 4), B.rustLight, tf(0, h, 0, 0, 0, 0, 1, 0.45, 1));
  g.add(cyl(0.14, 0.18, 0.6, 6), B.rustDark, tf(0.25, h + 0.3, -0.1, 0.3, 0, 0));
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + r();
    g.add(cone(0.22, 1.0 + r() * 0.5, 5), B.leaf[i % 3], tf(Math.cos(ang) * 0.85, 0.45, Math.sin(ang) * 0.85, Math.sin(ang) * 0.4, 0, -Math.cos(ang) * 0.4), 0, 0.5);
  }
  moss(g, 0, h + 0.15, 0, 0.5, r);
}

/** Gaslaterne ↔ verbogener Rostpfahl mit Ranke und Blüten. */
function gasLamp(b: SkinBuilder, x: number, z: number, side: number): void {
  const a = at(b, x, 0, z, 0, 1, 0);
  a.add(cyl(0.06, 0.1, 3.2, 6), A.ironDark, tf(0, 1.6, 0));
  a.add(torus(0.1, 0.04, 3, 8), A.brass, tf(0, 0.6, 0, Math.PI / 2, 0, 0));
  a.add(box(0.7, 0.06, 0.06), A.ironDark, tf(-side * 0.3, 3.15, 0));
  a.add(cyl(0.18, 0.14, 0.4, 6), A.window, tf(-side * 0.6, 2.85, 0), 1);
  a.add(cone(0.26, 0.22, 6), A.brass, tf(-side * 0.6, 3.15, 0));
  const g = at(b, x, 0, z, 0, 1, 1);
  g.add(cyl(0.06, 0.1, 2.2, 6), B.rustDark, tf(0, 1.1, 0, 0, 0, side * 0.12));
  g.add(cyl(0.05, 0.06, 1.2, 6), B.rust, tf(-side * 0.35, 2.4, 0, 0, 0, side * 0.9));
  for (let i = 0; i < 5; i++) g.add(sph(0.12, 4, 3), B.leaf[i % 3], tf(Math.sin(i * 2.1) * 0.12, 0.4 + i * 0.4, Math.cos(i * 2.1) * 0.12), 0, 0.3);
  g.add(sph(0.08, 4, 3), B.flower[0], tf(0.1, 1.5, 0.12));
  g.add(sph(0.08, 4, 3), B.flower[2], tf(-0.1, 1.0, -0.1));
}

/** Kisten und Werkzeug ↔ Busch mit Blumen. */
function crates(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const a = at(b, x, 0, z, r() * 0.6, 1, 0);
  a.add(box(0.8, 0.7, 0.8), A.brassDark, tf(0, 0.35, 0));
  a.add(box(0.84, 0.08, 0.84), A.brass, tf(0, 0.6, 0));
  a.add(box(0.6, 0.55, 0.6), A.copper, tf(0.15, 0.97, 0.05, 0, 0.4, 0));
  a.gear(0.7, 0.04, 0.2, 0.4, A.brass, 'z', 0, { tilt: Math.PI / 2, spokes: false });
  const g = at(b, x, 0, z, r() * 0.6, 1, 1);
  g.add(sph(0.7, 6, 4), B.leaf[Math.floor(r() * 3)], tf(0, 0.4, 0, 0, 0, 0, 1.2, 0.8, 1), 0, 0.3);
  g.add(sph(0.5, 6, 4), B.leaf[1], tf(0.5, 0.35, 0.2), 0, 0.3);
  for (let i = 0; i < 4; i++) g.add(sph(0.07, 4, 3), B.flower[i % 3], tf((r() - 0.5) * 1.1, 0.75 + r() * 0.2, (r() - 0.5) * 0.8));
  g.add(box(0.8, 0.5, 0.8), B.rustDark, tf(-0.6, 0.15, -0.3, 0.3, 0.5, 0.2));
}

/**
 * Stadthaus: A = Messing-Fassade mit warmen Fenstern. B = DASSELBE Haus 1000 Jahre später:
 * gleiche Form, Dach eingebrochen, Rostfahnen unter jedem Fenster, leere dunkle Fensterhöhlen,
 * Efeu klettert die Fassade hoch, oben wächst ein Baum.
 */
function townHouse(b: SkinBuilder, x: number, z: number, w: number, h: number, side: number, r: () => number): void {
  const d = 3 + r();
  const fx = -side * (w / 2 + 0.02); // Fassade zur Straße
  const a = at(b, x, 0, z, 0, 1, 0);
  const g = at(b, x, 0, z, 0, 1, 1);
  const stoneA = r() < 0.5 ? A.stone : A.stoneDark;
  a.add(box(w, h, d), stoneA, tf(0, h / 2, 0));
  a.add(box(w * 1.06, 0.3, d * 1.06), A.brassDark, tf(0, h, 0));
  a.add(box(w * 0.9, h * 0.25, d * 0.9), A.iron, tf(0, h + h * 0.125 + 0.15, 0));
  // B: Mauern gleich hoch, Dach halb eingestürzt (schräge Platte)
  g.add(box(w, h * 0.96, d), B.wall, tf(0, (h * 0.96) / 2, 0));
  g.add(box(w * 1.06, 0.3, d * 0.6), B.rustDark, tf(0, h * 0.96, d * 0.22));
  g.add(box(w * 0.9, 0.25, d * 0.7), B.rust, tf(side * 0.2, h * 0.85, -d * 0.1, 0.25, 0, side * 0.35));
  const rows = Math.max(2, Math.floor(h / 1.6));
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < 3; i++) {
      const wy = 1 + j * 1.6;
      const wz = (i - 1) * d * 0.3;
      const lit = r() > 0.25;
      if (lit) a.add(box(0.06, 0.7, 0.45), A.window, tf(fx, wy, wz), 1);
      else a.add(box(0.06, 0.7, 0.45), A.ironDark, tf(fx, wy, wz));
      // B: leere Fensterhöhle + Rostfahne darunter
      g.add(box(0.06, 0.7, 0.45), B.hole, tf(fx, wy, wz));
      if ((i + j) % 2 === 0) g.add(box(0.05, 1.0, 0.16), B.streak, tf(fx * 1.003, wy - 0.85, wz));
    }
  }
  // Efeu: grüne Platten klettern von unten die Fassade hoch (wackeln leicht)
  const ivyH = h * (0.45 + r() * 0.45);
  for (let k = 0; k < 3; k++) {
    const iz = (r() - 0.5) * d * 0.7;
    const ih = ivyH * (0.5 + r() * 0.5);
    g.add(box(0.08, ih, 0.6 + r() * 0.7), B.leaf[k % 3], tf(fx * 1.006, ih / 2, iz), 0, 0.15);
  }
  // Fassaden-Zahnrad: A tickt, B festgerostet und schief
  a.gear(-side * (w / 2 + 0.1), h - 0.9, 0, 0.7, A.brass, 'x', side, { depth: 0.12 });
  g.gear(-side * (w / 2 + 0.12), h - 1.1, 0.15, 0.7, B.rust, 'x', 0, { depth: 0.12, tilt: 0.5 });
  if (r() < 0.6) {
    a.add(cyl(0.15, 0.18, 1.6, 6), A.copper, tf(w * 0.25, h + h * 0.25 + 0.9, d * 0.25));
    g.add(cyl(0.15, 0.18, 0.9, 6), B.rustDark, tf(w * 0.25, h + 0.3, d * 0.25, 0.3, 0, 0.2));
  }
  // Baum wächst aus dem eingestürzten Dach
  if (r() < 0.6) {
    g.add(cyl(0.14, 0.2, 2, 6), B.bark, tf(-side * 0.3, h + 0.6, -d * 0.15));
    g.add(sph(1.2, 7, 5), B.leaf[1], tf(-side * 0.3, h + 2, -d * 0.15, 0, 0, 0, 1.2, 0.85, 1.2), 0, 0.3);
  }
}


// ================= Fabrikviertel (jeder zweite Block): Schlote, Gießerei, Kräne ↔ überflutete Ruine =================

const MOLTEN = 0xffa040;
const WATER = 0x8fd4e0;

/** Schornstein mit Rauchfahne ↔ abgebrochener Schlot, aus dem ein Baum wächst. */
function chimney(b: SkinBuilder, x: number, z: number, h: number, r: () => number): void {
  const rb = 0.9 + r() * 0.3;
  const a = at(b, x, 0, z, 0, 1, 0);
  a.add(cyl(rb * 0.7, rb, h, 9), A.stoneDark, tf(0, h / 2, 0));
  for (let i = 1; i < 4; i++) a.add(torus(rb * (1 - i * 0.075), 0.09, 3, 10), A.brassDark, tf(0, (h * i) / 4, 0, Math.PI / 2, 0, 0));
  a.add(torus(rb * 0.72, 0.16, 3, 10), A.copper, tf(0, h, 0, Math.PI / 2, 0, 0));
  a.add(torus(rb * 0.72, 0.07, 3, 10), MOLTEN, tf(0, h - 0.5, 0, Math.PI / 2, 0, 0), 0.9);
  // Rauch quillt in dicken Ballen hoch (wackelt)
  for (let i = 0; i < 4; i++) a.add(sph(0.7 + i * 0.35, 6, 4), A.steam, tf(i * 0.5, h + 0.9 + i * 1.1, -i * 0.3), 0.3, 1);
  const g = at(b, x, 0, z, 0, 1, 1);
  const hb = h * (0.45 + r() * 0.15);
  g.add(cyl(rb * 0.82, rb, hb, 9), B.stoneDark, tf(0, hb / 2, 0));
  g.add(cone(rb * 0.6, 0.9, 5), B.stone, tf(rb * 0.3, hb + 0.3, 0, 0, 0, 0.4));
  g.add(torus(rb * 0.92, 0.09, 3, 10), B.rust, tf(0, hb * 0.5, 0, Math.PI / 2, 0, 0));
  g.add(cyl(0.12, 0.2, 2, 6), B.bark, tf(0, hb + 1, 0));
  g.add(sph(1.3, 7, 5), B.leaf[r() < 0.5 ? 0 : 1], tf(0, hb + 2.3, 0, 0, 0, 0, 1.1, 0.8, 1.1), 0, 0.35);
  for (let i = 0; i < 3; i++) vine(g, Math.cos(i * 2.1) * rb * 0.85, hb - 0.2, Math.sin(i * 2.1) * rb * 0.85, 1.2 + r() * 1.8);
}

/** Gießerei-Halle: Sägezahndach, glühende Tore zur Straße ↔ eingestürzt, Tore voller Farn, Wasser davor. */
function foundry(b: SkinBuilder, x: number, z: number, side: number, r: () => number): void {
  const w = 5;
  const d = 9;
  const h = 4.2;
  const fx = -side * (w / 2 + 0.03);
  const a = at(b, x, 0, z, 0, 1, 0);
  a.add(box(w, h, d), A.iron, tf(0, h / 2, 0));
  // Sägezahn-Dach mit leuchtenden Oberlichtern
  for (let i = 0; i < 3; i++) {
    const zz = -d / 3 + (i * d) / 3;
    a.add(box(w, 0.25, d / 3 + 0.2), A.brassDark, tf(0, h + 0.75, zz - 0.2, -0.55, 0, 0));
    a.add(box(w * 0.9, 1.2, 0.08), A.window, tf(0, h + 0.6, zz + d / 6 - 0.15), 0.8);
  }
  // Drei Tore glühen (flüssiges Metall dahinter)
  for (let i = -1; i <= 1; i++) {
    a.add(box(0.08, 2.6, 1.6), MOLTEN, tf(fx, 1.3, i * 2.8), 1);
    a.add(cyl(0.8, 0.8, 0.1, 10, ), MOLTEN, tf(fx, 2.6, i * 2.8, 0, 0, Math.PI / 2), 1);
    a.add(box(0.12, 0.25, 1.9), A.brass, tf(fx * 1.01, 3.5, i * 2.8));
  }
  // Funkenregen über dem mittleren Tor (wackelt)
  for (let i = 0; i < 4; i++) a.add(sph(0.08, 3, 2), 0xffe08a, tf(fx - side * (0.4 + i * 0.25), 2.9 - i * 0.5, (r() - 0.5) * 0.8), 1, 1.4, 0);
  a.add(cyl(0.3, 0.35, 3, 7), A.copper, tf(w * 0.2, h + 2, -d * 0.3));
  for (let i = 0; i < 2; i++) a.add(sph(0.5 + i * 0.3, 5, 4), A.steam, tf(w * 0.2 + i * 0.3, h + 3.9 + i * 0.8, -d * 0.3), 0.3, 1);
  // B: dieselbe Halle, Dach eingestürzt, Tore dunkel und zugewachsen, Wasser steht davor
  const g = at(b, x, 0, z, 0, 1, 1);
  g.add(box(w, h * 0.92, d), B.wall, tf(0, (h * 0.92) / 2, 0));
  g.add(box(w, 0.25, d / 3), B.rust, tf(0, h + 0.4, -d / 3, -0.55, 0, 0));
  g.add(box(w * 0.8, 0.25, d / 3), B.rustDark, tf(side * 0.3, h * 0.6, d * 0.1, 0.7, 0, side * 0.3));
  for (let i = -1; i <= 1; i++) {
    g.add(box(0.08, 2.6, 1.6), B.hole, tf(fx, 1.3, i * 2.8));
    for (let k = 0; k < 3; k++) g.add(cone(0.2, 0.9 + r() * 0.5, 5), B.leaf[k], tf(fx - side * 0.15, 0.4, i * 2.8 + (k - 1) * 0.5, 0, 0, side * (0.3 - k * 0.3)), 0, 0.5);
    g.add(box(0.05, 1.2, 0.18), B.streak, tf(fx * 1.003, 3.0, i * 2.8 + 0.6));
  }
  for (let k = 0; k < 2; k++) g.add(box(0.08, h * (0.5 + r() * 0.4), 1.2), B.leaf[k], tf(fx * 1.006, h * 0.35, (k - 0.5) * 5), 0, 0.15);
  g.add(box(2.2, 0.05, d * 0.9), WATER, tf(fx - side * 1.1, 0.03, 0), 0.35);
  for (let i = 0; i < 4; i++) g.add(cyl(0.3, 0.3, 0.04, 7), B.leaf[i % 3], tf(fx - side * (0.5 + r() * 1.4), 0.07, (r() - 0.5) * d * 0.8));
  g.add(sph(1.4, 7, 5), B.leaf[1], tf(0, h + 0.6, d * 0.2, 0, 0, 0, 1.3, 0.7, 1.2), 0, 0.3);
}

/** Baukran: Gittermast, Ausleger neben der Straße, Kiste pendelt ↔ umgestürzter Kran im Gras. */
function crane(b: SkinBuilder, x: number, z: number, side: number, r: () => number): void {
  const H = 13;
  const jib = 8;
  const a = at(b, x, 0, z, 0, 1, 0);
  for (const [cx, cz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) a.add(box(0.12, H, 0.12), A.brassDark, tf(cx, H / 2, cz));
  for (let i = 0; i < 6; i++) a.add(box(0.08, 1.6, 0.08), A.brass, tf(-side * 0.5, 1 + i * 2.1, 0, 0.6 * (i % 2 ? 1 : -1), 0, 0));
  a.add(box(1.4, 1.1, 1.4), A.copper, tf(0, H + 0.4, 0));
  a.add(box(0.06, 0.4, 0.6), A.window, tf(-side * 0.71, H + 0.45, 0), 1);
  // Ausleger zeigt nach hinten (weg von der Straße bleibt unten frei: alles > 12 m)
  a.add(box(jib, 0.35, 0.5), A.brassDark, tf(-side * (jib / 2 - 1), H + 1.1, 0));
  a.add(box(3, 0.9, 0.9), A.ironDark, tf(side * 2, H + 0.9, 0));
  a.add(sph(0.18, 4, 3), MOLTEN, tf(-side * (jib - 1.1), H + 1.45, 0), 1, 0, 0);
  // Pendelnde Kiste am Seil (schwingt im Beat)
  const hx = -side * (jib - 1.6);
  const len = 5;
  a.add(box(0.05, len, 0.05), A.ironDark, tf(hx, H + 0.9 - len / 2, 0), 0, pendCode('x', len / 2));
  a.add(box(1.3, 1, 1.3), A.copper, tf(hx, H + 0.4 - len, 0), 0, pendCode('x', len + 0.5));
  a.gear(hx, H + 0.4 - len, 0.68, 0.35, A.brass, 'z', 0, { spokes: false, teeth: 8 });
  // B: Kran umgestürzt, Mast liegt quer im Gras, Kiste aufgeplatzt mit Blumen
  const g = at(b, x, 0, z, 0, 1, 1);
  g.add(box(0.5, H * 0.35, 0.5), B.rustDark, tf(0, H * 0.17, 0, 0, 0, side * 0.12));
  g.add(box(1.0, 0.8, H * 0.6), B.rust, tf(side * 1.2, 0.4, -H * 0.3 - 0.4, 0, 0, 0.1));
  g.add(box(0.4, 0.35, jib), B.rustDark, tf(side * 2.6, 0.25, -H * 0.6 - jib / 2, 0, 0.25, 0));
  for (let i = 0; i < 4; i++) vine(g, side * 1.2, 0.8, -1 - i * 1.6, 0.6);
  g.add(box(1.3, 0.7, 1.3), B.rustLight, tf(-side * 0.8, 0.35, 1.4, 0, 0.5, 0.1));
  for (let i = 0; i < 4; i++) g.add(sph(0.12, 4, 3), B.flower[i % 3], tf(-side * 0.8 + (r() - 0.5) * 0.8, 0.85, 1.4 + (r() - 0.5) * 0.8));
  moss(g, 0, H * 0.35, 0, 0.5, r);
}

// ================= Wahrzeichen: ein großes Bauwerk pro Block =================
// Unterkanten über der Strecke liegen über 8 m (höchster Sprung von der Rampe ≈ 5,5 m).

/** Riesen-Uhrring um die Straße: Stundenmarken, Uhr im Scheitel, Pendel schwingt über dir. */
function clockGate(b: SkinBuilder, z: number): void {
  const R = 7.6;
  const CY = 3.6;
  const a = at(b, 0, 0, z, 0, 1, 0);
  a.add(new THREE.TorusGeometry(R, 0.55, 6, 40, Math.PI * 1.36), A.brass, tf(0, CY, 0, 0, 0, -Math.PI * 0.18));
  a.add(new THREE.TorusGeometry(R - 0.75, 0.16, 4, 36, Math.PI * 1.36), A.window, tf(0, CY, 0.1, 0, 0, -Math.PI * 0.18), 0.9);
  for (let i = 0; i < 12; i++) {
    const ang = Math.PI / 2 + (i / 12) * Math.PI * 2;
    const y = CY + Math.sin(ang) * (R + 0.2);
    if (y < 0.5) continue;
    a.add(box(0.5, i % 3 ? 1.0 : 1.8, 0.5), i % 3 ? A.brassDark : A.face, tf(Math.cos(ang) * (R + 0.2), y, 0.35, 0, 0, ang - Math.PI / 2), i % 3 ? 0 : 0.9);
  }
  // Uhr im Scheitel mit tickenden Zeigern
  const top = CY + R + 0.4;
  a.add(cyl(2.3, 2.3, 0.4, 20), A.face, tf(0, top + 1.2, 0, Math.PI / 2, 0, 0), 0.8);
  a.add(torus(2.35, 0.25, 4, 20), A.brass, tf(0, top + 1.2, 0.2));
  a.add(box(0.18, 3.4, 0.12), A.ironDark, tf(0, top + 1.2, 0.35), 0, SPIN_Z);
  a.add(box(2.4, 0.22, 0.12), A.ironDark, tf(0, top + 1.2, 0.45), 0, -SPIN_Z);
  // Pendel unter dem Scheitel (Gewicht bleibt über 8 m)
  pendulum(a, 0, top - 0.6, 0.2, 3.4, 0.85, A.brass, A.window);
  // Zahnräder an den Füßen
  for (const sx of [-1, 1]) {
    a.gear(sx * 7.4, 2.6, -0.6, 2.4, sx < 0 ? A.copper : A.brassDark, 'z', sx, { depth: 0.4 });
    a.add(box(1.6, 0.8, 1.6), A.ironDark, tf(sx * 7.4, 0.4, -0.6));
  }
  // B: der Ring ist zerbrochen, ein Bogenstück liegt neben der Straße, Ranken, Baum
  const g = at(b, 0, 0, z, 0, 1, 1);
  g.add(new THREE.TorusGeometry(R, 0.55, 6, 24, Math.PI * 0.55), B.rust, tf(0, CY, 0, 0, 0, Math.PI * 0.42));
  g.add(new THREE.TorusGeometry(R, 0.55, 6, 14, Math.PI * 0.3), B.rustDark, tf(9.5, 0.2, 2, Math.PI / 2 - 0.15, 0, 0.3));
  for (let i = 0; i < 7; i++) {
    const ang = Math.PI * 0.45 + i * 0.22;
    vine(g, Math.cos(ang) * R, CY + Math.sin(ang) * R - 0.4, 0.3, 1.2 + (i % 3) * 0.9);
  }
  g.add(cyl(2.3, 2.3, 0.4, 16), B.faceDead, tf(-8.8, 0.6, 1.5, 0.3, 0, 1.2));
  g.gear(7.4, 1.6, -0.6, 2.4, B.rust, 'z', 0, { depth: 0.4, tilt: 0.5 });
  g.add(cyl(0.3, 0.45, 6, 6), B.bark, tf(-7.2, 3, -1));
  g.add(sph(2.6, 8, 5), B.leaf[1], tf(-7.2, 6.8, -1, 0, 0, 0, 1.2, 0.8, 1.2), 0, 0.3);
  g.add(sph(1.8, 7, 4), B.leaf[0], tf(-6, 5.6, 0.6), 0, 0.3);
}

/** Zahnrad-Brücke: Stahlbrücke quer über die Straße, Riesenräder in den Pfeilern drehen zur Straße hin. */
function gearBridge(b: SkinBuilder, z: number): void {
  const Y = 9;
  const X = 8.5;
  const a = at(b, 0, 0, z, 0, 1, 0);
  for (const sx of [-1, 1]) {
    a.add(box(2.4, Y + 1.5, 2.4), A.iron, tf(sx * X, (Y + 1.5) / 2, 0));
    a.add(box(2.7, 0.4, 2.7), A.brass, tf(sx * X, Y + 1.5, 0));
    a.add(cone(1.6, 2.2, 4), A.patina, tf(sx * X, Y + 2.8, 0, 0, Math.PI / 4, 0));
    a.gear(sx * (X - 1.35), 4.4, 0, 3.6, A.brass, 'x', sx, { depth: 0.35, teeth: 18 });
    a.gear(sx * (X - 1.3), 8.4, 1.6, 1.4, A.copper, 'x', -sx, { depth: 0.3 });
    for (let i = 0; i < 3; i++) a.add(box(0.06, 0.6, 0.4), A.window, tf(sx * (X - 1.23), 1 + i * 1.1, -0.9), 1);
  }
  // Fachwerkträger
  a.add(box(X * 2, 0.5, 1.6), A.ironDark, tf(0, Y, 0));
  a.add(box(X * 2, 0.3, 1.6), A.brassDark, tf(0, Y + 1.6, 0));
  for (let i = -3; i <= 3; i++) {
    a.add(box(0.2, 1.8, 0.2), A.iron, tf(i * 2.2 + 1.1, Y + 0.8, 0.75, 0, 0, i % 2 ? 0.6 : -0.6));
    a.add(box(0.2, 0.3, 0.2), A.window, tf(i * 2.2, Y - 0.2, 0.82), 1);
  }
  // Leuchtband unter der Brücke + kleine Zahnräder auf dem Träger
  a.add(box(X * 2 - 2.6, 0.12, 0.2), A.window, tf(0, Y - 0.06, 0.8), 1);
  for (let i = -2; i <= 2; i++) a.gear(i * 2.6, Y + 2.4, 0, 0.75, i % 2 ? A.copper : A.brass, 'z', i % 2 ? 1 : -1, { depth: 0.25, spokes: false });
  // B: Brücke in der Mitte durchgebrochen, eine Hälfte hängt außerhalb der Straße herab
  const g = at(b, 0, 0, z, 0, 1, 1);
  for (const sx of [-1, 1]) {
    g.add(box(2.4, Y + 1.5, 2.4), B.stone, tf(sx * X, (Y + 1.5) / 2, 0));
    g.gear(sx * (X - 1.35), 4.4, 0, 3.6, B.rust, 'x', 0, { depth: 0.35, teeth: 18, tilt: 0.12 });
    moss(g, sx * X, Y + 1.5, 0, 1.4, rng(3));
    for (let i = 0; i < 3; i++) vine(g, sx * (X - 1.25), Y + 1.2, -0.8 + i * 0.8, 1.5 + i);
  }
  g.add(box(X - 1.5, 0.5, 1.6), B.rust, tf(-X / 2 - 0.5, Y, 0, 0, 0, 0.04));
  g.add(box(X - 1.5, 0.5, 1.6), B.rustDark, tf(X - 0.8, Y - 3.2, 0, 0, 0, 1.25));
  for (let i = 0; i < 4; i++) vine(g, -X + 2 + i * 1.6, Y - 0.2, 0.8, 1.4 + (i % 2) * 1.2);
  g.add(sph(1.6, 7, 4), B.leaf[1], tf(-X + 2.5, Y + 0.8, 0, 0, 0, 0, 1.3, 0.7, 1), 0, 0.3);
}

/** Riesen-Uhrturm direkt an der Straße: großes Ziffernblatt nach vorn, Pendel im Glaskasten. */
function grandTower(b: SkinBuilder, z: number, side: number): void {
  const X = side * 10.5;
  const H = 20;
  const W = 5;
  const a = at(b, X, 0, z, 0, 1, 0);
  a.add(box(W, H, W), A.stone, tf(0, H / 2, 0));
  a.add(box(W + 0.5, 0.5, W + 0.5), A.brass, tf(0, 6, 0));
  a.add(box(W + 0.7, 0.6, W + 0.7), A.brass, tf(0, H, 0));
  // Glaskasten mit Pendel (zur Straße hin)
  const gx = -side * (W / 2 + 0.05);
  a.add(box(0.1, 4.6, 3.2), A.glass, tf(gx, 1.0, 0), 0.25);
  pendulum(a, gx - side * 0.3, 5.4, 0, 3.4, 0.7, A.brass, A.window, 'x');
  // Ziffernblätter: nach vorn (+z) und zur Straße
  for (const [fx, fz, rx, rz] of [[0, W / 2 + 0.1, Math.PI / 2, 0], [gx, 0, 0, Math.PI / 2]] as const) {
    a.add(cyl(2.1, 2.1, 0.2, 20), A.face, tf(fx, H - 3.2, fz, rx, 0, rz), 0.85);
    a.add(torus(2.15, 0.2, 4, 20), A.brass, tf(fx * 1.01, H - 3.2, fz * 1.01, 0, rz ? Math.PI / 2 : 0, 0));
    const code = rz ? SPIN_X : SPIN_Z;
    const off = rz ? [-side * 0.15, 0] : [0, 0.15];
    a.add(box(rz ? 0.1 : 0.16, 3.0, rz ? 0.16 : 0.1), A.ironDark, tf(fx + off[0], H - 3.2, fz + off[1]), 0, code);
    a.add(box(rz ? 0.1 : 2.0, rz ? 0.18 : 0.18, rz ? 2.0 : 0.1), A.ironDark, tf(fx + off[0] * 1.5, H - 3.2, fz + off[1] * 1.5), 0, -code);
  }
  for (let j = 0; j < 4; j++) a.add(box(0.08, 1.0, 0.6), A.window, tf(gx, 8 + j * 2, (j % 2 ? 1 : -1) * 1.2), 1);
  // Glockenstuhl + Kupferhelm
  a.add(box(W * 0.7, 2.4, W * 0.7), A.ironDark, tf(0, H + 1.5, 0));
  a.add(cone(0.9, 1.1, 10), A.brass, tf(0, H + 1.4, 0), 0.4, 0.5);
  a.add(cone(W * 0.75, 5, 4), A.patina, tf(0, H + 5.2, 0, 0, Math.PI / 4, 0));
  a.add(sph(0.35, 6, 4), A.window, tf(0, H + 7.9, 0), 1);
  // B: Turm bei 60 % abgebrochen, Ziffernblatt gesprungen, riesiger Baum
  const g = at(b, X, 0, z, 0, 1, 1);
  const hb = H * 0.62;
  g.add(box(W, hb, W), B.stone, tf(0, hb / 2, 0));
  g.add(box(W * 0.5, 2.4, W * 0.4), B.stoneDark, tf(-W * 0.2, hb + 1, W * 0.25, 0, 0, 0.15));
  g.add(box(W + 0.5, 0.5, W + 0.5), B.rust, tf(0, 6, 0));
  g.add(cyl(2.1, 2.1, 0.2, 16), B.faceDead, tf(0, hb - 2.6, W / 2 + 0.1, Math.PI / 2, 0, 0.3));
  g.add(box(0.16, 2.6, 0.1), B.rustDark, tf(0.4, hb - 3.2, W / 2 + 0.25, 0, 0, 0.6));
  g.add(cyl(0.5, 0.8, 6, 7), B.bark, tf(0, hb + 3, 0));
  g.add(sph(4, 9, 6), B.leaf[1], tf(0, hb + 7, 0, 0, 0, 0, 1.1, 0.75, 1.1), 0, 0.25);
  g.add(sph(2.6, 7, 5), B.leaf[0], tf(-side * 2.4, hb + 5.2, 1.5), 0, 0.25);
  g.add(sph(2.2, 7, 5), B.leaf[2], tf(side * 2, hb + 5.8, -1.6), 0, 0.25);
  for (let i = 0; i < 5; i++) vine(g, gx - side * 0.05, hb, -2 + i, 2 + (i % 3) * 1.6);
  // Glocke liegt am Boden
  g.add(cone(0.9, 1.1, 10), B.rustLight, tf(-side * 3.4, 0.5, 3, 0.6, 0, 1.4));
}

/** Rohrwerk: Kupferrohre über die Straße mit Dampfventilen, Riesenrad halb im Boden. */
function pipeWorks(b: SkinBuilder, z: number, side: number): void {
  const a = at(b, 0, 0, z, 0, 1, 0);
  const g = at(b, 0, 0, z, 0, 1, 1);
  for (const [y, dz, r] of [[8.6, 0, 0.45], [9.6, 1.3, 0.32], [8.3, -1.6, 0.28]] as const) {
    a.add(cyl(r, r, 22, 10), y > 9 ? A.brass : A.copper, tf(0, y, dz, 0, 0, Math.PI / 2));
    for (const sx of [-1, 1]) a.add(torus(r + 0.02, 0.07, 4, 10), A.brassDark, tf(sx * 3, y, dz, 0, Math.PI / 2, 0));
  }
  for (const sx of [-1, 1]) {
    a.add(box(0.6, 9.8, 0.6), A.ironDark, tf(sx * 7, 4.9, 0));
    a.add(cyl(0.45, 0.45, 8.6, 10), A.copper, tf(sx * 7.5, 4.3, 0));
    // Ventilrad tickt, Dampf quillt
    a.gear(sx * 5.4, 8.6, 0.5, 0.6, D, 'z', sx, { depth: 0.12, teeth: 8 });
    for (let i = 0; i < 3; i++) a.add(sph(0.6 + i * 0.25, 7, 5), A.steam, tf(sx * (5.6 + i * 0.4), 9.6 + i * 0.8, 0.3), 0.35, 1);
  }
  // Riesenrad halb im Boden, Fläche zur Straße
  const X = side * 12;
  a.gear(X, 1.5, -3, 7.5, A.brassDark, 'x', side, { depth: 0.6, teeth: 26 });
  a.gear(X - side * 0.2, 9.6, 3.5, 2.6, A.copper, 'x', -side, { depth: 0.45 });
  // B: Rohre gebrochen, Wasser stürzt heraus, Ranken
  g.add(cyl(0.45, 0.45, 9, 10), B.rust, tf(-6.8, 8.6, 0, 0, 0, Math.PI / 2 + 0.05));
  g.add(cyl(0.45, 0.45, 6, 10), B.rustDark, tf(8.6, 5.6, 0, 0, 0, 0.5));
  g.add(cyl(0.32, 0.32, 22, 10), B.rustLight, tf(0, 9.6, 1.3, 0, 0, Math.PI / 2));
  for (let i = 0; i < 6; i++) vine(g, -9 + i * 3.6, 9.3, 1.3, 1 + (i % 3) * 1.1);
  for (const sx of [-1, 1]) g.add(box(0.6, 9.8, 0.6), B.rustDark, tf(sx * 7, 4.9, 0, 0, 0, sx * 0.06));
  // Wasserfall aus dem Rohrende (neben der Straße)
  g.add(box(0.8, 8.6, 0.5), 0x9fd8e6, tf(-2.3 - 4.5 + 2, 4.3, 0), 0.35, 0.3);
  g.add(sph(1.1, 7, 4), 0xd8f0f6, tf(-4.8, 0.2, 0, 0, 0, 0, 1.4, 0.4, 1.2), 0.4);
  g.gear(X, 0.8, -3, 7.5, B.rust, 'x', 0, { depth: 0.6, teeth: 26, tilt: 0.25 });
  g.add(sph(3, 8, 5), B.leaf[0], tf(X, 1, 1, 0, 0, 0, 1, 0.6, 1.5), 0, 0.2);
}

/** Eine Straßenseite im Fabrikviertel: Kisten/Kessel vorn, dahinter Gießerei, Schlote und ein Kran. */
function buildFactorySide(b: SkinBuilder, side: number, L: number, hz: number, heroSide: number, hero: number, r: () => number): void {
  for (let z = -L / 2 + 2 + r() * 3; z < L / 2 - 1; z += 7 + r() * 5) {
    if (Math.abs(z - hz) < 4) continue;
    const k = r();
    if (k < 0.45) boiler(b, side * (5.0 + r() * 0.5), z, side, r);
    else if (k < 0.75) crates(b, side * (5.2 + r() * 0.6), z, r);
    else gasLamp(b, side * 4.6, z, side);
  }
  // Hintere Reihe: Halle, Schlot, Kran – je nach Platz
  const heroNear = (z: number): boolean => side === heroSide && hero === 0 && Math.abs(z - hz) < 9;
  let z = -L / 2 + 4 + r() * 3;
  let n = 0;
  while (z < L / 2 - 3 && b.triangleCount < BUDGET * (side < 0 ? 0.55 : 0.9)) {
    if (!heroNear(z)) {
      const k = (n + (side > 0 ? 1 : 0)) % 3;
      if (k === 0) foundry(b, side * 11, z + 2, side, r);
      else if (k === 1) chimney(b, side * (9.5 + r() * 3), z, 11 + r() * 6, r);
      else crane(b, side * 9.2, z, side, r);
      n++;
    }
    z += k3(n) + r() * 4;
  }
}

/** Abstand nach einem Bauwerk (Halle ist lang). */
const k3 = (n: number): number => ((n - 1) % 3 === 0 ? 11 : 8);

/** Dreiecks-Budget pro Kulissen-Block (Häuser werden ausgelassen, wenn es eng wird). */
const BUDGET = 11000;

export function buildClockworkScenery(seed: number, L: number): THREE.BufferGeometry {
  DETAIL = 0.65; // Kulisse ist meist weit weg
  const b = new SkinBuilder();
  const r = rng(seed * 7919 + 211);
  // Wahrzeichen zuerst (bekommt das Budget sicher), Seite wechselt je Block
  const heroSide = seed % 2 ? 1 : -1;
  const hz = -L * 0.2;
  const hero = seed % 4;
  // Blöcke 3 und 4: Fabrikviertel (passt zu Brücke und Rohrwerk), 1 und 2: Altstadt
  const factory = hero === 3 || hero === 0;
  if (hero === 1) clockGate(b, hz);
  else if (hero === 2) grandTower(b, hz, heroSide);
  else if (hero === 3) gearBridge(b, hz);
  else pipeWorks(b, hz, heroSide);
  for (const side of [-1, 1]) {
    // Gehweg: Eisenplatten mit Messing-Bordstein ↔ Moos mit Rostkante
    b.add(box(3.4, 0.5, L), { color: A.ground, dim: 0 }, tf(side * 5.65, -0.27, 0));
    b.add(box(0.14, 0.1, L), { color: A.brass, dim: 0, glow: 0.5 }, tf(side * 4.05, 0.0, 0));
    b.add(box(3.4, 0.5, L), { color: B.ground, dim: 1 }, tf(side * 5.65, -0.27, 0));
    b.add(box(0.14, 0.1, L), { color: B.rust, dim: 1 }, tf(side * 4.05, 0.0, 0));
    for (let z = -L / 2 + 1; z < L / 2; z += 2.5) {
      if (r() < 0.55) b.add(box(0.9, 0.04, 0.9), { color: A.groundTop, dim: 0 }, tf(side * (4.8 + r() * 1.8), 0.0, z + r()));
      if (r() < 0.6) b.add(sph(0.3, 4, 3), { color: B.leaf[Math.floor(r() * 3)], dim: 1 }, tf(side * (4.5 + r() * 2.4), 0.0, z + r(), 0, 0, 0, 1, 0.5, 1));
    }

    if (factory) {
      // Fabrik: Schienen am Gehweg ↔ Wasserkanal mit Seerosen
      for (const dx of [-0.35, 0.35]) b.add(box(0.08, 0.08, L), { color: A.brass, dim: 0, glow: 0.3 }, tf(side * (6.6 + dx), 0.02, 0));
      for (let z = -L / 2 + 0.8; z < L / 2; z += 1.6) b.add(box(1.0, 0.05, 0.22), { color: A.ironDark, dim: 0 }, tf(side * 6.6, 0.0, z));
      b.add(box(1.4, 0.04, L), { color: WATER, dim: 1, glow: 0.3 }, tf(side * 6.6, 0.01, 0));
      for (let z = -L / 2 + 1; z < L / 2; z += 2.2 + r() * 2) {
        b.add(cyl(0.28 + r() * 0.15, 0.28, 0.04, 7), { color: B.leaf[Math.floor(r() * 3)], dim: 1 }, tf(side * (6.2 + r() * 0.8), 0.05, z));
        if (r() < 0.35) b.add(sph(0.09, 4, 3), { color: B.flower[2], dim: 1, glow: 0.2 }, tf(side * (6.3 + r() * 0.6), 0.12, z + 0.2));
      }
      buildFactorySide(b, side, L, hz, heroSide, hero, r);
      continue;
    }

    // Nahe Objekte
    for (let z = -L / 2 + 2 + r() * 3; z < L / 2 - 1; z += 6 + r() * 5) {
      if (Math.abs(z - hz) < 4) continue; // Platz für das Wahrzeichen
      const x = side * (5.1 + r() * 1.6);
      const k = r();
      if (k < 0.28) gearPost(b, x + side * 0.4, z, side, r);
      else if (k < 0.5) gasLamp(b, side * 4.6, z, side);
      else if (k < 0.72) crates(b, x, z, r);
      else boiler(b, x + side * 0.6, z, side, r);
    }

    // Häuserzeile dahinter, ab und zu ein Uhrturm (höchstens einer pro Seite)
    let tower = false;
    for (let z = -L / 2 + 3; z < L / 2 - 2; z += 8.5 + r() * 5) {
      if (r() < 0.25 || b.triangleCount > BUDGET * (side < 0 ? 0.6 : 0.88)) continue;
      if (side === heroSide && hero === 2 && Math.abs(z - hz) < 6) continue;
      const k = r();
      if (k < 0.3 && !tower) {
        tower = true;
        clockTower(b, side * (10 + r() * 2), z, 7 + r() * 5, side, r);
      } else townHouse(b, side * (9.5 + r() * 2.5), z, 2.8 + r() * 1.2, 3.5 + r() * 4, side, r);
    }

    // Große Zahnräder weit hinten (ticken, Fläche nach vorn)
    if (r() < 0.6 && b.triangleCount < BUDGET * 0.85) {
      const gr = 2.5 + r() * 2;
      const gx = side * (17 + r() * 6);
      const gz = (r() - 0.5) * L * 0.8;
      const gy = gr + 1 + r() * 5;
      const ga = at(b, gx, 0, gz, 0, 1, 0);
      ga.gear(0, gy, 0, gr, A.brassDark, 'z', side, { depth: 0.4 });
      ga.gear(-side * gr * 1.35, gy + gr * 0.6, 0.2, gr * 0.5, A.copper, 'z', -side, { depth: 0.3 });
      ga.add(box(0.5, gy, 0.5), A.ironDark, tf(0, gy / 2, -0.4));
      const gb = at(b, gx, 0, gz, 0, 1, 1);
      gb.gear(0, gr * 0.6, 0, gr, B.rust, 'z', 0, { depth: 0.4, tilt: -0.5, spokes: false });
      gb.add(sph(gr * 0.6, 6, 4), B.leaf[0], tf(gr * 0.3, gr * 0.15, 0.4, 0, 0, 0, 1.3, 0.6, 1), 0, 0.3);
    }
  }
  // Schwebende Funken der anderen Dimension (Riss-Licht)
  for (let i = 0; i < 3; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const x = side * (7 + r() * 9);
    const y = 3 + r() * 5;
    const z = (r() - 0.5) * L;
    b.add(new THREE.OctahedronGeometry(0.4 + r() * 0.3, 0), { color: B.mossLight, glow: 1, dim: 0, sway: 1 }, tf(x, y, z));
    b.add(new THREE.OctahedronGeometry(0.4 + r() * 0.3, 0), { color: A.brass, glow: 1, dim: 1, sway: 1 }, tf(x, y, z));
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

/** Zwei böse Leuchtaugen (Gefahrenfarbe). */
function eyes(p: P, y: number, z: number, s = 1): void {
  for (const sx of [-1, 1]) {
    p.add(cyl(0.13 * s, 0.13 * s, 0.06, 8), D, tf(sx * 0.3 * s, y, z, Math.PI / 2, 0, 0), 1, 0, 0);
    p.add(box(0.36 * s, 0.07 * s, 0.06), D, tf(sx * 0.32 * s, y + 0.2 * s, z, 0, 0, sx * 0.4), 1, 0, 0);
  }
}

export function buildClockworkObstacles(o: { width: number; lowHeight: number; wallHeight: number; riftHeight: number }): ObstacleSkins {
  DETAIL = 1;
  const W = o.width;

  // --- low 0: Dampfrohr mit Ventilrad ↔ Rostrohr mit Moos ---
  const low0 = new SkinBuilder();
  {
    const a = at(low0, 0, 0, 0, 0, 1, 0, OL);
    a.add(cyl(0.2, 0.2, W, 10), A.copper, tf(0, 0.25, 0, 0, 0, Math.PI / 2));
    for (const x of [-0.75, 0.75]) a.add(box(0.2, 0.5, 0.4), A.ironDark, tf(x, 0.2, 0));
    for (const x of [-0.4, 0.4]) a.add(torus(0.21, 0.04, 4, 10), A.brass, tf(x, 0.25, 0, 0, Math.PI / 2, 0));
    a.gear(0, 0.45, 0.2, 0.22, A.brass, 'z', 1, { spokes: true, teeth: 8 });
    a.add(sph(0.18, 6, 4), A.steam, tf(0.55, 0.55, 0.1), 0.4, 1, 0);
    const g = at(low0, 0, 0, 0, 0, 1, 1, OL);
    g.add(cyl(0.2, 0.2, W, 10), B.rust, tf(0, 0.25, 0, 0, 0, Math.PI / 2 + 0.03));
    for (const x of [-0.75, 0.75]) g.add(box(0.2, 0.5, 0.4), B.rustDark, tf(x, 0.2, 0));
    const r = rng(3);
    for (let i = 0; i < 4; i++) moss(g, -0.7 + i * 0.45, 0.4, 0, 0.18, r);
  }
  dangerBar(low0, W, 0.02, 0.3, 6);

  // --- low 1: Reihe kleiner Zahnräder (rollen) ↔ Rosträder im Gras ---
  const low1 = new SkinBuilder();
  {
    const a = at(low1, 0, 0, 0, 0, 1, 0, OL);
    a.add(box(W, 0.12, 0.5), A.ironDark, tf(0, 0.06, 0));
    for (let i = 0; i < 4; i++) a.gear(-0.7 + i * 0.47, 0.32, 0, 0.26, i % 2 ? A.brass : A.copper, 'x', i % 2 ? 1 : -1, { teeth: 8, depth: 0.14, spokes: false });
    const g = at(low1, 0, 0, 0, 0, 1, 1, OL);
    g.add(box(W, 0.12, 0.5), B.ground, tf(0, 0.06, 0));
    for (let i = 0; i < 4; i++) g.gear(-0.7 + i * 0.47, 0.28, 0, 0.26, i % 2 ? B.rust : B.rustLight, 'x', 0, { teeth: 8, depth: 0.14, tilt: (i - 1.5) * 0.15, spokes: false });
    for (let i = 0; i < 3; i++) g.add(cone(0.1, 0.5, 4), B.leaf[i], tf(-0.45 + i * 0.47, 0.25, 0.15), 0, 0.5, 0);
  }
  dangerBar(low1, W, 0.02, 0.3, 6);

  // --- low 2: Messingkisten ↔ zerfallene Kisten ---
  const low2 = new SkinBuilder();
  {
    const a = at(low2, 0, 0, 0, 0, 1, 0, OL);
    for (const x of [-0.6, 0.0, 0.6]) {
      a.add(box(0.56, 0.5, 0.5), x === 0 ? A.copper : A.brassDark, tf(x, 0.25, 0));
      a.add(box(0.58, 0.06, 0.52), A.brass, tf(x, 0.42, 0));
    }
    a.add(cyl(0.06, 0.06, 0.04, 6), A.window, tf(0, 0.25, 0.27, Math.PI / 2, 0, 0), 1, 0, 0);
    const g = at(low2, 0, 0, 0, 0, 1, 1, OL);
    g.add(box(0.56, 0.5, 0.5), B.rustDark, tf(-0.6, 0.25, 0));
    g.add(box(0.56, 0.42, 0.5), B.rust, tf(0.0, 0.21, 0, 0, 0.2, 0.08));
    g.add(box(0.56, 0.5, 0.5), B.rustDark, tf(0.6, 0.25, 0, 0, -0.15, 0));
    g.add(sph(0.3, 5, 4), B.leaf[1], tf(0.25, 0.45, 0.1), 0, 0.4);
  }
  dangerBar(low2, W, 0.02, 0.3, 6);

  // --- low 3: Dampf-Gitter mit Leuchtschlitzen ↔ Rostgitter mit Farnen ---
  const low3 = new SkinBuilder();
  {
    const a = at(low3, 0, 0, 0, 0, 1, 0, OL);
    a.add(box(W, 0.35, 0.5), A.iron, tf(0, 0.175, 0));
    for (let i = 0; i < 5; i++) a.add(box(0.08, 0.22, 0.04), A.window, tf(-0.6 + i * 0.3, 0.18, 0.26), 1, 0, 0);
    for (let i = 0; i < 3; i++) a.add(sph(0.2, 6, 4), A.steam, tf(-0.5 + i * 0.5, 0.5 + (i % 2) * 0.1, 0), 0.35, 1, 0);
    const g = at(low3, 0, 0, 0, 0, 1, 1, OL);
    g.add(box(W, 0.35, 0.5), B.rustDark, tf(0, 0.175, 0));
    for (let i = 0; i < 4; i++) g.add(cone(0.12, 0.55, 5), B.leaf[i % 3], tf(-0.6 + i * 0.4, 0.5, 0, 0, 0, (i - 1.5) * 0.25), 0, 0.5, 0);
  }
  dangerBar(low3, W, 0.02, 0.3, 6);

  // --- wall 0: Standuhr mit bösem Ziffernblatt ↔ umgestürzte Rost-Uhr mit Ranken ---
  const wall0 = new SkinBuilder();
  {
    const a = at(wall0, 0, 0, 0, 0, 1, 0, OL);
    a.add(box(1.8, 0.4, 0.65), A.brassDark, tf(0, 0.2, 0));
    a.add(box(1.6, 2.5, 0.6), A.iron, tf(0, 1.45, 0));
    a.add(box(1.75, 0.25, 0.66), A.brass, tf(0, 2.75, 0));
    a.add(cyl(0.65, 0.65, 0.08, 16), A.face, tf(0, 2.05, 0.31, Math.PI / 2, 0, 0), 0.3, 0, 0);
    a.add(torus(0.66, 0.06, 4, 16), A.brass, tf(0, 2.05, 0.33));
    a.add(box(0.05, 0.9, 0.04), A.ironDark, tf(0, 2.05, 0.37), 0, SPIN_Z, 0);
    eyes(a, 2.15, 0.37, 0.9);
    // Pendel im Fenster
    a.add(box(0.9, 1.0, 0.04), A.ironDark, tf(0, 0.95, 0.31));
    a.add(cyl(0.18, 0.18, 0.05, 10), A.window, tf(0, 0.75, 0.34, Math.PI / 2, 0, 0), 1, 0, 0);
    spikes(a, 1.5, 2.88, 4, 0.34);
    const g = at(wall0, 0, 0, 0, 0, 1, 1, OL);
    g.add(box(1.8, 0.4, 0.65), B.rustDark, tf(0, 0.2, 0));
    g.add(box(1.6, 2.5, 0.6), B.rust, tf(0, 1.45, 0, 0, 0, 0.03));
    g.add(box(1.75, 0.25, 0.66), B.rustDark, tf(0, 2.75, 0));
    g.add(cyl(0.65, 0.65, 0.08, 16), B.faceDead, tf(0, 2.05, 0.31, Math.PI / 2, 0, 0), 0, 0, 0);
    eyes(g, 2.15, 0.37, 0.9);
    for (let i = 0; i < 3; i++) vine(g, -0.6 + i * 0.6, 2.7, 0.34, 0.6 + i * 0.3);
    spikes(g, 1.5, 2.88, 4, 0.34);
  }

  // --- wall 1: Kesselturm mit Manometer ↔ Rosttank ---
  const wall1 = new SkinBuilder();
  {
    const a = at(wall1, 0, 0, 0, 0, 1, 0, OL);
    a.add(cyl(0.85, 0.9, 2.6, 12), A.copper, tf(0, 1.3, 0, 0, 0, 0, 1, 1, 0.38));
    for (const y of [0.5, 1.4, 2.3]) a.add(box(1.85, 0.1, 0.7), A.brass, tf(0, y, 0));
    a.add(cyl(0.4, 0.4, 0.06, 14), A.face, tf(0, 1.85, 0.36, Math.PI / 2, 0, 0), 0.9, 0, 0);
    a.add(box(0.05, 0.32, 0.03), D, tf(0, 1.85, 0.4, 0, 0, 0.7), 1, SPIN_Z, 0);
    a.add(cyl(0.2, 0.2, 0.5, 8), A.ironDark, tf(0.5, 2.85, 0));
    eyes(a, 1.1, 0.36, 0.8);
    spikes(a, 1.4, 2.6, 4, 0.36);
    const g = at(wall1, 0, 0, 0, 0, 1, 1, OL);
    g.add(cyl(0.85, 0.9, 2.6, 12), B.rust, tf(0, 1.3, 0, 0, 0, 0, 1, 1, 0.38));
    for (const y of [0.5, 1.4, 2.3]) g.add(box(1.85, 0.1, 0.7), B.rustDark, tf(0, y, 0));
    g.add(cyl(0.4, 0.4, 0.06, 14), B.faceDead, tf(0, 1.85, 0.36, Math.PI / 2, 0, 0));
    eyes(g, 1.1, 0.36, 0.8);
    const r = rng(5);
    for (let i = 0; i < 3; i++) moss(g, -0.5 + i * 0.5, 2.4, 0.2, 0.22, r);
    spikes(g, 1.4, 2.6, 4, 0.36);
  }

  // --- wall 2: großes Zahnrad im Rahmen (tickt) ↔ festgerostetes Rad mit Moos ---
  const wall2 = new SkinBuilder();
  {
    const a = at(wall2, 0, 0, 0, 0, 1, 0, OL);
    for (const sx of [-0.85, 0.85]) a.add(box(0.2, 2.9, 0.6), A.ironDark, tf(sx, 1.45, 0));
    a.add(box(1.9, 0.25, 0.6), A.brassDark, tf(0, 0.12, 0));
    a.gear(0, 1.55, 0, 0.82, A.brass, 'z', 1, { depth: 0.3 });
    a.add(cyl(0.2, 0.2, 0.06, 10), D, tf(0, 1.55, 0.26, Math.PI / 2, 0, 0), 1, 0, 0);
    spikes(a, 1.7, 2.85, 4, 0.34);
    const g = at(wall2, 0, 0, 0, 0, 1, 1, OL);
    for (const sx of [-0.85, 0.85]) g.add(box(0.2, 2.9, 0.6), B.rustDark, tf(sx, 1.45, 0));
    g.add(box(1.9, 0.25, 0.6), B.rust, tf(0, 0.12, 0));
    g.gear(0, 1.55, 0, 0.82, B.rust, 'z', 0, { depth: 0.3 });
    g.add(cyl(0.2, 0.2, 0.06, 10), D, tf(0, 1.55, 0.26, Math.PI / 2, 0, 0), 1, 0, 0);
    const r = rng(8);
    moss(g, -0.4, 0.3, 0.2, 0.35, r);
    moss(g, 0.5, 2.2, 0.15, 0.25, r);
    spikes(g, 1.7, 2.85, 4, 0.34);
  }

  // --- mover: Aufzieh-Automat (Schlüssel dreht sich) ↔ Rost-Roboter mit Blumen ---
  const mover = new SkinBuilder();
  {
    const a = at(mover, 0, 0, 0, 0, 1, 0, OL);
    for (const sx of [-0.4, 0.4]) a.add(cyl(0.16, 0.2, 0.9, 8), A.ironDark, tf(sx, 0.45, 0));
    a.add(sph(0.85, 12, 8), A.brass, tf(0, 1.55, 0, 0, 0, 0, 1, 0.9, 0.75));
    a.add(torus(0.8, 0.06, 4, 14), A.brassDark, tf(0, 1.55, 0, Math.PI / 2, 0, 0, 1, 1, 0.9));
    a.add(box(1.2, 0.9, 0.9), A.copper, tf(0, 2.55, 0));
    eyes(a, 2.6, 0.46, 1);
    a.add(box(0.7, 0.08, 0.04), D, tf(0, 2.3, 0.46), 1, 0, 0);
    // Aufziehschlüssel hinten (ticken um z)
    a.add(cyl(0.05, 0.05, 0.5, 6), A.brass, tf(0, 1.6, -0.75, Math.PI / 2, 0, 0));
    a.add(box(0.7, 0.24, 0.06), A.brass, tf(0, 1.6, -1.0), 0, SPIN_Z);
    for (const sx of [-1, 1]) a.add(cyl(0.1, 0.1, 0.8, 6), A.copper, tf(sx * 0.95, 1.6, 0.2, 0.6, 0, sx * 0.5));
    spikes(a, 1.0, 3.0, 3, 0.36);
    const g = at(mover, 0, 0, 0, 0, 1, 1, OL);
    for (const sx of [-0.4, 0.4]) g.add(cyl(0.16, 0.2, 0.9, 8), B.rustDark, tf(sx, 0.45, 0));
    g.add(sph(0.85, 12, 8), B.rust, tf(0, 1.55, 0, 0, 0, 0, 1, 0.9, 0.75));
    g.add(box(1.2, 0.9, 0.9), B.rustLight, tf(0, 2.55, 0, 0, 0, 0.08));
    eyes(g, 2.6, 0.46, 1);
    const r = rng(11);
    moss(g, 0, 3.0, 0, 0.45, r);
    for (let i = 0; i < 3; i++) g.add(sph(0.09, 4, 3), B.flower[i], tf(-0.3 + i * 0.3, 3.2, 0.1), 0, 0, 0);
    spikes(g, 1.0, 3.0, 3, 0.36);
  }

  // --- riftwall: Messingtor mit Zahnrädern (Membran bleibt eigenes Mesh) ---
  const rift = new SkinBuilder();
  const RW = 7.6;
  const RH = o.riftHeight;
  {
    const a = at(rift, 0, 0, 0, 0, 1, 0, OL);
    for (const sx of [-1, 1]) {
      a.add(box(0.6, RH, 0.6), A.iron, tf((sx * RW) / 2, RH / 2, 0));
      a.add(box(0.8, 0.3, 0.8), A.brass, tf((sx * RW) / 2, 0.15, 0));
      a.gear((sx * RW) / 2, RH * 0.55, 0.35, 0.55, A.brass, 'z', sx, { teeth: 10 });
    }
    a.add(box(RW + 0.6, 0.5, 0.6), A.brassDark, tf(0, RH + 0.25, 0));
    a.gear(0, RH + 0.9, -0.1, 0.9, A.copper, 'z', 1, { depth: 0.25 });
    spikes(a, RW - 0.4, RH - 0.05, 9, 0.45);
    const g = at(rift, 0, 0, 0, 0, 1, 1, OL);
    for (const sx of [-1, 1]) {
      g.add(box(0.6, RH, 0.6), B.rustDark, tf((sx * RW) / 2, RH / 2, 0));
      g.gear((sx * RW) / 2, RH * 0.5, 0.35, 0.55, B.rust, 'z', 0, { teeth: 10, tilt: 0.2 });
    }
    g.add(box(RW + 0.6, 0.5, 0.6), B.rust, tf(0, RH + 0.25, 0, 0, 0, 0.02));
    for (let i = 0; i < 5; i++) vine(g, -3 + i * 1.5, RH + 0.05, 0.32, 0.6 + (i % 2) * 0.5);
    spikes(g, RW - 0.4, RH - 0.05, 9, 0.45);
  }

  // --- tentacle: Greifarm aus Gliedern liegt quer ↔ rostige Kette mit Ranken ---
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
        v.add(cyl(s * 0.5, s * 0.5, 0.5, 8), i % 2 ? A.brass : A.copper, tf(x, y + s * 0.5, 0, 0, 0, Math.PI / 2));
        v.add(sph(s * 0.32, 5, 4), A.ironDark, tf(x + 0.22, y + s * 0.5, 0));
      } else {
        v.add(torus(s * 0.42, s * 0.12, 4, 8), i % 2 ? B.rust : B.rustDark, tf(x, y + s * 0.5, 0, 0, i % 2 ? Math.PI / 2 : 0, 0));
        if (i % 2 === 0) v.add(sph(s * 0.22, 4, 3), B.leaf[i % 3], tf(x, y + s * 0.9, 0.1), 0, 0.5, 0);
      }
      if (i < n - 1) v.add(cone(s * 0.18, s * 0.36, 4), D, tf(x, y + s * 1.05, 0, 0, Math.PI / 4, 0), 1, 0, 0);
    }
    // Greifer-Kopf mit Leuchtauge
    v.add(cone(0.18, 0.4, 4), dim === 0 ? A.brass : B.rust, tf(1.4, 0.75, 0, 0, 0, -1.2));
    v.add(sph(0.08, 5, 4), D, tf(1.3, 0.65, 0.12), 1, 0, 0);
  }

  const lowV = [low0.build(), low1.build(), low2.build(), low3.build()];
  const wallV = [wall0.build(), wall1.build(), wall2.build()];
  return { low: lowV[0], wall: wallV[0], lowVariants: lowV, wallVariants: wallV, mover: mover.build(), riftFrame: rift.build(), ...buildExtras('clockwork'), tentacle: tent.build(), gear: giantGear() };
}

/** Bogen eines Rings (Achse z), von Winkel a0 über die Länge arc. */
function ringArc(r: number, t: number, a0: number, arc: number): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(r, t, 3, Math.max(6, Math.round(arc * 5)), arc);
  g.rotateZ(a0);
  return g;
}

/**
 * Riesen-Unruh quer über der Straße: Mitte = Achse, Öffnung (Schlitz) zeigt nach unten.
 * A: Messing mit leuchtendem Torrahmen, schwingt im Beat ↔ B: festgerostet, Moos, Ranken, Blüten.
 */
function giantGear(): THREE.BufferGeometry {
  const T = TUNING.obstacles;
  const R = T.gearRadius;
  const rr = R - 0.6;
  const w = 1.3; // halbe Schlitzbreite
  const top = T.gearSlot - (T.gearAxle - T.gearSlot) - 1.0; // Abstand Achse → Schlitzdach (Höhe ~3,6 m)
  const an = Math.asin(w / rr);
  const s = new THREE.Shape();
  const a0 = -Math.PI / 2 + an;
  const span = Math.PI * 2 - 2 * an;
  const teeth = 32;
  const p = span / teeth;
  s.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
  for (let i = 0; i < teeth; i++) {
    const a = a0 + i * p;
    for (const [rad, k] of [[R, 0.2], [R, 0.5], [rr, 0.7], [rr, 1]] as const) s.lineTo(Math.cos(a + k * p) * rad, Math.sin(a + k * p) * rad);
  }
  s.lineTo(-w, -top - w);
  s.absarc(0, -top - w, w, Math.PI, 0, true);
  s.lineTo(w, -rr * Math.cos(an));
  // Zwei Fenster oben zwischen den Speichen (unten bleibt das Rad dicht)
  for (const ang of [Math.PI * 0.3, Math.PI * 0.7]) {
    const h = new THREE.Path();
    h.absarc(0, 0, 6.9, ang + 0.42, ang - 0.42, true);
    h.absarc(0, 0, 3.3, ang - 0.36, ang + 0.36, false);
    h.closePath();
    s.holes.push(h);
  }
  const depth = 0.7;
  const disc = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 3 });
  disc.translate(0, 0, -depth / 2);
  const zf = depth / 2 + 0.06;
  const b = new SkinBuilder();
  const arcStart = -Math.PI / 2 + 0.42;
  const arcLen = Math.PI * 2 - 0.84;
  const spokes = [Math.PI / 2, Math.PI / 10, (Math.PI * 9) / 10, -Math.PI * 0.3, -Math.PI * 0.7];
  for (const dim of [0, 1] as const) {
    // Ohne Umriss-Hülle: spart die Hälfte der Dreiecke
    const v = at(b, 0, 0, 0, 0, 1, dim, 0);
    const A0 = dim === 0;
    v.add(disc, A0 ? A.brass : B.rust, tf(0, 0, 0));
    v.add(ringArc(rr - 0.5, 0.22, arcStart, arcLen), A0 ? A.brassDark : B.rustDark, tf(0, 0, zf));
    v.add(ringArc(7.1, 0.2, arcStart + 0.15, arcLen - 0.3), A0 ? A.copper : B.rustDark, tf(0, 0, zf));
    for (const a of spokes) {
      v.add(box(5.4, 0.42, 0.22), A0 ? A.copper : B.rustDark, tf(Math.cos(a) * 4.2, Math.sin(a) * 4.2, zf, 0, 0, a));
    }
    // Nabe mit Leuchtkern (Unruh-Herz)
    v.add(cyl(1.5, 1.5, 0.4, 16), A0 ? A.brassDark : B.rustDark, tf(0, 0, zf, Math.PI / 2, 0, 0));
    v.add(cyl(0.55, 0.55, 0.2, 12), D, tf(0, 0, zf + 0.22, Math.PI / 2, 0, 0), 1, 0, 0);
    eyes(v, 2.4, zf + 0.06, 2.4);
    // Torrahmen um den Schlitz: hier geht's durch
    const fc = A0 ? A.window : B.mossLight;
    const fg = A0 ? 1 : 0.6;
    for (const sx of [-1, 1]) v.add(box(0.26, rr - top - w, 0.3), fc, tf(sx * (w + 0.13), -(top + w + rr) / 2 - 0.3, zf), fg, 0, 0);
    v.add(ringArc(w + 0.13, 0.15, 0, Math.PI), fc, tf(0, -top - w, zf), fg, 0, 0);
    if (A0) {
      // Kleine Zahnräder ticken auf der Scheibe
      v.gear(-4.4, -1.2, zf + 0.1, 1.1, A.brassDark, 'z', 1, { depth: 0.2, teeth: 12 });
      v.gear(4.4, -1.2, zf + 0.1, 1.1, A.brassDark, 'z', -1, { depth: 0.2, teeth: 12 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        if (Math.abs(a - Math.PI * 1.5) < 0.4) continue;
        v.add(box(0.18, 0.7, 0.1), A.face, tf(Math.cos(a) * 8.0, Math.sin(a) * 8.0, zf + 0.1, 0, 0, a - Math.PI / 2), 0.6, 0, 0);
      }
    } else {
      const r = rng(31);
      for (let i = 0; i < 8; i++) {
        const a = arcStart + r() * arcLen;
        const rad = 2 + r() * 6.5;
        moss(v, Math.cos(a) * rad, Math.sin(a) * rad, zf + 0.1, 0.35 + r() * 0.5, r);
      }
      for (const a of spokes) for (let k = 0; k < 1; k++) vine(v, Math.cos(a) * (2.5 + k * 3), Math.sin(a) * (2.5 + k * 3), zf + 0.15, 0.8 + r() * 1.2);
      for (let i = 0; i < 9; i++) {
        const a = arcStart + r() * arcLen;
        v.add(sph(0.16, 5, 3), B.flower[i % 3], tf(Math.cos(a) * 8.2, Math.sin(a) * 8.2, zf + 0.2), 0.2, 0, 0);
      }
      v.gear(-4.4, -1.2, zf + 0.1, 1.1, B.rustDark, 'z', 0, { depth: 0.2, teeth: 12, tilt: 0.1 });
    }
  }
  return b.build();
}

// ================= Waggons: Messing-Straßenbahn ↔ Rost-Wrack =================

export function buildClockworkWagons(o: { height: number; carLength: number; rampLength: number }): WagonSkins {
  DETAIL = 1;
  const H = o.height;
  const L = o.carLength;
  const lime = PALETTE.boost;
  const car = new SkinBuilder();
  {
    const a = at(car, 0, 0, 0, 0, 1, 0, OL);
    a.add(box(1.7, 0.3, L - 0.4), A.ironDark, tf(0, 0.3, 0));
    for (const sz of [-L / 2 + 1.5, L / 2 - 1.5]) {
      for (const sx of [-0.82, 0.82]) a.gear(sx, 0.35, sz, 0.34, A.brass, 'x', 1, { teeth: 8, depth: 0.12, spokes: false });
    }
    a.add(box(1.8, H - 0.65, L - 0.6), A.iron, tf(0, 0.45 + (H - 0.65) / 2, 0));
    a.add(box(1.84, 0.16, L - 0.55), A.brass, tf(0, 0.6, 0));
    // Dach: helle Messingbleche mit Leuchtkanten
    a.add(box(1.92, 0.12, L - 0.4), 0xf0d9a0, tf(0, H - 0.06, 0));
    for (const sx of [-0.9, 0.9]) a.add(box(0.06, 0.05, L - 0.5), A.window, tf(sx, H + 0.02, 0), 0.9, 0, 0);
    for (const sx of [-1, 1]) for (let z = -3; z <= 3; z += 2) a.add(box(0.05, 0.55, 0.9), A.window, tf(sx * 0.91, 1.3, z * (L / 9)), 1, 0, 0);
    for (const sz of [-1, 1]) a.add(box(1.6, 0.12, 0.06), D, tf(0, 0.8, sz * (L / 2 - 0.28)), 1, 0, 0);
    a.add(cyl(0.12, 0.14, 0.6, 6), A.copper, tf(0.5, H + 0.3, -L / 2 + 1.2));
  }
  {
    const g = at(car, 0, 0, 0, 0, 1, 1, OL);
    g.add(box(1.7, 0.3, L - 0.4), B.rustDark, tf(0, 0.3, 0));
    for (const sz of [-L / 2 + 1.5, L / 2 - 1.5]) for (const sx of [-0.82, 0.82]) g.gear(sx, 0.35, sz, 0.34, B.rust, 'x', 0, { teeth: 8, depth: 0.12, spokes: false });
    g.add(box(1.8, H - 0.65, L - 0.6), B.rust, tf(0, 0.45 + (H - 0.65) / 2, 0));
    g.add(box(1.92, 0.12, L - 0.4), 0xc9a06a, tf(0, H - 0.06, 0));
    for (const sx of [-0.9, 0.9]) g.add(box(0.06, 0.05, L - 0.5), B.mossLight, tf(sx, H + 0.02, 0), 0.5, 0, 0);
    const r = rng(21);
    for (let i = 0; i < 6; i++) moss(g, (r() - 0.5) * 1.2, H, -L / 2 + 1 + i * (L - 2) / 5, 0.3, r);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) vine(g, sx * 0.93, H - 0.1, (i - 1) * L * 0.3, 0.6 + r() * 0.4);
    for (const sz of [-1, 1]) g.add(box(1.6, 0.12, 0.06), D, tf(0, 0.8, sz * (L / 2 - 0.28)), 1, 0, 0);
  }
  const ramp = new SkinBuilder();
  const RL = o.rampLength;
  const slope = Math.atan2(H, RL);
  const len = Math.hypot(H, RL);
  ramp.add(wedgeGeo(1.8, H, RL), { color: A.iron, dim: 0, outline: OL });
  ramp.add(wedgeGeo(1.8, H, RL), { color: B.rustDark, dim: 1, outline: OL });
  for (let i = 0; i < 6; i++) {
    const f = (i + 0.5) / 6;
    ramp.add(box(1.84, 0.05, 0.25), { color: A.brass, dim: 0 }, tf(0, H * (1 - f) + 0.01, -RL / 2 + f * RL, slope, 0, 0));
    if (i % 2) ramp.add(sph(0.3, 5, 3), { color: B.moss, dim: 1 }, tf((i % 4) * 0.3 - 0.4, H * (1 - f), -RL / 2 + f * RL, 0, 0, 0, 1, 0.4, 1));
  }
  for (const sx of [-0.92, 0.92]) ramp.add(box(0.09, 0.09, len), { color: lime, glow: 1, dim: 2 }, tf(sx, H / 2 + 0.015, 0, slope, 0, 0));
  for (const f of [0.2, 0.5, 0.8]) {
    const z = RL / 2 - f * RL;
    const y = H * f + 0.05;
    for (const sx of [-1, 1]) ramp.add(box(0.6, 0.06, 0.14), { color: lime, glow: 1, dim: 2 }, tf(sx * 0.25, y, z + 0.15, slope, sx * 0.6, 0));
  }
  return { car: car.build(), ramp: ramp.build() };
}

// ================= Horizont =================

/**
 * Der Wächter: Riesen-Automat der Stadt. A = steht aufrecht am Horizont, Augen glühen,
 * das Brust-Zahnrad tickt, in der Hand eine Laterne. B = derselbe Wächter, zusammengesunken,
 * auf Schultern und Kopf wächst ein Wald, aus der Brust stürzt ein Wasserfall.
 */
function guardian(b: SkinBuilder, x: number, z: number, k: number): void {
  // flach in z: liegt ganz vor der Sichtweiten-Grenze
  const a = new P(b, tf(x, -8, z, 0, 0.2, 0, k, k, k * 0.35), 0);
  const brass = 0x9a7a3a;
  const dark = 0x22304e;
  for (const sx of [-1, 1]) {
    a.add(cyl(3.2, 4, 26, 10), dark, tf(sx * 6, 13, 0));
    a.add(sph(4.2, 10, 6), brass, tf(sx * 6, 26, 0));
    a.add(box(9, 3, 11), dark, tf(sx * 6, 1.5, 2));
  }
  a.add(box(18, 8, 10), brass, tf(0, 30, 0));
  a.add(cyl(11, 9, 22, 12), brass, tf(0, 45, 0));
  a.add(torus(11, 0.9, 4, 18), 0xd9a441, tf(0, 50, 0, Math.PI / 2, 0, 0), 0.3);
  // Brustfenster mit Zahnrad
  a.add(cyl(6, 6, 0.6, 18), 0xffc45a, tf(0, 46, 9.6, Math.PI / 2, 0, 0), 0.9);
  a.gear(0, 46, 10.2, 5, dark, 'z', 1, { depth: 0.8, teeth: 16 });
  // Schultern, Arme, Laterne
  for (const sx of [-1, 1]) {
    a.add(sph(6, 10, 6), 0xd9a441, tf(sx * 13, 54, 0), 0.15);
    a.add(cyl(2.8, 2.4, 20, 8), dark, tf(sx * 15, 42, 1, sx * 0.1, 0, sx * 0.12));
    a.add(sph(3.4, 8, 5), brass, tf(sx * 16.4, 31, 2.5));
  }
  a.add(cyl(0.5, 0.5, 6, 6), dark, tf(16.4, 25.5, 3.5));
  a.add(cyl(2.4, 2, 4.5, 8), 0xffcf6a, tf(16.4, 21, 3.5), 1);
  a.add(cone(3.2, 2.4, 8), brass, tf(16.4, 24.4, 3.5));
  // Kopf: Kuppel, Visier, glühende Augen, Schornsteine mit Dampf
  a.add(cyl(6, 6.5, 7, 12), brass, tf(0, 61, 0));
  a.add(sph(6, 12, 6), 0xd9a441, tf(0, 64.5, 0, 0, 0, 0, 1, 0.7, 1), 0.1);
  a.add(box(9, 2.4, 1), 0x141c30, tf(0, 61.5, 6));
  for (const sx of [-1, 1]) a.add(cyl(1.3, 1.3, 0.6, 10), 0xffe08a, tf(sx * 2.4, 61.5, 6.6, Math.PI / 2, 0, 0), 1);
  for (const sx of [-1, 1]) {
    a.add(cyl(1, 1.2, 9, 8), dark, tf(sx * 7, 60, -6));
    for (let i = 0; i < 3; i++) a.add(sph(2.2 + i * 0.8, 7, 5), 0xc8d0e0, tf(sx * (7 + i), 66 + i * 3, -6), 0.25, 1);
  }

  // B: zusammengesunken (sitzt), vornübergekippt, bewachsen
  const g = new P(b, tf(x, -8, z, 0, 0.2, 0, k, k, k * 0.35), 1);
  const rust = 0xa8693c;
  const rustD = 0x7a4a30;
  for (const sx of [-1, 1]) {
    g.add(cyl(3.2, 4, 22, 10), rustD, tf(sx * 7, 2.5, 9, Math.PI / 2 - 0.15, 0, sx * 0.15));
    g.add(box(9, 3, 11), rustD, tf(sx * 8, 1.5, 20, 0.2, 0, 0));
  }
  g.add(box(18, 8, 10), rust, tf(0, 4, 0));
  const tilt = tf(0, 8, 0, 0.35, 0, 0.12);
  const T = (lx: number, ly: number, lz: number, rx = 0, ry = 0, rz = 0, sxs = 1, sys = sxs, szs = sxs): THREE.Matrix4 =>
    tilt.clone().multiply(tf(lx, ly, lz, rx, ry, rz, sxs, sys, szs));
  g.add(cyl(11, 9, 22, 12), rust, T(0, 11, 0));
  g.add(cyl(6, 6, 0.6, 18), 0x2a2018, T(0, 12, 9.6, Math.PI / 2, 0, 0));
  for (const sx of [-1, 1]) {
    g.add(sph(6, 10, 6), rust, T(sx * 13, 20, 0));
    g.add(cyl(2.8, 2.4, 20, 8), rustD, T(sx * 15, 8, 4, 0.6, 0, sx * 0.2));
    // Wald auf den Schultern
    g.add(sph(6.5, 9, 6), B.leaf[sx < 0 ? 0 : 2], T(sx * 13, 25, 0, 0, 0, 0, 1.1, 0.75, 1.1), 0, 0.15);
    g.add(sph(4, 8, 5), B.leaf[1], T(sx * 10, 27, 3), 0, 0.15);
  }
  // Kopf hängt nach vorn, Augen erloschen, Baum auf der Kuppel
  g.add(cyl(6, 6.5, 7, 12), rust, T(0, 26, 4, 0.5, 0, 0));
  g.add(sph(6, 12, 6), rust, T(0, 29, 5.5, 0.5, 0, 0, 1, 0.7, 1));
  for (const sx of [-1, 1]) g.add(cyl(1.3, 1.3, 0.6, 10), 0x1a1410, T(sx * 2.4, 25.5, 10, Math.PI / 2 + 0.5, 0, 0));
  g.add(cyl(0.8, 1.2, 8, 7), B.bark, T(0, 34, 6));
  g.add(sph(5.5, 9, 6), B.leaf[1], T(0, 40, 6, 0, 0, 0, 1.2, 0.8, 1.2), 0, 0.2);
  // Wasserfall aus der Brust in einen See
  g.add(box(4, 30, 1.2), 0xbfe6f0, tf(0, 8, 12), 0.45, 0.2);
  g.add(cyl(14, 14, 0.4, 16), 0x8fc8d8, tf(0, 0.5, 18, 0, 0, 0, 1, 1, 0.5), 0.35);
  for (let i = 0; i < 8; i++) g.add(sph(1.5, 6, 4), B.flower[i % 3], tf(-12 + i * 3.4, 1.4, 24 + (i % 2) * 2), 0.2);
  // Gefallene Laterne liegt im Gras
  g.add(cyl(2.4, 2, 4.5, 8), 0x6a5a44, tf(19, 1.5, 16, 0, 0, Math.PI / 2 - 0.3));
}

/** Messing-Skyline mit Uhrmond ↔ überwucherte Ruinen-Silhouette mit zerbrochenem Ziffernblatt. */
export function buildClockworkBackdrop(): THREE.BufferGeometry {
  DETAIL = 1;
  const b = new SkinBuilder();
  const r = rng(424);
  for (let i = 0; i < 16; i++) {
    const x = -130 + i * 17 + r() * 8;
    const h = 14 + r() * 26;
    const w = 7 + r() * 8;
    const z = i % 2 ? 4 : 0;
    const a = at(b, x, -8, z, 0, 1, 0);
    a.add(box(w, h, 3), i % 2 ? 0x1f2c52 : 0x26345e, tf(0, h / 2, 0));
    if (r() < 0.5) a.add(cone(w * 0.55, h * 0.3, 4), 0x2c4a5e, tf(0, h + h * 0.15, 0, 0, Math.PI / 4, 0));
    for (let j = 0; j < 5; j++) a.add(box(0.9, 1.2, 0.3), A.window, tf((r() - 0.5) * w * 0.7, 3 + r() * (h - 5), 1.6), 0.9);
    const g = at(b, x, -8, z, 0, 1, 1);
    const hb = h * (0.78 + r() * 0.18);
    g.add(box(w, hb, 3), i % 2 ? 0x6e5a5a : 0x5e4c50, tf(0, hb / 2, 0));
    // abgebrochene Kante oben, Efeu, dunkle Fensterhöhlen
    g.add(box(w * 0.45, h * 0.12, 3), 0x6e5a5a, tf(-w * 0.2, hb + h * 0.04, 0, 0, 0, 0.25));
    g.add(box(w * 0.6, hb * 0.55, 0.3), B.leaf[i % 3], tf(w * 0.15, hb * 0.27, 1.6), 0, 0);
    for (let j = 0; j < 3; j++) g.add(box(0.9, 1.2, 0.3), 0x2a2018, tf((r() - 0.5) * w * 0.7, 3 + r() * (hb - 5), 1.6));
    if (i % 3 === 0) g.add(sph(w * 0.55, 6, 4), B.leaf[(i + 1) % 3], tf(w * 0.1, hb + 1, 0, 0, 0, 0, 1, 0.7, 1));
  }
  // Uhr-Mond (Position wie die Strahlen in Backdrop): leuchtendes Ziffernblatt mit tickenden Zeigern
  const mx = 24;
  const my = 46;
  const m = at(b, mx, my - 9, -10, 0, 1, 0);
  m.add(cyl(9, 9, 0.5, 24), 0xfff1c8, tf(0, 0, 0, Math.PI / 2, 0, 0), 1);
  m.add(torus(9.2, 0.6, 4, 24), A.brass, tf(0, 0, 0.3), 0.6);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    m.add(box(0.5, i % 3 ? 1.0 : 2.0, 0.2), 0x6a4a1a, tf(Math.cos(ang) * 7.6, Math.sin(ang) * 7.6, 0.4, 0, 0, ang + Math.PI / 2), 0.3);
  }
  m.add(box(0.5, 13, 0.2), 0x4a3210, tf(0, 0, 0.6), 0.2, SPIN_Z);
  m.add(box(9, 0.6, 0.2), 0x4a3210, tf(0, 0, 0.7), 0.2, -SPIN_Z);
  // B: Sonne im Dunst hinter einem zerbrochenen, bewachsenen Ziffernblatt
  const s = at(b, mx, my - 9, -10, 0, 1, 1);
  s.add(cyl(10, 10, 0.4, 20), 0xfff0c0, tf(0, 0, -0.6, Math.PI / 2, 0, 0), 0.9);
  s.add(torus(9.2, 0.6, 4, 24), B.rust, tf(-1, -1, 0.3, 0, 0, 0));
  s.add(box(0.5, 8, 0.2), B.rustDark, tf(-1, -4, 0.6, 0, 0, 0.5));
  for (let i = 0; i < 6; i++) s.add(sph(1.4, 5, 4), B.leaf[i % 3], tf(-8 + i * 2, -9 + Math.sin(i) * 1.5, 0.5));
  // Luftschiffe mit Leuchtfenstern und tickendem Propeller ↔ Vogelschwärme im Abendlicht
  for (const [x, y, z, k] of [[-6, 34, 2, 0.8], [58, 24, 2, 0.7], [110, 38, 0, 0.8]] as const) {
    const sh = at(b, x, y, z, 0, k, 0);
    sh.add(sph(6, 12, 7), 0x8a5a3a, tf(0, 0, 0, 0, 0, 0, 2.2, 0.75, 0.75));
    for (let i = -2; i <= 2; i++) sh.add(torus(4.6 - Math.abs(i) * 0.9, 0.25, 3, 14), A.brass, tf(i * 4.2, 0, 0, 0, Math.PI / 2, 0, 1, 0.75, 1));
    sh.add(box(6, 1.6, 2), A.ironDark, tf(0, -5.4, 0));
    for (let i = 0; i < 5; i++) sh.add(box(0.7, 0.6, 0.2), A.window, tf(-2.4 + i * 1.2, -5.4, 1.05), 1);
    sh.add(box(0.3, 4, 0.3), A.brass, tf(-13.6, 0, 0.6), 0.3, SPIN_Z);
    sh.add(box(2, 3, 0.3), 0x5a3a28, tf(-12.4, 2.4, 0, 0, 0, 0.4));
  }
  for (let f = 0; f < 3; f++) {
    const fx = -60 + f * 55 + r() * 10;
    const fy = 20 + r() * 18;
    for (let i = 0; i < 7; i++) {
      const bx = fx + (i - 3) * 2.4;
      const by = fy - Math.abs(i - 3) * 1.2 + r();
      const bird = at(b, bx, by, 2, 0, 1, 1);
      bird.add(box(1.4, 0.18, 0.3), 0x3a2a22, tf(-0.55, 0.15, 0, 0, 0, 0.35), 0, 0.4);
      bird.add(box(1.4, 0.18, 0.3), 0x3a2a22, tf(0.55, 0.15, 0, 0, 0, -0.35), 0, 0.4);
    }
  }
  guardian(b, -15, -2, 1.15);
  return b.build();
}
