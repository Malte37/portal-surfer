// Takt-Tore: ein offener Bogen am Anfang jedes Abschnitts, in jeder Welt anders gebaut (harmlos, man fährt hindurch).
// Beide Dimensionen stecken in einer Geometrie, wie bei allen Comic-Skins.
import * as THREE from 'three';
import { SkinBuilder, tf, type SkinDim } from '../../render/skin';

/** Halbe Breite (Mitte der Beine) und Scheitelhöhe: neben der Fahrbahn und über jedem Sprung. */
const HALF = 5.0;
const TOP = 7.8;
const SEGS = 18;

type Curve = 'round' | 'gothic' | 'flat' | 'horns';
type Put = (geo: THREE.BufferGeometry, color: number, m: THREE.Matrix4, glow?: number, outline?: number) => void;

interface GateSpec {
  curve: Curve;
  /** Zwei Farben im Wechsel, Dicke (m), runde Stangen statt Blöcke. */
  colors: readonly number[];
  size: number;
  tube?: boolean;
  /** Neon: leuchtende Kontur statt dunkler. */
  neon?: number;
  /** Lämpchen an der Innenseite. */
  bulbs: number;
  key(put: Put): void;
  foot(put: Put, side: -1 | 1): void;
}

function point(curve: Curve, t: number, out: THREE.Vector2): THREE.Vector2 {
  if (curve === 'flat') {
    // hoch – rüber – runter, gleichmäßig nach Weglänge
    const total = TOP * 2 + HALF * 2;
    const d = t * total;
    if (d < TOP) return out.set(-HALF, d);
    if (d < TOP + HALF * 2) return out.set(-HALF + d - TOP, TOP);
    return out.set(HALF, total - d);
  }
  if (curve === 'horns') {
    // Zwei Rippen, die sich oben fast berühren und nach innen spitz zulaufen
    const s = t < 0.5 ? -1 : 1;
    const k = t < 0.5 ? t * 2 : (1 - t) * 2;
    return out.set(s * (HALF + Math.sin(k * Math.PI) * 0.7 - k * k * k * 4.3), Math.sin(k * 1.75) * TOP * 1.02);
  }
  const a = Math.PI * t;
  const x = -Math.cos(a) * HALF;
  if (curve === 'gothic') return out.set(x, TOP * 1.12 * Math.pow(1 - Math.pow(Math.abs(x) / HALF, 1.9), 0.62));
  return out.set(x, TOP * Math.pow(Math.max(0, Math.sin(a)), 0.55));
}

function addDim(b: SkinBuilder, dim: SkinDim, s: GateSpec): void {
  const put: Put = (geo, color, m, glow = 0, outline = 0.05) => void b.add(geo, { color, glow, dim, outline: glow > 0.5 ? 0 : outline }, m);
  const p = new THREE.Vector2();
  const q = new THREE.Vector2();
  for (let i = 0; i < SEGS; i++) {
    if (s.curve === 'horns' && (i === SEGS / 2 - 1 || i === SEGS / 2)) continue;
    point(s.curve, i / SEGS, p);
    point(s.curve, (i + 1) / SEGS, q);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    const mid = tf((p.x + q.x) / 2, (p.y + q.y) / 2, 0, 0, 0, Math.atan2(dy, dx) - Math.PI / 2);
    const half = Math.abs((i + 0.5) / SEGS - 0.5) * 2;
    const w = s.size * (s.curve === 'horns' ? 0.35 + 0.75 * half : 1);
    const geo = s.tube ? new THREE.CylinderGeometry(w / 2, w / 2, len * 1.04, 8) : new THREE.BoxGeometry(w, len * (s.curve === 'horns' ? 1.1 : 0.96), w * 1.15);
    b.add(geo, { color: s.colors[i % s.colors.length], dim, outline: 0.05, outlineColor: s.neon, outlineGlow: s.neon === undefined ? 0 : 0.9 }, mid);
    // Lämpchen innen, jedes zweite Stück
    if (i % 2 === 1 && p.y > 0.8) {
      const nx = -((p.x + q.x) / 2);
      const ny = 3 - (p.y + q.y) / 2;
      const nl = Math.hypot(nx, ny);
      put(new THREE.OctahedronGeometry(0.13), s.bulbs, tf((p.x + q.x) / 2 + (nx / nl) * w * 0.62, (p.y + q.y) / 2 + (ny / nl) * w * 0.62, 0.25), 1);
    }
  }
  s.key(put);
  for (const side of [-1, 1] as const) s.foot(put, side);
}

const box = (x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(x, y, z);
const ball = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 10, 7);
const gem = (r: number, h: number): THREE.BufferGeometry => new THREE.OctahedronGeometry(1).scale(r, h / 2, r);
const cone = (r: number, h: number, n = 6): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, n);
const disc = (r: number, d: number, n = 16): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2);

/** Sockel: Block unter jedem Bein. */
const plinth = (c: number, w = 1.1, h = 0.7) => (put: Put, s: number): void => put(box(w, h, w), c, tf(s * HALF, h / 2, 0));

const SPECS: Record<string, readonly [GateSpec, GateSpec]> = {
  pumpkin: [
    {
      curve: 'gothic', colors: [0x35204e, 0x452a63], size: 0.5, bulbs: 0xffa030,
      key: (put) => {
        // Kürbislaterne am Haken
        put(ball(0.75), 0xff7a10, tf(0, 6.5, 0, 0, 0, 0, 1.1, 0.9, 1));
        put(box(0.12, 0.8, 0.12), 0x2f6a24, tf(0, 7.4, 0));
        for (const x of [-0.3, 0.3]) put(cone(0.17, 0.28, 3), 0xffe25a, tf(x, 6.65, 0.72), 1);
        put(box(0.62, 0.13, 0.1), 0xffe25a, tf(0, 6.25, 0.72), 1);
      },
      foot: (put, s) => {
        plinth(0x241538)(put, s);
        put(ball(0.45), 0xff7a10, tf(s * 5.0, 0.98, 0.75, 0, 0, 0, 1.1, 0.85, 1));
      },
    },
    {
      curve: 'round', colors: [0xff4a78, 0xffffff], size: 0.55, tube: true, bulbs: 0x8ff6ff,
      key: (put) => {
        // Riesen-Lolli
        put(disc(0.95, 0.3), 0xff5fa8, tf(0, 7.9, 0));
        put(disc(0.62, 0.36), 0xffffff, tf(0, 7.9, 0));
        put(disc(0.32, 0.42), 0xff5fa8, tf(0, 7.9, 0));
      },
      foot: (put, s) => {
        put(ball(0.7), s < 0 ? 0x7be0a0 : 0xffc84a, tf(s * HALF, 0.3, 0, 0, 0, 0, 1, 0.9, 1));
        put(ball(0.4), 0x9a7bff, tf(s * 5.7, 0.2, 0.5));
      },
    },
  ],
  pixel: [
    {
      curve: 'flat', colors: [0x7f93b8, 0x65789c], size: 0.8, bulbs: 0xffe25a,
      key: (put) => {
        put(box(HALF * 2 + 1, 0.35, 1.1), 0x4fc052, tf(0, 8.35, 0));
        // Münzblock
        put(box(1, 1, 1), 0xffc21a, tf(0, 6.8, 0));
        put(box(0.28, 0.62, 1.1), 0xfff2a0, tf(0, 6.8, 0), 0.9);
      },
      foot: (put, s) => {
        plinth(0x8a5a34, 1.3, 0.8)(put, s);
        put(box(1.3, 0.25, 1.3), 0x4fc052, tf(s * HALF, 0.92, 0));
      },
    },
    {
      curve: 'flat', colors: [0x12061f], size: 0.7, neon: 0x28f0ff, bulbs: 0xff3ae0,
      key: (put) => {
        put(box(2.2, 0.5, 0.5), 0xff3ae0, tf(0, 6.95, 0.2), 0.9);
        put(box(1.2, 0.3, 0.5), 0x28f0ff, tf(0.4, 6.45, 0.2), 0.9);
      },
      foot: (put, s) => put(box(1.1, 0.4, 1.1), 0xff3ae0, tf(s * HALF, 0.2, 0), 0.7),
    },
  ],
  clockwork: [
    {
      curve: 'round', colors: [0xb98236, 0x8a5a22], size: 0.55, bulbs: 0xffd070,
      key: (put) => {
        // Uhr mit Zahnkranz
        put(disc(1.05, 0.3), 0xc8923e, tf(0, 7.7, 0));
        for (let i = 0; i < 10; i++) put(box(0.3, 0.34, 0.28), 0xc8923e, tf(Math.cos(i * 0.628) * 1.15, 7.7 + Math.sin(i * 0.628) * 1.15, 0, 0, 0, i * 0.628), 0, 0.04);
        put(disc(0.78, 0.36), 0xf2d9a0, tf(0, 7.7, 0), 0.12);
        put(box(0.1, 0.62, 0.42), 0x2a1a10, tf(0, 7.95, 0), 0, 0);
        put(box(0.45, 0.1, 0.42), 0x2a1a10, tf(0.18, 7.7, 0), 0, 0);
      },
      foot: (put, s) => {
        plinth(0x5a3a1c, 1.2, 0.8)(put, s);
        put(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 10), 0xd8a24a, tf(s * HALF, 1.0, 0));
      },
    },
    {
      curve: 'round', colors: [0x8a4a26, 0x6e3a20, 0x4a6a30], size: 0.58, bulbs: 0x9fff6a,
      key: (put) => {
        put(disc(1.0, 0.3), 0x7a4224, tf(0, 7.6, 0, 0, 0, 0.3));
        for (let i = 0; i < 9; i++) if (i % 4) put(box(0.3, 0.34, 0.28), 0x7a4224, tf(Math.cos(i * 0.698) * 1.1, 7.6 + Math.sin(i * 0.698) * 1.1, 0, 0, 0, i * 0.698), 0, 0.04);
        for (const x of [-1.6, 0.2, 1.4]) put(cone(0.16, 1.3 + Math.abs(x) * 0.3, 5), 0x5c9a3a, tf(x, 6.7, 0.2, Math.PI));
      },
      foot: (put, s) => {
        plinth(0x4a3020, 1.2, 0.7)(put, s);
        put(ball(0.5), 0x4f8a34, tf(s * 5.1, 0.75, 0.3, 0, 0, 0, 1.2, 0.6, 1));
      },
    },
  ],
  toy: [
    {
      curve: 'flat', colors: [0xe83a34, 0xffc51f, 0x2f8af0, 0x3cc25a], size: 0.95, bulbs: 0xffffff,
      key: (put) => {
        // Ringpyramide obendrauf
        for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(0.75 - i * 0.14, 0.22, 6, 14).rotateX(Math.PI / 2), [0xe83a34, 0xffc51f, 0x3cc25a, 0x2f8af0][i], tf(0, 8.5 + i * 0.38, 0), 0, 0.04);
        put(ball(0.3), 0xff6ac0, tf(0, 10.1, 0));
      },
      foot: (put, s) => {
        put(box(1.4, 1.2, 1.4), s < 0 ? 0x2f8af0 : 0xe83a34, tf(s * HALF, 0.6, 0));
        put(disc(0.36, 0.1), 0xffffff, tf(s * HALF, 0.62, 0.72));
      },
    },
    {
      curve: 'flat', colors: [0x3a2260, 0x2a1848], size: 0.9, bulbs: 0x7dff4a,
      key: (put) => {
        // Etwas schaut von oben herunter
        put(ball(1.0), 0x24123e, tf(0, 8.3, 0, 0, 0, 0, 1.5, 0.8, 1));
        for (const x of [-0.5, 0.5]) put(ball(0.27), 0x9dff5a, tf(x, 8.35, 0.85), 1);
        for (const x of [-0.6, -0.2, 0.2, 0.6]) put(cone(0.13, 0.36, 4), 0xf4ffe0, tf(x, 7.6, 0.6, Math.PI));
      },
      foot: (put, s) => {
        plinth(0x1c1034, 1.3, 0.9)(put, s);
        put(ball(0.4), 0x66e03a, tf(s * 5.1, 0.95, 0.2, 0, 0, 0, 1.4, 0.45, 1.4), 0.35);
      },
    },
  ],
  desert: [
    {
      curve: 'round', colors: [0xd8944a, 0xba7433], size: 0.8, bulbs: 0xffe08a,
      key: (put) => {
        put(disc(0.85, 0.4), 0xffc040, tf(0, 7.9, 0.2), 0.75);
        for (let i = 0; i < 8; i++) put(cone(0.2, 0.55, 4), 0xff8a3a, tf(Math.cos(i * 0.785) * 1.2, 7.9 + Math.sin(i * 0.785) * 1.2, 0.2, 0, 0, i * 0.785 - Math.PI / 2), 0.3, 0.03);
      },
      foot: (put, s) => {
        plinth(0x9a5a26, 1.4, 0.9)(put, s);
        put(cone(1.3, 0.8, 8), 0xe8b060, tf(s * 5.8, 0.3, 0.3));
      },
    },
    {
      curve: 'round', colors: [0xff7a8a, 0xe85a80], size: 0.55, tube: true, bulbs: 0x9ffff0,
      key: (put) => {
        // Muschel mit Perle
        for (let i = -2; i <= 2; i++) put(cone(0.34, 1.4, 5), i % 2 ? 0xffd0b8 : 0xffa890, tf(i * 0.42, 8.1 - Math.abs(i) * 0.12, 0, 0, 0, Math.PI - i * 0.35), 0, 0.04);
        put(ball(0.32), 0xf4ffff, tf(0, 7.45, 0.35), 0.8);
      },
      foot: (put, s) => {
        for (const [x, h, a] of [[0, 1.8, 0.1], [0.5, 1.3, 0.5], [-0.5, 1.1, -0.4]] as const) put(cone(0.28, h, 5), 0xff8aa0, tf(s * 5.1 + x, h / 2, 0.4, 0, 0, -a));
        put(ball(0.3), 0x5fe8d8, tf(s * 5.8, 0.3, 0.7), 0.4);
      },
    },
  ],
  jungle: [
    {
      curve: 'round', colors: [0x7a8a68, 0x647454], size: 0.85, bulbs: 0xffe27a,
      key: (put) => {
        // Steinmaske mit Ranken
        put(box(1.9, 1.7, 0.7), 0x8a9a74, tf(0, 7.7, 0.1));
        for (const x of [-0.45, 0.45]) put(box(0.4, 0.26, 0.2), 0x7dff9a, tf(x, 7.9, 0.5), 0.9);
        put(box(1.1, 0.24, 0.2), 0x2a3420, tf(0, 7.25, 0.42), 0, 0);
        for (const [x, l] of [[-2.6, 1.6], [-1.5, 1.0], [1.6, 1.3], [2.7, 1.8]] as const) put(cone(0.2, l, 5), 0x3f9a34, tf(x, 6.9 - l * 0.3, 0.3, Math.PI));
      },
      foot: (put, s) => {
        plinth(0x566448, 1.3, 0.8)(put, s);
        for (let i = 0; i < 4; i++) put(cone(0.24, 1.6, 4), i % 2 ? 0x57b83e : 0x3f9a34, tf(s * 5.2, 0.9, 0.5, 0.5, i * 1.57, 0.55), 0, 0.03);
      },
    },
    {
      curve: 'round', colors: [0xe8b030, 0xb01c2c], size: 0.75, bulbs: 0xfff0a0,
      key: (put) => {
        put(gem(0.8, 1.9), 0xff3a5a, tf(0, 7.8, 0.2), 0.6);
        for (const s of [-1, 1]) {
          put(gem(0.4, 1.0), 0x4affb0, tf(s * 1.4, 7.6, 0.3), 0.6);
          put(cone(0.4, 1.2, 4), 0xffd050, tf(s * 0.8, 8.8, 0));
        }
      },
      foot: (put, s) => {
        plinth(0xffc63a, 1.4, 0.8)(put, s);
        put(ball(0.55), 0xffd050, tf(s * 5.6, 0.3, 0.6, 0, 0, 0, 1.3, 0.6, 1));
      },
    },
  ],
  nexus: [
    {
      curve: 'horns', colors: [0x3a2c86, 0x2c2068], size: 0.95, bulbs: 0x7ff0ff,
      key: (put) => {
        put(gem(0.42, 1.8), 0x8ff4ff, tf(0, 7.9, 0), 1);
        put(gem(0.2, 0.9), 0xb48cff, tf(0.8, 8.7, 0, 0, 0, 0.5), 0.9);
        put(gem(0.2, 0.9), 0xb48cff, tf(-0.8, 8.7, 0, 0, 0, -0.5), 0.9);
      },
      foot: (put, s) => {
        put(gem(0.7, 2.6), 0x2c2068, tf(s * 5.4, 0.7, 0.2, 0, 0, -s * 0.4));
        put(gem(0.3, 1.8), 0x5fe0ff, tf(s * 6.0, 0.8, 0.5, 0, 0, -s * 0.7), 0.8);
      },
    },
    {
      curve: 'horns', colors: [0x3a201c, 0x281414], size: 0.95, bulbs: 0xffc050,
      key: (put) => {
        put(gem(0.42, 1.8), 0xffe08a, tf(0, 7.9, 0), 1);
        put(gem(0.2, 0.9), 0xff6a2a, tf(0.8, 8.7, 0, 0, 0, 0.5), 0.9);
        put(gem(0.2, 0.9), 0xff6a2a, tf(-0.8, 8.7, 0, 0, 0, -0.5), 0.9);
      },
      foot: (put, s) => {
        put(gem(0.7, 2.6), 0x2a1412, tf(s * 5.4, 0.7, 0.2, 0, 0, -s * 0.4));
        put(gem(0.3, 1.8), 0xff8a30, tf(s * 6.0, 0.8, 0.5, 0, 0, -s * 0.7), 0.8);
      },
    },
  ],
};

/** Tor einer Welt bauen. */
export function buildGate(world: string): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const spec = SPECS[world] ?? SPECS.pumpkin;
  addDim(b, 0, spec[0]);
  addDim(b, 1, spec[1]);
  return b.build();
}
