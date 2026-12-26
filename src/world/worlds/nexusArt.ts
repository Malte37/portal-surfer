// Nexus (A: Leere) und Supernova (B): Trümmer aller sechs Welten schweben um eine Straße ins Nichts.
// Jeder Dimensionssprung zeigt an derselben Stelle ein Bruchstück einer ANDEREN Welt – in A kalt beleuchtet, in B verkohlt und glühend.
// Am Horizont der Endgegner: Maske, Hörner, Zyklopenauge, schnappender Kiefer; die Straße führt in sein Maul.
// Bewegung kommt aus dem Skin-Shader (Stil 6): 2.x tickt, 7.x schwebt, 8.x Kiefer, 9.x pulsiert im Beat.
import * as THREE from 'three';
import { PALETTE } from '../../config/palette';
import { TUNING } from '../../config/tuning';
import { mergeSimple } from '../../render/geometry';
import { SkinBuilder, rng, tf, type SkinDim } from '../../render/skin';
import { buildExtras, buildSweepArm } from './extras';
import type { ObstacleSkins, WagonSkins } from './WorldConfig';
import { wedgeGeo } from './pumpkinArt';

const D = PALETTE.danger;
const OL = 0.035;

/** Stoff der Dimension: Fels, Kante, Licht. Index 0 = Leere, 1 = Supernova. */
const ROCK = [0x3a2c86, 0x3a2422] as const;
const ROCK_L = [0x6a56c8, 0x74483a] as const;
const ROCK_D = [0x1d1550, 0x1c1012] as const;
const GLOW = [0x5ff0ff, 0xffb030] as const;
const GLOW2 = [0xb07cff, 0xff6a1a] as const;
const HOT = [0xe8fbff, 0xfff2c4] as const;

let DETAIL = 1;
const seg = (n: number): number => Math.max(3, Math.round(n * DETAIL));
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d, 1, 1, d > 6 ? Math.ceil(d / 6) : 1);
const sph = (r: number, ws = 8, hs = 6): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs));
const hemi = (r: number, ws = 10, hs = 4): THREE.BufferGeometry => new THREE.SphereGeometry(r, seg(ws), seg(hs), 0, Math.PI * 2, 0, Math.PI / 2);
const cyl = (rt: number, rb: number, h: number, s = 8): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, seg(s));
const cone = (r: number, h: number, s = 5): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, s <= 5 ? s : seg(s));
const ring = (r: number, t: number, rs = 5, ts = 20, a = Math.PI * 2): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, seg(rs), seg(ts), a);
const gem = (r: number): THREE.BufferGeometry => new THREE.OctahedronGeometry(r);
const rockGeo = (r: number): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 0);
/** Kristallsplitter: schlanke Doppelspitze. */
const shard = (r: number, h: number): THREE.BufferGeometry => new THREE.OctahedronGeometry(1).scale(r, h / 2, r);

/** Flache Platte aus einem Umriss (x, y), Dicke d. */
function plate(pts: [number, number][], d: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}
const mirror = (pts: [number, number][]): [number, number][] => pts.map(([x, y]): [number, number] => [-x, y]).reverse();

/** Zahnrad als EIN Teil, damit es um die eigene Achse tickt. */
function gearGeo(r: number, t: number, n: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [cyl(r * 0.82, r * 0.82, t, 14).rotateX(Math.PI / 2)];
  for (let i = 0; i < n; i++) parts.push(box(r * 0.26, r * 0.4, t).translate(0, r * 0.86, 0).rotateZ((i / n) * Math.PI * 2));
  return mergeSimple(parts);
}

/** Strahlenkranz aus Zacken als EIN Teil. */
function crownGeo(r: number, n: number, w: number, h: (i: number) => number, d = 0.4): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const hh = h(i);
    parts.push(new THREE.ConeGeometry(w, hh, 4).scale(1, 1, d).translate(0, r + hh / 2, 0).rotateZ((i / n) * Math.PI * 2));
  }
  return mergeSimple(parts);
}

class P {
  constructor(
    readonly b: SkinBuilder,
    readonly G: THREE.Matrix4,
    readonly dim: 0 | 1,
    readonly outline = 0,
    /** Alle Teile schweben gemeinsam (7.x). */
    readonly float = 0,
  ) {}
  add(geo: THREE.BufferGeometry, color: number, local: THREE.Matrix4, glow = 0, sway = this.float, outline = this.outline): void {
    this.b.add(geo, { color, glow, dim: this.dim, outline, sway }, this.G.clone().multiply(local));
  }
}

const at = (b: SkinBuilder, x: number, y: number, z: number, ry: number, s: number, dim: 0 | 1, outline = 0, float = 0): P =>
  new P(b, tf(x, y, z, 0, ry, 0, s, s, s), dim, outline, float);

const ca = new THREE.Color();
const cb = new THREE.Color();
/** Weltfarbe im Licht der Dimension: A leicht violett, B verkohlt. */
function tone(hex: number, dim: SkinDim): number {
  ca.setHex(hex);
  cb.setHex(dim ? 0x2a1614 : 0x4a34b0);
  return ca.lerp(cb, dim ? 0.55 : 0.22).getHex();
}

// ================= Bruchstücke der sechs Welten (stehen auf y = 0, etwa 4 m breit) =================

type Frag = (p: P, r: () => number) => void;

/** Kürbis-Nacht: Grinsekürbis und schiefer Grabstein. */
const fragPumpkin: Frag = (p) => {
  const c = (h: number): number => tone(h, p.dim);
  const lit = p.dim ? 0xffd060 : 0xffc23a;
  for (let i = 0; i < 5; i++) p.add(sph(1.05, 8, 6), c(i % 2 ? 0xff8a1e : 0xf06a10), tf(Math.sin((i / 5) * 6.28) * 0.42 - 0.4, 1.1, Math.cos((i / 5) * 6.28) * 0.42, 0, 0, 0, 0.95, 1, 0.95));
  p.add(cyl(0.12, 0.2, 0.6, 6), c(0x4a8a3a), tf(-0.35, 2.35, 0, 0, 0, 0.25));
  for (const sx of [-0.45, 0.45]) p.add(cone(0.3, 0.42, 3), lit, tf(sx - 0.4, 1.45, 1.36), 1.2);
  for (let i = 0; i < 5; i++) p.add(box(0.27, 0.24, 0.1), lit, tf(-0.94 + i * 0.27, 0.78 + Math.abs(i - 2) * 0.1, 1.42 - Math.abs(i - 2) * 0.05), 1.2);
  p.add(box(1.1, 1.7, 0.35), c(0x9a90b8), tf(1.6, 0.8, -0.4, 0, -0.3, -0.18));
  p.add(cyl(0.55, 0.55, 0.35, 10), c(0x9a90b8), tf(1.75, 1.6, -0.4, Math.PI / 2, 0.18, 0));
};

/** Pixel-Reich: Grasblöcke mit Klötzchenbaum. */
const fragPixel: Frag = (p) => {
  const c = (h: number): number => tone(h, p.dim);
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
    if (x === 1 && z === -1) continue;
    const h = 0.9 + ((x * 3 + z * 5 + 9) % 3) * 0.45;
    p.add(box(1.02, h, 1.02), c(0x8a5a34), tf(x * 1.02, h / 2, z * 1.02));
    p.add(box(1.04, 0.32, 1.04), c((x + z) % 2 ? 0x46d45e : 0x2fb84e), tf(x * 1.02, h + 0.1, z * 1.02));
  }
  p.add(box(0.5, 1.9, 0.5), c(0x7a4a2a), tf(-0.5, 2.4, -0.4));
  for (const [x, y, z, s] of [[-0.5, 3.6, -0.4, 1.9], [-0.9, 4.5, -0.2, 1.1], [0.35, 3.9, 0.1, 0.95]] as const) p.add(box(s, s * 0.8, s), c(0x3ad070), tf(x, y, z));
  p.add(box(0.55, 0.55, 0.55), p.dim ? 0xffd060 : 0xff5cf0, tf(1.2, 2.6, 0.9, 0.6, 0.6, 0), 1.1);
};

/** Uhrwerk-Stadt: tickende Zahnräder und ein Zifferblatt. */
const fragClock: Frag = (p) => {
  const c = (h: number): number => tone(h, p.dim);
  p.add(box(3.4, 0.5, 1.6), c(0x3a4a78), tf(0, 0.25, 0));
  p.add(box(0.5, 2.6, 0.5), c(0x5a6a98), tf(-0.6, 1.6, -0.3));
  p.add(gearGeo(1.7, 0.35, 10), c(0xe8b040), tf(-0.6, 2.6, 0.1), 0, 2, 0);
  p.add(gearGeo(1.05, 0.35, 8), c(0xc87830), tf(1.45, 1.35, 0.25), 0, -2, 0);
  p.add(cyl(0.8, 0.8, 0.12, 14), p.dim ? 0xffe0a0 : 0xe8f4ff, tf(-0.6, 2.6, 0.36, Math.PI / 2, 0, 0), 0.55);
  p.add(box(0.1, 0.62, 0.06), c(0x1a1430), tf(-0.6, 2.85, 0.46));
  p.add(box(0.44, 0.1, 0.06), c(0x1a1430), tf(-0.42, 2.6, 0.46));
};

/** Spielzeugzimmer: Steckklötze und ein Ball. */
const fragToy: Frag = (p) => {
  const c = (h: number): number => tone(h, p.dim);
  const brick = (x: number, y: number, z: number, ry: number, col: number): void => {
    p.add(box(1.9, 0.85, 1.0), c(col), tf(x, y + 0.42, z, 0, ry, 0));
    for (const [sx, sz] of [[-0.55, -0.25], [0, 0.25], [0.55, -0.25]]) p.add(cyl(0.2, 0.2, 0.2, 8), c(col), tf(x + Math.cos(ry) * sx + Math.sin(ry) * sz, y + 0.92, z - Math.sin(ry) * sx + Math.cos(ry) * sz));
  };
  brick(-0.8, 0, 0, 0.1, 0xf03a3a);
  brick(1.0, 0, 0.1, -0.25, 0x2f7ff0);
  brick(0.0, 0.88, 0, 0.35, 0xffcc30);
  brick(-0.3, 1.76, 0.05, -0.3, 0x3cd060);
  p.add(sph(0.7, 10, 7), c(0xff5a9a), tf(1.0, 1.6, 0.2));
  p.add(ring(0.7, 0.08, 4, 14), p.dim ? 0xffd060 : 0xffffff, tf(1.0, 1.6, 0.2, 0.5, 0.4, 0), 0.6);
};

/** Kipp-Wüste: Felsbogen, Stufen und ein Sandstrahl ins Nichts. */
const fragDesert: Frag = (p) => {
  const c = (h: number): number => tone(h, p.dim);
  p.add(hemi(1.9, 9, 3), c(0xffa050), tf(0, 0, 0, 0, 0, 0, 1.1, 0.35, 0.9));
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) p.add(box(0.95 - i * 0.08, 0.95, 0.95), c(i % 2 ? 0xf0b070 : 0xe07848), tf(sx * (1.25 - i * 0.12), 0.6 + i * 0.92, 0, 0, i * 0.12, sx * 0.05));
  p.add(box(3.4, 0.7, 1.1), c(0xf8c080), tf(0, 3.4, 0, 0, 0, 0.05));
  p.add(cone(0.5, 1.1, 4), c(0xe84a9a), tf(0.2, 4.2, 0));
  p.add(cyl(0.22, 0.12, 4.4, 6), p.dim ? 0xffb040 : 0xffc47a, tf(1.6, -2.0, 0.7), 0.45);
};

/** Dschungel-Tempel: gebrochene Säule, Moos und ein Jade-Auge. */
const fragTemple: Frag = (p) => {
  const c = (h: number): number => tone(h, p.dim);
  p.add(box(3.2, 0.6, 2.4), c(0xb0905c), tf(0, 0.3, 0));
  p.add(box(2.5, 0.55, 1.9), c(0xe0c48c), tf(0, 0.85, 0));
  p.add(cyl(0.5, 0.56, 2.8, 8), c(0xe8d098), tf(-0.75, 2.4, 0));
  p.add(cyl(0.5, 0.56, 1.3, 8), c(0xd8bc84), tf(0.8, 1.7, 0.1, 0, 0, 0.12));
  p.add(box(1.4, 0.4, 1.3), c(0xf6e2ac), tf(-0.75, 3.95, 0));
  p.add(sph(0.7, 7, 4), c(0x4cc84e), tf(-0.6, 4.2, 0, 0, 0, 0, 1.2, 0.5, 1));
  p.add(sph(0.6, 7, 4), c(0x4cc84e), tf(0.8, 2.4, 0.1, 0, 0, 0, 1.1, 0.5, 1));
  p.add(gem(0.45), p.dim ? 0xffd060 : 0x3affb0, tf(0.1, 1.9, 0.7), 1.1);
};

const FRAGS: readonly Frag[] = [fragPumpkin, fragPixel, fragClock, fragToy, fragDesert, fragTemple];

/** Schwebender Brocken: abgerissener Fels mit leuchtenden Kristallen darunter, oben das Stück Welt. */
function island(b: SkinBuilder, x: number, y: number, z: number, side: number, s: number, kind: number, r: () => number): void {
  const fl = (r() < 0.5 ? 1 : -1) * (7 + (0.35 + r() * 0.35) / 16);
  const ry = -side * (0.25 + r() * 0.5);
  for (const dim of [0, 1] as const) {
    const p = at(b, x, y, z, ry, s, dim, 0, fl);
    p.add(cyl(2.4, 1.9, 0.7, 7), ROCK_L[dim], tf(0, -0.35, 0));
    p.add(cone(1.95, 2.8, 7), ROCK[dim], tf(0.1, -2.0, 0, Math.PI, 0.4, 0));
    p.add(cone(0.9, 1.8, 5), ROCK_D[dim], tf(-1.1, -1.4, 0.5, Math.PI, 0, -0.15));
    p.add(shard(0.26, 2.0), GLOW[dim], tf(0.9, -1.5, 1.1, 0, 0, 0.35), 0.9);
    p.add(shard(0.18, 1.4), GLOW2[dim], tf(-0.5, -1.7, 1.4, 0, 0, -0.3), 0.8);
    FRAGS[(kind + dim * 3) % 6](p, r);
  }
}

/** Abgerissene Straßenkante: Schollen hängen seitlich unter der Fahrbahn, dazwischen leuchtet Energie. */
function roadEdge(b: SkinBuilder, side: number, L: number, r: () => number): void {
  for (const dim of [0, 1] as const) {
    b.add(box(0.5, 0.34, L), { color: ROCK_L[dim], dim }, tf(side * 4.15, 0.03, 0));
    b.add(box(0.2, 0.05, L), { color: GLOW[dim], dim, glow: 0.7 }, tf(side * 4.12, 0.23, 0));
  }
  for (let z = -L / 2 + 1.4; z < L / 2; z += 2.9) {
    const w = 0.7 + r() * 0.9;
    const h = 1.2 + r() * 2.2;
    const t = (r() - 0.5) * 0.4;
    for (const dim of [0, 1] as const) b.add(cone(w, h, 5), { color: (z * 7) % 2 > 0 ? ROCK[dim] : ROCK_D[dim], dim }, tf(side * (4.35 + w * 0.35), -h / 2 + 0.1, z, Math.PI, r() * 3, side * t, 1, 1, 1.7));
  }
}

/** Lose Kristallsplitter, die neben der Straße aufragen. */
function crystals(b: SkinBuilder, x: number, z: number, side: number, s: number, r: () => number): void {
  const t = r() * 0.3;
  for (const dim of [0, 1] as const) {
    const p = at(b, x, -0.6, z, t, s, dim);
    p.add(rockGeo(1.1), ROCK_D[dim], tf(0, -0.3, 0, 0.4, 0.3, 0, 1.2, 0.8, 1));
    for (let i = 0; i < 4; i++) {
      const h = [4.2, 2.8, 2.2, 1.7][i];
      const a = [-0.1, 0.42, -0.5, 0.8][i];
      p.add(shard(0.42 - i * 0.05, h), i === 0 ? ROCK_L[dim] : i % 2 ? GLOW2[dim] : ROCK[dim], tf(Math.sin(a) * h * 0.4 * side, h * 0.38, i % 2 ? 0.4 : -0.1, 0, i, -a * side), i % 2 ? 0.55 : 0);
    }
    p.add(shard(0.14, 2.4), HOT[dim], tf(0.12 * side, 1.5, 0.42, 0, 0, 0.1 * side), 1);
  }
}

// ================= Wahrzeichen =================

/** Zerbrochener Portalring um die Straße: innen Runensegmente, außen tickt ein Zackenkranz im Beat. */
function brokenRing(b: SkinBuilder, z: number): void {
  const R = 10.5;
  const cy = 3.6;
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, cy, z, 0, 1, dim, OL);
    const n = 16;
    for (let i = 0; i < n; i++) {
      if (dim ? i === 2 || i === 9 : i === 5 || i === 12) continue; // je Dimension fehlen andere Stücke
      const a = (i / n) * Math.PI * 2;
      const off = R + (i % 5 === 2 ? 0.9 : 0);
      p.add(box(3.7, 1.9, 2.2), i % 2 ? ROCK[dim] : ROCK_L[dim], tf(Math.cos(a) * off, Math.sin(a) * off, 0, 0, 0, a + Math.PI / 2));
      p.add(box(1.5, 0.5, 0.2), GLOW[dim], tf(Math.cos(a) * off, Math.sin(a) * off, 1.15, 0, 0, a + Math.PI / 2 + (i % 3 ? 0.5 : 0)), 1, 0, 0);
    }
    p.add(crownGeo(R + 1.3, 20, 0.7, (i) => (i % 2 ? 1.5 : 3.2)), GLOW2[dim], tf(0, 0, -0.6), 0.35, 2, 0);
    p.add(ring(R - 1.15, 0.14, 4, 40), HOT[dim], tf(0, 0, 0.6), 1, 0, 0);
  }
}

/** Schwerter gefallener Riesen: Hier hat sich schon mal jemand mit ihm angelegt. */
function giantSwords(b: SkinBuilder, z: number, side: number): void {
  for (const dim of [0, 1] as const) {
    for (const [dx, dz, k, lean, turn] of [[12.4, 0, 1, 0.2, 0.25], [10.2, 7.5, 0.5, -0.24, -0.5], [15.5, -7, 0.72, 0.38, 0.7]] as const) {
      const p = at(b, side * dx, -1.5, z + dz, side * turn, k, dim, OL);
      // Klinge steckt im Boden, die Spitze unsichtbar darunter; Scharten an beiden Schneiden
      const m = (x: number, y: number, zz = 0): THREE.Matrix4 => tf(0, 0, 0, 0, 0, -side * lean).multiply(tf(x, y, zz));
      p.add(plate([[-1.7, 0], [-1.7, 5.2], [-1.2, 5.7], [-1.7, 6.3], [-1.7, 13], [1.7, 13], [1.7, 9.2], [1.1, 8.6], [1.7, 7.9], [1.7, 0]], 0.7), dim ? 0xb87848 : 0x9a90f0, m(0, 0), 0.08);
      p.add(box(0.55, 12, 0.95), ROCK_D[dim], m(0, 6.4), 0);
      p.add(box(0.2, 9, 1.05), GLOW[dim], m(0, 6.6), 1, 0, 0);
      p.add(box(7.4, 1.2, 1.5), ROCK_L[dim], m(0, 13.5), 0);
      for (const sx of [-1, 1]) p.add(cone(0.8, 2.2, 5), GLOW2[dim], m(sx * 3.9, 14.3), 0.5);
      p.add(gem(1.0), HOT[dim], m(0, 13.5, 0.7), 1, 9.12, 0);
      p.add(cyl(0.5, 0.6, 4, 7), dim ? 0x6a2438 : 0x4a2a8a, m(0, 16), 0);
      p.add(sph(1.0, 7, 5), ROCK_L[dim], m(0, 18.4), 0);
      p.add(rockGeo(2.6), ROCK[dim], tf(0, 0.2, 0, 0.4, 0.8, 0, 1.4, 0.6, 1.1), 0);
    }
  }
}

/** Zerborstener Planet: Schalenstücke um einen Kern, der im Beat pulsiert. */
function shatteredPlanet(b: SkinBuilder, z: number, side: number, r: () => number): void {
  const x = side * 15.5;
  const y = 8.5;
  for (const dim of [0, 1] as const) {
    const p = at(b, x, y, z, 0, 1, dim, OL);
    p.add(sph(2.9, 12, 8), HOT[dim], tf(0, 0, 0), 1.1, 9.22, 0);
    p.add(sph(3.6, 10, 7), GLOW[dim], tf(0, 0, -0.9), 0.7, 9.12, 0);
  }
  for (let i = 0; i < 15; i++) {
    // Gleichmäßig auf der Kugel verteilt, zur Straße hin aufgebrochen
    const t = Math.acos(1 - (2 * (i + 0.5)) / 15);
    const f = i * 2.39996;
    const dir = new THREE.Vector3(Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f));
    const open = Math.max(0, dir.x * -side * 0.7 + dir.z * 0.7);
    const d = 5.0 + open * 2.6 + r() * 0.5;
    const s = 1.8 - open * 0.5;
    const rx = r() * 3;
    const ry = r() * 3;
    const land = [0x3cc45e, 0xff8a1e, 0xe8b040, 0xf03a6a, 0xffa050, 0x2f7ff0][i % 6];
    for (const dim of [0, 1] as const) {
      b.add(rockGeo(s), { color: i % 3 ? ROCK[dim] : tone(land, dim), dim, outline: OL, sway: 7 + 0.3 / 16 }, tf(x + dir.x * d, y + dir.y * d, z + dir.z * d, rx, ry, 0, 1.15, 0.8, 1));
    }
  }
  for (const dim of [0, 1] as const) {
    const p = at(b, x, y, z, 0, 1, dim);
    p.add(ring(8.4, 0.16, 4, 34), GLOW2[dim], tf(0, 0, 0, 1.25, 0.3 * side, 0), 0.9, 0, 0);
    p.add(crownGeo(8.6, 14, 0.5, (i) => 0.8 + (i % 3) * 0.5, 0.6), ROCK_L[dim], tf(0, 0, 0, 1.25, 0.3 * side, 0), 0, 0, 0);
  }
}

/** Gerissene Riesenketten links und rechts der Straße; daneben hängt ein Splitter mit offenem Weltenfenster. */
function chains(b: SkinBuilder, z: number): void {
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, 0, z, 0, 1, dim, OL);
    for (const [k, y0, y1] of [[0, 4, 13.5], [1, 13.5, 5]] as const) {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const x = -17 + t * 34;
        // Über der Straße gerissen: der Blick auf den Endgegner bleibt frei
        if (Math.abs(x) < 7.5) continue;
        const y = y0 + (y1 - y0) * t + Math.cos(t * Math.PI * 2) * -0.6;
        const rz = Math.atan2(y1 - y0, 34) + Math.PI / 2;
        p.add(ring(1.15, 0.34, 5, 10), i % 3 === 1 ? ROCK_L[dim] : ROCK[dim], tf(x, y, (k ? -2.2 : 2.2) + (i % 2) * 0.1, 0, i % 2 ? Math.PI / 2 : 0, 0).multiply(tf(0, 0, 0, 0, 0, i % 2 ? 0 : rz, 0.8, 1.35, 1)), 0);
        if (i % 3 === 1) p.add(gem(0.4), GLOW[dim], tf(x, y, (k ? -2.2 : 2.2) + 0.5), 1, 0, 0);
      }
    }
    // Weltenfenster: Splitter mit Blick in eine andere Welt
    p.add(plate([[-3.4, 0], [-1.6, 3.6], [1.2, 4.4], [3.6, 1.4], [2.2, -2.6], [-1.4, -3.0]], 0.7), ROCK_D[dim], tf(15.5, 13.2, 0), 0, 7.03);
    p.add(plate([[-2.8, 0], [-1.4, 2.9], [1.0, 3.6], [2.9, 1.2], [1.8, -2.0], [-1.2, -2.4]], 0.2), GLOW2[dim], tf(15.5, 13.2, 0.45), 0.8, 7.03, 0);
    p.add(shard(0.7, 4.6), HOT[dim], tf(15.5, 13.5, 0.7, 0, 0, 0.3), 1.1, 7.03, 0);
  }
}

const BUDGET = 11200;

export function buildNexusScenery(seed: number, L: number): THREE.BufferGeometry {
  DETAIL = 0.72;
  const b = new SkinBuilder();
  const r = rng(seed * 7351 + 211);
  const heroSide = seed % 2 ? 1 : -1;
  const hz = -L * 0.2;
  const hero = seed % 4;
  if (hero === 1) brokenRing(b, hz);
  else if (hero === 2) giantSwords(b, hz, heroSide);
  else if (hero === 3) shatteredPlanet(b, hz, heroSide, r);
  else chains(b, hz);
  let kind = seed * 2;
  for (const side of [-1, 1]) {
    roadEdge(b, side, L, r);
    const heroHere = (hero === 2 || hero === 3) && side === heroSide;
    // Nahe Kristalle am Rand
    for (let z = -L / 2 + 3 + r() * 3; z < L / 2 - 1; z += 9 + r() * 5) {
      if (hero === 1 && Math.abs(z - hz) < 4) continue;
      if (hero === 2 && heroHere && Math.abs(z - hz) < 9) continue;
      crystals(b, side * (6.1 + r() * 1.0), z, side, 0.75 + r() * 0.45, r);
    }
    // Inseln: nah und klein, weiter weg groß und in verschiedenen Höhen
    let n = 0;
    for (let z = -L / 2 + 5 + r() * 4; z < L / 2 - 3; z += 8.5 + r() * 3) {
      if (b.triangleCount > BUDGET * (side < 0 ? 0.62 : 0.93)) break;
      if (heroHere && Math.abs(z - hz) < 12) continue;
      const near = n % 2 === 0;
      if (near && hero === 1 && Math.abs(z - hz) < 6) continue;
      if (near) island(b, side * (9.4 + r() * 1.4), -0.8 + r() * 1.8, z, side, 0.85 + r() * 0.2, kind++, r);
      else island(b, side * (15.5 + r() * 4), 1.5 + r() * 6, z, side, 1.5 + r() * 0.6, kind++, r);
      n++;
    }
  }
  return b.build();
}

// ================= Hindernisse =================

function spikes(p: P, w: number, y: number, n: number, size: number, z = 0): void {
  for (let i = 0; i < n; i++) p.add(cone(size * 0.5, size, 4), D, tf(-w / 2 + (i + 0.5) * (w / n), y + size / 2, z, 0, Math.PI / 4, 0), 1, 0, 0);
}

/** Schräge Gefahren-Augen (Schlitze). */
function eyes(p: P, y: number, z: number, s = 1): void {
  for (const sx of [-1, 1]) p.add(plate([[0.08, -0.02], [0.52, 0.2], [0.44, -0.1], [0.2, -0.16]].map(([x, yy]): [number, number] => [x * sx * s, yy * s]), 0.08), D, tf(0, y, z), 1.1, 0, 0);
}

export function buildNexusObstacles(o: { width: number; lowHeight: number; wallHeight: number; riftHeight: number }): ObstacleSkins {
  DETAIL = 1;
  const W = o.width;
  const sk = (fn: (p: P) => void, bar = false): THREE.BufferGeometry => {
    const b = new SkinBuilder();
    for (const dim of [0, 1] as const) fn(at(b, 0, 0, 0, 0, 1, dim, OL));
    if (bar) {
      b.add(box(W, 0.08, 0.12), { color: D, glow: 1, dim: 2 }, tf(0, 0.02, 0.34));
      for (let i = 0; i < 6; i++) b.add(cone(0.11, 0.22, 4), { color: D, glow: 1, dim: 2 }, tf(-W / 2 + (i + 0.5) * (W / 6), 0.15, 0.34, 0, Math.PI / 4, 0));
    }
    return b.build();
  };

  // low 0: Reihe aus Kristallzacken
  const low0 = sk((p) => {
    p.add(box(1.8, 0.2, 0.5), ROCK[p.dim], tf(0, 0.1, 0));
    for (let i = 0; i < 6; i++) p.add(shard(0.19, 0.8), i % 2 ? GLOW[p.dim] : ROCK_L[p.dim], tf(-0.75 + i * 0.3, 0.24, i % 2 ? 0.08 : -0.06, 0, i, (i - 2.5) * -0.12), i % 2 ? 0.6 : 0);
  }, true);
  // low 1: umgestürztes Säulenstück mit Glutriss
  const low1 = sk((p) => {
    p.add(cyl(0.27, 0.27, W * 0.94, 7), ROCK_L[p.dim], tf(0, 0.27, 0, 0, 0, Math.PI / 2));
    for (const x of [-0.6, 0, 0.6]) p.add(cyl(0.3, 0.3, 0.12, 7), GLOW[p.dim], tf(x, 0.27, 0, 0, 0, Math.PI / 2), 0.8, 0, 0);
  }, true);
  // low 2: Weltentrümmer – Würfel, Zahnrad, Kürbis
  const low2 = sk((p) => {
    p.add(box(0.5, 0.46, 0.46), tone(0x3cd060, p.dim), tf(-0.62, 0.23, 0, 0, 0.2, 0));
    p.add(gearGeo(0.33, 0.2, 7), tone(0xe8b040, p.dim), tf(0, 0.32, 0.05), 0, 0, 0);
    p.add(sph(0.3, 9, 6), tone(0xff8a1e, p.dim), tf(0.62, 0.27, 0, 0, 0, 0, 1.05, 0.85, 1));
    for (const sx of [-0.1, 0.1]) p.add(cone(0.07, 0.1, 3), 0xffd060, tf(0.62 + sx, 0.33, 0.27), 1.2, 0, 0);
  }, true);

  // wall 0: Maske des Verschlingers – kleiner Bruder des Endgegners
  const HALF: [number, number][] = [[0, 0.1], [0.42, 0.25], [0.78, 0.95], [0.92, 1.9], [0.6, 2.55], [0.22, 2.25], [0, 2.5]];
  const wall0 = sk((p) => {
    for (const pts of [HALF, mirror(HALF)]) p.add(plate(pts, 0.55), p.dim ? 0x5a3a34 : ROCK_L[0], tf(0, 0, 0));
    p.add(box(0.14, 2.1, 0.6), ROCK_D[p.dim], tf(0, 1.25, 0.02), 0, 0, 0);
    eyes(p, 1.62, 0.3, 1.25);
    p.add(plate([[-0.5, 0.95], [0.5, 0.95], [0.32, 0.5], [-0.32, 0.5]], 0.08), GLOW[p.dim], tf(0, 0, 0.28), 1, 0, 0);
    for (let i = 0; i < 4; i++) p.add(cone(0.1, 0.34, 4), ROCK_D[p.dim], tf(-0.36 + i * 0.24, 0.84, 0.34, Math.PI, 0, 0), 0, 0, 0);
    for (const sx of [-1, 1]) {
      p.add(cone(0.24, 1.0, 5), ROCK[p.dim], tf(sx * 0.82, 2.65, 0, 0, 0, -sx * 0.35));
      p.add(cone(0.1, 0.36, 4), D, tf(sx * 1.0, 3.12, 0, 0, 0, -sx * 0.35), 1, 0, 0);
    }
    spikes(p, 0.8, 2.45, 2, 0.34);
  });
  // wall 1: Kristallmonolith mit Runen
  const wall1 = sk((p) => {
    p.add(cyl(0.62, 0.92, 2.5, 6), ROCK[p.dim], tf(0, 1.25, 0, 0, Math.PI / 6, 0, 1, 1, 0.55));
    for (const [x, h, a] of [[-0.66, 1.9, 0.14], [0.68, 1.6, -0.18]] as const) p.add(shard(0.3, h), GLOW2[p.dim], tf(x, h * 0.42, 0.12, 0, 0, a), 0.5);
    for (let i = 0; i < 3; i++) p.add(box(0.5 - i * 0.1, 0.1, 0.06), GLOW[p.dim], tf(0, 0.55 + i * 0.3, 0.5 - i * 0.035, -0.06, 0, i % 2 ? 0.4 : -0.4), 1, 0, 0);
    eyes(p, 1.85, 0.42, 1.0);
    spikes(p, 1.1, 2.5, 3, 0.4);
  });
  // wall 2: zusammengepresster Turm aus Weltentrümmern
  const wall2 = sk((p) => {
    const c = (h: number): number => tone(h, p.dim);
    p.add(box(1.75, 0.8, 0.85), c(0xe0c48c), tf(0, 0.4, 0, 0, 0.06, 0));
    p.add(box(0.85, 0.75, 0.8), c(0xf03a3a), tf(-0.42, 1.18, 0, 0, -0.1, 0));
    p.add(box(0.85, 0.75, 0.8), c(0x2fb84e), tf(0.45, 1.18, 0, 0, 0.1, 0));
    p.add(box(1.6, 0.7, 0.8), c(0x5a6a98), tf(0, 1.9, 0, 0, 0.08, 0));
    p.add(gearGeo(0.46, 0.16, 8), c(0xe8b040), tf(0.55, 0.62, 0.48), 0, 2, 0);
    p.add(box(1.7, 0.08, 0.84), GLOW[p.dim], tf(0, 0.8, 0), 0.9, 0, 0);
    p.add(box(1.6, 0.08, 0.82), GLOW[p.dim], tf(0, 1.55, 0), 0.9, 0, 0);
    eyes(p, 1.92, 0.44, 1.1);
    spikes(p, 1.5, 2.25, 4, 0.42);
  });

  // mover: rollendes Auge des Verschlingers (vier Iriden rundum, eine schaut immer her)
  const mover = new SkinBuilder();
  const BR = TUNING.obstacles.boulderRadius;
  for (const dim of [0, 1] as const) {
    const p = at(mover, 0, BR, 0, 0, 1, dim, OL);
    p.add(new THREE.IcosahedronGeometry(BR * 0.95, 2), ROCK_L[dim], tf(0, 0, 0));
    for (const sx of [-1, 1]) p.add(cone(0.42, 0.7, 6), ROCK_D[dim], tf(sx * BR * 1.0, 0, 0, 0, 0, (-sx * Math.PI) / 2));
    for (let i = 0; i < 4; i++) {
      const q = new P(mover, tf(0, BR, 0).multiply(tf(0, 0, 0, (i / 4) * Math.PI * 2, 0, 0)), dim, 0);
      q.add(cyl(0.6, 0.66, 0.14, 14), HOT[dim], tf(0, 0, BR * 0.84, Math.PI / 2, 0, 0), 0.8);
      q.add(cyl(0.46, 0.46, 0.14, 14), D, tf(0, 0, BR * 0.9, Math.PI / 2, 0, 0), 1);
      q.add(shard(0.13, 0.8), 0x10040c, tf(0, 0, BR * 0.96, 0, 0, 0, 1, 1, 0.6));
    }
  }

  // riftwall: Kristallportal (Membran ist ein eigenes Mesh)
  const rift = new SkinBuilder();
  const RW = 7.6;
  const RH = o.riftHeight;
  for (const dim of [0, 1] as const) {
    const p = at(rift, 0, 0, 0, 0, 1, dim, OL);
    for (const sx of [-1, 1]) {
      for (let j = 0; j < 4; j++) p.add(cyl(0.5 - (j % 2) * 0.08, 0.62, RH / 4 + 0.05, 6), j % 2 ? ROCK[dim] : ROCK_L[dim], tf((sx * RW) / 2, (j + 0.5) * (RH / 4), 0, 0, j, 0));
      p.add(shard(0.32, 2.2), GLOW2[dim], tf((sx * RW) / 2 + sx * 0.5, RH + 0.5, 0, 0, 0, -sx * 0.4), 0.6);
      for (let j = 0; j < 3; j++) p.add(gem(0.2), GLOW[dim], tf((sx * RW) / 2, 0.8 + j * 1.2, 0.56), 1, 0, 0);
    }
    p.add(plate([[-4.5, 0], [-3.6, 0.7], [-1.2, 0.95], [0, 1.6], [1.2, 0.95], [3.6, 0.7], [4.5, 0]], 1.1), ROCK[dim], tf(0, RH, 0));
    p.add(cyl(0.42, 0.42, 0.12, 12), GLOW[dim], tf(0, RH + 0.72, 0.6, Math.PI / 2, 0, 0), 1, 0, 0);
    p.add(shard(0.1, 0.7), ROCK_D[dim], tf(0, RH + 0.72, 0.7), 0, 0, 0);
    spikes(p, RW - 1, RH + 0.62, 8, 0.42);
  }

  // tentacle: Fangarm des Verschlingers
  const tent = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const v = at(tent, 0, 0, 0, 0, 1, dim, OL);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = -1.55 + t * 2.7;
      const y = Math.max(0, t - 0.7) * 1.8;
      const s = 0.34 * (1.15 - 0.6 * t);
      const zz = Math.sin(i * 1.4) * 0.15;
      v.add(sph(s, 9, 6), i % 2 ? ROCK_L[dim] : ROCK[dim], tf(x, y + s, zz, 0, 0, 0, 1.25, 1, 1));
      v.add(sph(s * 0.36, 6, 4), GLOW[dim], tf(x, y + s, zz + s * 0.85), 1, 0, 0);
      if (i < n - 1) v.add(cone(0.1, 0.26, 4), D, tf(x, y + s * 2 + 0.06, zz, 0, Math.PI / 4, 0), 1, 0, 0);
    }
  }

  const lowV = [low0, low1, low2];
  const wallV = [wall0, wall1, wall2];
  return {
    low: lowV[0],
    wall: wallV[0],
    lowVariants: lowV,
    wallVariants: wallV,
    mover: mover.build(),
    riftFrame: rift.build(),
    ...buildExtras('nexus'), sweep: buildSweepArm(), beamLong: true, tentacle: tent.build(),
    claw: clawGeo(),
    meteor: meteorGeo(),
    moverRolls: true,
  };
}

/** Meteor: verkohlter Weltenbrocken mit glühenden Rissen, unten aufgeworfene Schollen. */
function meteorGeo(): THREE.BufferGeometry {
  const b = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, 0, 0, 0, 1, dim, 0.05);
    p.add(rockGeo(1.18), ROCK_L[dim], tf(0, 1.15, 0, 0.3, 0.5, 0.2, 0.92, 1, 0.8));
    p.add(rockGeo(0.62), ROCK[dim], tf(-0.55, 1.75, 0.1, 0.8, 0.2, 0));
    p.add(rockGeo(0.55), ROCK_D[dim], tf(0.6, 0.6, 0.35, 0.2, 0.9, 0));
    // Glutrisse in Gefahren-Rot
    for (const [x, y, a, l] of [[-0.1, 1.25, 0.5, 1.5], [0.25, 1.0, -0.7, 1.1], [-0.35, 0.75, 1.3, 0.8]] as const) p.add(box(0.15, l, 0.16), D, tf(x, y, 0.88, 0, 0, a), 1.3, 0, 0);
    p.add(gem(0.26), HOT[dim], tf(0.05, 1.2, 0.95), 1.4, 0, 0);
    for (const [x, z, s, t] of [[-0.85, 0.35, 0.9, 0.5], [0.85, 0.2, 0.8, -0.5], [0.1, 0.75, 0.55, 0], [-0.4, -0.5, 0.8, 0.3]] as const) p.add(cone(0.36, s, 4), D, tf(x, s * 0.4, z, 0, 0, t), 0.85, 0, 0.03);
  }
  return b.build();
}

/** Riesenkralle: drei Spitzen in Gefahren-Rot auf y = 0, darüber gepanzerte Glieder, die nach hinten in den Himmel steigen. */
function clawGeo(): THREE.BufferGeometry {
  const b = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(b, 0, 0, 0, 0, 1, dim, 0.045);
    // Hauptspitze und zwei Seitenkrallen füllen die Spur
    p.add(cone(0.42, 1.5, 6), D, tf(0, 0.75, 0.05, Math.PI, 0, 0), 0.95, 0, 0.03);
    for (const sx of [-1, 1]) {
      p.add(cone(0.3, 1.15, 5), D, tf(sx * 0.62, 0.58, 0.02, Math.PI, 0, -sx * 0.14), 0.95, 0, 0.03);
      p.add(cyl(0.42, 0.3, 1.2, 6), ROCK[dim], tf(sx * 0.62, 1.7, -0.05, 0, 0, sx * 0.24));
    }
    p.add(cyl(0.62, 0.42, 1.3, 7), ROCK_L[dim], tf(0, 2.05, 0));
    p.add(rockGeo(0.98), ROCK_D[dim], tf(0, 2.95, -0.1, 0.3, 0.4, 0, 1, 0.75, 0.9));
    p.add(gem(0.36), GLOW[dim], tf(0, 2.95, 0.72), 1.2, 0, 0);
    // Glieder: schmal nach hinten geneigt und kurz, damit der Endgegner dahinter sichtbar bleibt
    let y = 3.3;
    let z = -0.2;
    for (let i = 0; i < 2; i++) {
      const h = 1.7;
      const a = -0.2 - i * 0.16;
      const cy = y + (Math.cos(a) * h) / 2;
      const cz = z + (Math.sin(a) * h) / 2;
      p.add(cyl(0.34 - i * 0.14, 0.52 - i * 0.18, h, 6), i % 2 ? ROCK_L[dim] : ROCK[dim], tf(0, cy, cz, a, 0, 0));
      p.add(box(0.12, h * 0.8, 0.1), GLOW[dim], tf(0, cy, cz + 0.45 - i * 0.16, a, 0, 0), 1, 0, 0);
      for (const sx of [-1, 1]) p.add(cone(0.2, 0.8, 4), ROCK_D[dim], tf(sx * (0.62 - i * 0.2), cy + 0.2, cz, 0, 0, -sx * 0.9), 0, 0, 0);
      y += Math.cos(a) * h;
      z += Math.sin(a) * h;
    }
  }
  return b.build();
}

// ================= Waggons: gepanzerte Kristallbarke =================

export function buildNexusWagons(o: { height: number; carLength: number; rampLength: number }): WagonSkins {
  DETAIL = 1;
  const H = o.height;
  const L = o.carLength;
  const lime = PALETTE.boost;
  const car = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const p = at(car, 0, 0, 0, 0, 1, dim, OL);
    // Schwebt auf Lichtkufen
    for (const sx of [-0.6, 0.6]) p.add(box(0.3, 0.12, L - 0.8), GLOW[dim], tf(sx, 0.18, 0), 1, 0, 0);
    p.add(box(1.66, H - 0.5, L - 0.5), ROCK_D[dim], tf(0, 0.32 + (H - 0.5) / 2, 0));
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {
      const z = -L / 2 + 1.6 + i * ((L - 3.2) / 4);
      p.add(plate([[-1.0, 0.45], [-0.7, 1.75], [0.8, 1.75], [1.05, 0.45]], 0.1), i % 2 ? ROCK[dim] : ROCK_L[dim], tf(sx * 0.88, 0, z, 0, Math.PI / 2, 0), 0, 0, 0);
      p.add(gem(0.2), GLOW2[dim], tf(sx * 0.96, 1.1, z), 0.9, 0, 0);
    }
    p.add(box(1.92, 0.12, L - 0.4), ROCK_L[dim], tf(0, H - 0.06, 0));
    for (let i = 0; i < 7; i++) p.add(box(1.5, 0.02, 0.12), GLOW2[dim], tf(0, H + 0.005, -L / 2 + 1 + i * ((L - 2) / 6)), 0.5, 0, 0);
    for (const sx of [-0.92, 0.92]) p.add(box(0.06, 0.05, L - 0.5), GLOW[dim], tf(sx, H + 0.02, 0), 1, 0, 0);
    for (const sz of [-1, 1]) {
      p.add(box(1.6, 0.12, 0.06), D, tf(0, 0.6, sz * (L / 2 - 0.22)), 1, 0, 0);
      if (sz > 0) eyes(p, 1.25, L / 2 - 0.2, 1.3);
    }
  }
  const ramp = new SkinBuilder();
  const RL = o.rampLength;
  const slope = Math.atan2(H, RL);
  const len = Math.hypot(H, RL);
  for (const dim of [0, 1] as const) {
    ramp.add(wedgeGeo(1.8, H, RL), { color: ROCK[dim], dim, outline: OL });
    for (let i = 0; i < 6; i++) {
      const f = (i + 0.5) / 6;
      ramp.add(box(1.84, 0.05, 0.26), { color: i % 2 ? GLOW2[dim] : ROCK_L[dim], dim, glow: i % 2 ? 0.4 : 0 }, tf(0, H * (1 - f) + 0.01, -RL / 2 + f * RL, slope, 0, 0));
    }
  }
  for (const sx of [-0.92, 0.92]) ramp.add(box(0.09, 0.09, len), { color: lime, glow: 1, dim: 2 }, tf(sx, H / 2 + 0.015, 0, slope, 0, 0));
  for (const f of [0.2, 0.5, 0.8]) {
    const z = RL / 2 - f * RL;
    const y = H * f + 0.05;
    for (const sx of [-1, 1]) ramp.add(box(0.6, 0.06, 0.14), { color: lime, glow: 1, dim: 2 }, tf(sx * 0.25, y, z + 0.15, slope, sx * 0.6, 0));
  }
  return { car: car.build(), ramp: ramp.build() };
}

// ================= Horizont: ferne Trümmer und der Verschlinger =================

/** Größe des Endgegners (Auge auf y = 31 × BOSS, siehe `sun` in nexus.ts). */
const BOSS = 1.3;

/** Gebogenes Horn aus Gliedern, seitlich nach oben. */
function horn(p: P, sx: number, x: number, y: number, n: number, w: number, bow: number): void {
  let a = 1.15;
  let px = x;
  let py = y;
  for (let i = 0; i < n; i++) {
    const h = 6.2 - i * 0.35;
    const k = 1 - i / n;
    const nx = px + Math.sin(a) * h;
    const ny = py + Math.cos(a) * h;
    const m = tf((sx * (px + nx)) / 2, (py + ny) / 2, 0, 0, 0, -sx * a);
    if (i === n - 1) p.add(cone(w * k * 1.15, h * 1.3, 6), GLOW[p.dim], m, 0.8, 0, 0);
    else p.add(cyl(w * (k - 0.5 / n), w * k, h * 1.05, 7), i % 2 ? ROCK_L[p.dim] : ROCK[p.dim], m);
    px = nx;
    py = ny;
    a -= bow;
  }
}

export function buildNexusBackdrop(): THREE.BufferGeometry {
  DETAIL = 1;
  const b = new SkinBuilder();
  // Ferne Trümmer, damit auch in Kurven etwas am Horizont steht
  const far: [number, number, number][] = [[-128, 18, 15], [-98, 34, 9], [-76, 10, 12], [-58, 40, 6], [60, 38, 7], [80, 12, 13], [104, 30, 9], [132, 16, 15]];
  far.forEach(([x, y, s], i) => {
    for (const dim of [0, 1] as const) {
      const p = at(b, x, y, -6, i, 1, dim, 0, 7 + 1.2 / 16);
      p.add(cyl(s, s * 0.8, s * 0.35, 7), ROCK_L[dim], tf(0, 0, 0, 0, 0, 0, 1, 1, 0.5));
      p.add(cone(s * 0.85, s * 1.4, 6), ROCK[dim], tf(0, -s * 0.85, 0, Math.PI, 0, 0, 1, 1, 0.5));
      p.add(box(s * 0.5, s * (0.6 + (i % 3) * 0.4), s * 0.4), tone([0xff8a1e, 0x46d45e, 0xe8b040, 0xf03a3a, 0xffa050, 0xe0c48c][(i + dim * 3) % 6], dim), tf((i % 2 ? 1 : -1) * s * 0.25, s * 0.45, 0, 0, 0, 0.1));
      p.add(shard(s * 0.12, s), GLOW[dim], tf(s * 0.3, -s * 0.6, s * 0.4, 0, 0, 0.3), 1);
    }
  });

  return b.build();
}

/** Höhe des Auges über dem Fuß des Endgegners (m). */
export const BOSS_EYE_Y = 31 * BOSS;
/** Länge eines Armglieds, wie es gebaut ist (m); im Spiel wird es auf den Abstand der Gelenke gestreckt. */
export const BOSS_BONE = 44;

/** Der Endgegner in beweglichen Teilen: Maskenhälften, Auge, Strahlenkränze, Armglieder (entlang +z), Hand und Finger. */
export interface BossParts {
  crown: THREE.BufferGeometry;
  /** [links, rechts], Ursprung am Fuß in der Mitte. */
  mask: [THREE.BufferGeometry, THREE.BufferGeometry];
  /** Panzerplatten, die beim Phasenwechsel abspringen: je Stufe [links, rechts]. */
  armor: [THREE.BufferGeometry, THREE.BufferGeometry][];
  /** Glühende Wunden unter den Platten, je Stufe. */
  scars: THREE.BufferGeometry[];
  /** Auge und Schlund, Ursprung in der Augenmitte. */
  core: THREE.BufferGeometry;
  upper: THREE.BufferGeometry;
  fore: THREE.BufferGeometry;
  /** Handteller: Ursprung am Handgelenk, Finger zeigen nach +z. */
  palm: THREE.BufferGeometry;
  /** Vier Finger, Ursprung an den Knöcheln – krümmen sich um x. */
  fingers: THREE.BufferGeometry;
}

export function buildBossParts(): BossParts {
  DETAIL = 1;
  const EY = 31;
  const part = (fn: (p: P, dim: 0 | 1) => void, scale = 1, outline = 0, y = 0): THREE.BufferGeometry => {
    const b = new SkinBuilder();
    for (const dim of [0, 1] as const) fn(new P(b, tf(0, y, 0, 0, 0, 0, scale, scale, scale), dim, outline), dim);
    return b.build();
  };
  const face = (dim: 0 | 1): number => (dim ? 0x4a2c28 : 0x4a3aa4);
  const faceD = (dim: 0 | 1): number => (dim ? 0x2a1614 : 0x2a2070);

  const crown = part((p, dim) => {
    // Strahlenkränze hinter dem Kopf: ticken gegenläufig im Beat
    p.add(crownGeo(24, 24, 1.9, (i) => (i % 3 ? 5 : 11)), GLOW2[dim], tf(0, 0, -7), 0.55, 2);
    p.add(crownGeo(19, 18, 2.2, (i) => (i % 2 ? 4 : 7)), ROCK_L[dim], tf(0, 0, -6), 0, -2);
    p.add(ring(23.4, 0.7, 4, 48), GLOW[dim], tf(0, 0, -6.5), 1);
    p.add(ring(18.4, 0.5, 4, 40), HOT[dim], tf(0, 0, -5.5), 0.9);
  }, BOSS);

  const maskHalf = (sx: 1 | -1): THREE.BufferGeometry =>
    part((p, dim) => {
      const side = (pts: [number, number][]): [number, number][] => (sx > 0 ? pts : mirror(pts));
      const g = dim ? 1.5 : 0.6;
      p.add(plate(side([[g, 17.5], [6, 13.5], [11.5, 16], [16.5, 25], [17.5, 36], [12.5, 45], [6.5, 42.5], [g, 49.5]]), 3), face(dim), tf(0, 0, 0));
      // Brauenplatte (böser Blick), Wange, zwei Nebenaugen
      p.add(plate(side([[1.4, 36], [16.5, 43.5], [18.5, 38.5], [6.5, 34.5]]), 2.4), ROCK_L[dim], tf(0, 0, 2.4));
      p.add(plate(side([[7.5, 26], [15.5, 30.5], [14.5, 21], [9, 17]]), 1.6), faceD(dim), tf(0, 0, 2.2));
      for (const [x, y, s] of [[11.4, 25.2, 1], [13, 21.2, 0.7]] as const) p.add(plate([[-2.4, -0.5], [0, 0.3], [2.6, 1.7], [1.2, -0.7]].map(([a, c]): [number, number] => [a * sx * s, c * s]), 0.6), D, tf(sx * x, y, 3.4), 1.6);
      // Zähne oben fest, Kiefer schnappt im Beat
      for (let i = 0; i < 3; i++) p.add(cone(0.95, i === 2 ? 5.4 : 3.6, 4), HOT[dim], tf(sx * (1.24 + i * 2.48), 14.6 - (i === 2 ? 0.8 : 0), 1.4, Math.PI, 0, 0), 0.25);
      const jaw = 8 + 3.6 / 16;
      p.add(plate(side([[0, 0.4], [5, 2.2], [9.6, 8.6], [12, 15], [8.6, 13], [6, 6.6], [0, 4.6]]), 3.4), face(dim), tf(0, 2, 1.2), 0, jaw);
      for (let i = 0; i < 2; i++) p.add(cone(0.85, 3.2, 4), HOT[dim], tf(sx * (1.5 + i * 2.4), 8.4 + i * 0.7, 2.6), 0.25, jaw);
      // Horn, in B gewaltiger und gespalten
      horn(p, sx, 13, 41, dim ? 6 : 5, 3.4, dim ? 0.26 : 0.34);
      if (dim) horn(p, sx, 15, 33, 4, 2.2, 0.1);
      for (let i = 0; i < 3; i++) p.add(shard(1.1, 9 - i * 2), i % 2 ? GLOW2[dim] : ROCK_L[dim], tf(sx * (0.9 + i * 2.7), 49 - i * 2, 0.5, 0, 0, sx * i * -0.14), i % 2 ? 0.6 : 0);
      // Glutadern
      for (const [x0, y0, x1, y1] of [[2.4, 47, 9, 39.5], [9, 39.5, 15.4, 35], [16.4, 27, 11, 19], [11, 19, 7, 15.4]]) {
        const l = Math.hypot(x1 - x0, y1 - y0);
        p.add(box(0.5, l, 0.3), GLOW[dim], tf((sx * (x0 + x1)) / 2, (y0 + y1) / 2, 1.7, 0, 0, Math.atan2(y1 - y0, sx * (x1 - x0)) - Math.PI / 2), 1);
      }
    }, BOSS);

  // Stufe 0: Stirnpanzer, Stufe 1: Wangen und Kiefer – hell wie Knochen, damit man sieht, was fehlt
  const bonec = [0xb9aef0, 0xd8a878] as const;
  const boned = [0x7d70c8, 0x9a6844] as const;
  const armorHalf = (stage: number, sx: 1 | -1): THREE.BufferGeometry =>
    part((p, dim) => {
      const side = (pts: [number, number][]): [number, number][] => (sx > 0 ? pts : mirror(pts));
      if (stage === 0) {
        p.add(plate(side([[0.3, 52], [5.6, 45], [12.6, 48.5], [20.5, 41.5], [17.5, 37.5], [6.8, 36.6], [0.3, 40.5]]), 2.6), bonec[dim], tf(0, 0, 4.6));
        p.add(plate(side([[0.3, 58], [2.6, 50], [0.3, 43]]), 3.6), boned[dim], tf(0, 0, 5.4));
        for (const [x, y, l, a] of [[8, 42.4, 7, -1.2], [14.5, 43, 5, -0.9]] as const) p.add(box(0.55, l, 0.4), GLOW[dim], tf(sx * x, y, 6.1, 0, 0, sx * a), 1);
      } else {
        p.add(plate(side([[8.4, 31], [17.6, 34], [18.4, 24], [13.4, 13.5], [8, 15.6], [9.6, 23]]), 2.4), bonec[dim], tf(0, 0, 4.4));
        p.add(plate(side([[3.4, 1.4], [8.6, 5.6], [13.6, 15.4], [9.8, 14.4], [6.4, 8]]), 2.2), boned[dim], tf(0, 2, 4.2), 0, 8 + 3.6 / 16);
        for (let i = 0; i < 3; i++) p.add(cone(0.9, 3.4, 4), boned[dim], tf(sx * (17.6 - i * 0.6), 31 - i * 4.4, 4.6, 0, 0, -sx * 1.3));
        p.add(box(0.55, 9, 0.4), GLOW[dim], tf(sx * 13.8, 24, 5.8, 0, 0, sx * 0.3), 1);
      }
    }, BOSS);
  const scar = (stage: number): THREE.BufferGeometry =>
    part((p) => {
      const paths: [number, number][][] = stage === 0
        ? [[[1, 48], [4, 44], [3, 40], [8, 41], [12, 45]], [[8, 41], [11, 38], [16, 41]]]
        : [[[9, 30], [12, 27], [10, 23], [14, 20], [12, 15]], [[12, 27], [16, 29]], [[4, 9], [8, 10], [10, 14]]];
      for (const sx of [-1, 1]) for (const path of paths) for (let i = 1; i < path.length; i++) {
        const [x0, y0] = path[i - 1];
        const [x1, y1] = path[i];
        const l = Math.hypot(x1 - x0, y1 - y0) + 0.5;
        p.add(box(0.95, l, 0.6), i % 2 ? D : 0xff7a2a, tf((sx * (x0 + x1)) / 2, (y0 + y1) / 2, 4, 0, 0, Math.atan2(y1 - y0, sx * (x1 - x0)) - Math.PI / 2), 1.7);
      }
    }, BOSS);

  const core = part((p, dim) => {
    // Glut hinter der Maske, Schlund über dem Ende der Straße
    p.add(plate([[-12, 14], [-15, 30], [-9, 46], [9, 46], [15, 30], [12, 14]], 2), HOT[dim], tf(0, 0, -2.5), 0.9);
    p.add(plate([[-8, 16], [8, 16], [6.5, 1], [-6.5, 1]], 0.6), GLOW2[dim], tf(0, 0, -0.6), 1);
    p.add(plate([[-4.8, 13.5], [4.8, 13.5], [3.6, 2], [-3.6, 2]], 0.4), HOT[dim], tf(0, 0, -0.1), 1.4);
    // Zyklopenauge: pulsiert im Beat
    p.add(cyl(8.2, 8.2, 1, 24), faceD(dim), tf(0, EY, 1.6, Math.PI / 2, 0, 0));
    p.add(ring(7.8, 0.9, 5, 28), ROCK_L[dim], tf(0, EY, 2.4));
    p.add(cyl(6.6, 6.6, 0.5, 26), GLOW2[dim], tf(0, EY, 2.4, Math.PI / 2, 0, 0), 1, 9.08);
    p.add(crownGeo(2.6, 18, 0.7, (i) => (i % 2 ? 2.4 : 3.6), 0.2), GLOW[dim], tf(0, EY, 2.9), 1.3, 9.12);
    p.add(cyl(3.4, 3.4, 0.4, 20), HOT[dim], tf(0, EY, 3, Math.PI / 2, 0, 0), 1.7, 9.2);
    p.add(shard(1.15, 9.6).scale(1, 1, 0.3), 0x06010c, tf(0, EY, 3.5), 0, 9.1);
  }, BOSS, 0, -EY * BOSS);

  // Armglied: gepanzerte Segmente, dazwischen glüht es; Dornen außen (−x ist Richtung Straße)
  const bone = (r0: number, r1: number, joint: number): THREE.BufferGeometry =>
    part((p, dim) => {
      const n = 4;
      const l = BOSS_BONE / n;
      p.add(cyl(r1 * 0.62, r0 * 0.62, BOSS_BONE, 7).rotateX(Math.PI / 2), GLOW[dim], tf(0, 0, BOSS_BONE / 2), 0.9, 0, 0);
      p.add(sph(joint, 10, 7), ROCK_D[dim], tf(0, 0, 0));
      for (let i = 0; i < n; i++) {
        const a = r0 + ((r1 - r0) * i) / n;
        const c = r0 + ((r1 - r0) * (i + 1)) / n;
        p.add(cyl(c * 0.92, a * 1.08, l * 0.84, 8).rotateX(Math.PI / 2), i % 2 ? ROCK[dim] : ROCK_L[dim], tf(0, 0, (i + 0.5) * l));
        p.add(cone(a * 0.42, a * 1.7, 5), i % 2 ? ROCK_L[dim] : ROCK_D[dim], tf(0, a * 1.35, (i + 0.5) * l, -0.5, 0, 0));
        p.add(box(a * 0.3, a * 0.3, l * 0.5), GLOW[dim], tf(-a * 0.95, 0, (i + 0.5) * l), 1, 0, 0);
      }
    }, 1, 0.35);

  const palm = part((p, dim) => {
    p.add(sph(5.6, 10, 7), ROCK_D[dim], tf(0, 0, 0));
    p.add(ring(5.4, 0.9, 5, 16), GLOW[dim], tf(0, 0, 2.6), 1, 0, 0);
    p.add(rockGeo(8), ROCK_L[dim], tf(0, 0, 8, 0.3, 0.5, 0, 1.05, 0.62, 0.95));
    p.add(plate([[-6.5, -5], [6.5, -5], [7.5, 5], [-7.5, 5]], 2.4), ROCK[dim], tf(0, 3.4, 9, Math.PI / 2, 0, 0));
    // Auge im Handrücken
    p.add(cyl(2.7, 3, 1, 12), D, tf(0, 5.0, 9), 1);
    p.add(shard(0.8, 4.4).rotateX(Math.PI / 2), 0x10040c, tf(0, 5.5, 9, 0, 0, 0, 1, 0.5, 1), 0, 0, 0);
    // Daumen
    p.add(cyl(1.5, 2, 7, 6).rotateX(Math.PI / 2), ROCK[dim], tf(-7.6, -1.4, 10.5, 0.2, -0.75, 0));
    p.add(cone(1.6, 6.5, 6).rotateX(Math.PI / 2), D, tf(-11.4, -2.8, 15, 0.35, -0.5, 0), 0.9);
  }, 1, 0.3);

  const fingers = part((p, dim) => {
    for (let f = 0; f < 4; f++) {
      const x = -6 + f * 4;
      const k = f === 0 || f === 3 ? 0.85 : 1;
      const fan = (x / 6) * 0.26;
      p.add(sph(2.1 * k, 8, 6), ROCK_D[dim], tf(x, 0, 0));
      p.add(cyl(1.5 * k, 1.85 * k, 8.5 * k, 6).rotateX(Math.PI / 2), ROCK_L[dim], tf(x + Math.sin(fan) * 4.4, 0.6, 4.4 * k, -0.12, fan, 0));
      p.add(sph(1.7 * k, 7, 5), ROCK_D[dim], tf(x + Math.sin(fan) * 9, 1.0, 8.9 * k));
      p.add(cyl(1.15 * k, 1.5 * k, 6 * k, 6).rotateX(Math.PI / 2), ROCK[dim], tf(x + Math.sin(fan) * 11.6, -0.6, 11.6 * k, 0.5, fan, 0));
      p.add(cone(1.5 * k, 8.5 * k, 6).rotateX(Math.PI / 2), D, tf(x + Math.sin(fan) * 15, -4.4 * k, 16.4 * k, 0.75, fan, 0), 0.95);
    }
  }, 1, 0.3);

  const armor = [0, 1].map((s): [THREE.BufferGeometry, THREE.BufferGeometry] => [armorHalf(s, -1), armorHalf(s, 1)]);
  return { crown, armor, scars: [scar(0), scar(1)], mask: [maskHalf(-1), maskHalf(1)], core, upper: bone(6.2, 4.8, 8), fore: bone(4.8, 3.9, 6), palm, fingers };
}
