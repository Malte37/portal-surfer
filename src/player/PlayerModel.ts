// Spielfigur „Split“: ein Wesen aus zwei Dimensionen. Linke und rechte Körperhälfte haben Gegenfarben und
// tauschen bei jedem Dimensionssprung (die Welle läuft sichtbar über die Figur). Dunkles Maskengesicht mit einem
// orangen und einem türkisen Auge, zwei lange flatternde Kapuzenzipfel, auf dem Rücken dreht sich der Riss-Kern:
// er leuchtet in der Farbe der Dimension, in die man springen kann.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { SkinBuilder, skinMaterial, tf } from '../render/skin';

const PIVOT = 0.7;
const OL = 0.024;
/** Hüfte und Nacken (Drehpunkte, Höhe über dem Brett). */
const HIP = 0.84;
const NECK = 1.34;
/** Surf-Haltung: Hüfte und Füße stehen schräg auf dem Brett, Kopf und Brust drehen sich nach vorn (rad). */
const STANCE = -0.62;

const C = {
  /** Helle und dunkle Hälfte, je mit Schattenton. */
  light: 0xfff2df,
  lightDark: 0xe2c9b4,
  dark: 0x4a35b4,
  darkDark: 0x2f2184,
  orange: 0xff8a1e,
  cyan: 0x32d8ff,
  void: 0x0c0620,
  metal: 0x4a4468,
};

const cap = (r: number, l: number): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, l, 3, 8);
const sph = (r: number, w = 10, h = 8): THREE.BufferGeometry => new THREE.SphereGeometry(r, w, h);
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
const cyl = (a: number, b: number, h: number, s = 12): THREE.BufferGeometry => new THREE.CylinderGeometry(a, b, h, s);

/** Halber Drehkörper (Profil [Radius, Höhe] von unten nach oben): sx −1 = linke, 1 = rechte Hälfte. */
function half(profile: [number, number][], sx: number, seg = 8): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg, sx > 0 ? 0 : Math.PI, Math.PI);
}

/** Spitz zulaufender, gebogener Schlauch entlang +z (Kapuzenzipfel). Punkte: [x, y, z, Radius]. */
function taper(pts: [number, number, number, number][], seg = 7): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [x, y, z, r] of pts) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pos.push(x + Math.cos(a) * r, y + Math.sin(a) * r, z);
  }
  for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i;
    const b = j * seg + ((i + 1) % seg);
    idx.push(a, b, a + seg, b, b + seg, a + seg);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Brett von oben: spitze Nase, Schwalbenschwanz. k = Vergrößerung, sx = nur eine Hälfte (0 = ganz). */
function boardGeo(k: number, h: number, sx: number): THREE.BufferGeometry {
  const right: [number, number][] = [[0, -1.12], [0.2, -0.86], [0.33, -0.45], [0.36, 0.1], [0.4, 0.62], [0.34, 0.98], [0.16, 0.8], [0, 0.7]];
  const s = new THREE.Shape();
  const pts = sx === 0 ? [...right, ...right.slice(1, -1).reverse().map(([x, z]): [number, number] => [-x, z])] : right.map(([x, z]): [number, number] => [x * sx, z]);
  pts.forEach(([x, z], i) => (i ? s.lineTo(x * k, z * k) : s.moveTo(x * k, z * k)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  // Form liegt in x/y → auf die Seite legen (y → z), Nase leicht hoch
  g.rotateX(Math.PI / 2).translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.max(0, -p.getZ(i) - 0.5) ** 2 * 0.42);
  g.computeVertexNormals();
  return g;
}

export class PlayerModel {
  readonly root = new THREE.Group();
  /** Drehpunkt auf Hüfthöhe – Salto, Drehung, Neigung, Tumble. */
  readonly body = new THREE.Group();
  /** Board mit Fahrer (Kind von body, nach unten versetzt). */
  readonly board = new THREE.Group();
  /** Nur das Brett (ohne Fahrer) – dreht sich beim Kickflip. */
  readonly deck = new THREE.Group();
  /** Zusätzliche Höhe der Optik (Grind auf der Rail). */
  lift = 0;
  /** Boost: Flammen länger. */
  boost = 0;
  private squash = 0;
  readonly nozzleWorld = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly nozzleLocal = [new THREE.Vector3(-0.17, -0.08, 1.05), new THREE.Vector3(0.17, -0.08, 1.05)];
  private readonly flames: THREE.Mesh[] = [];
  private readonly flameMat: THREE.MeshBasicMaterial;
  private readonly edgeMat: THREE.MeshBasicMaterial;
  private readonly rider = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly fore: THREE.Group[] = [];
  private readonly legs: THREE.Mesh;
  private readonly upper = new THREE.Group();
  private readonly head = new THREE.Group();
  /** Kapuzenzipfel (flattern im Shader, Lage je nach Tempo) und drehender Ring des Riss-Kerns. */
  private readonly tails: THREE.Group[] = [];
  private readonly core = new THREE.Group();
  private readonly eyes: THREE.Mesh;
  private blink = 2;
  private tailLift = 0.3;
  // Aktuelle Gelenkwinkel (weich nachgeführt): je Arm [Abspreizen, Vor/Zurück, Ellbogen]
  private readonly armNow = [0.3, 0.3, 0.6, 0.3, -0.3, 0.45];
  private readonly armGoal = [0, 0, 0, 0, 0, 0];
  private crouch = 0.3;
  private beat = 0;
  private speed01 = 0;
  private grind = 0;
  /** 0..1 im Tunnel: lässige Show-Haltung, weiteres Carven. */
  cruise = 0;
  private carvePh = 0;
  private carveAmt = 0;
  private t = 0;
  // Pose (weich nachgeführt)
  private air = 0;
  private grab = 0;
  private lean = 0;

  constructor() {
    this.root.add(this.body);
    this.body.position.y = PIVOT;
    this.body.add(this.board);
    this.board.position.y = -PIVOT;
    this.board.add(this.deck);
    const mat = skinMaterial('wave', { hero: true });

    type Opt = { glow?: number; outline?: number; sway?: number };
    /** Teil einer Körperhälfte: helle und dunkle Farbe tauschen mit der Dimension. shade = Schattenton. */
    const two = (b: SkinBuilder, geo: () => THREE.BufferGeometry, sx: number, m: THREE.Matrix4, shade = false, o: Opt = {}): void => {
      for (const dim of [0, 1] as const) {
        const light = sx < 0 === (dim === 0);
        const color = light ? (shade ? C.lightDark : C.light) : shade ? C.darkDark : C.dark;
        b.add(geo(), { color, dim, outline: o.outline ?? OL, glow: o.glow ?? 0, sway: o.sway ?? 0 }, m);
      }
    };
    /** Akzent: helle Hälfte orange, dunkle türkis. */
    const accent = (b: SkinBuilder, geo: () => THREE.BufferGeometry, sx: number, m: THREE.Matrix4, glow = 0.55, outline = 0, sway = 0): void => {
      for (const dim of [0, 1] as const) b.add(geo(), { color: sx < 0 === (dim === 0) ? C.orange : C.cyan, dim, glow, outline, sway }, m);
    };
    /** Leuchtet in der Farbe der ANDEREN Dimension. */
    const other = (b: SkinBuilder, geo: () => THREE.BufferGeometry, m: THREE.Matrix4, glow = 1.2): void => {
      for (const dim of [0, 1] as const) b.add(geo(), { color: dim ? C.orange : C.cyan, dim, glow }, m);
    };
    const solid = (b: SkinBuilder, geo: THREE.BufferGeometry, color: number, m: THREE.Matrix4, o: Opt = {}): void => {
      b.add(geo, { color, outline: o.outline ?? 0, glow: o.glow ?? 0, sway: o.sway ?? 0 }, m);
    };

    // --- Brett: Pfeilform mit Schwalbenschwanz, zwei Hälften, leuchtende Naht ---
    const d = new SkinBuilder();
    for (const sx of [-1, 1]) {
      two(d, () => boardGeo(1, 0.11, sx), sx, tf(0, 0, 0), false, { outline: 0.026 });
      // Standflächen und Seitenfinnen
      for (const z of [-0.3, 0.32]) solid(d, box(0.24, 0.025, 0.3), C.void, tf(sx * 0.15, 0.07, z, 0, sx * 0.12, 0));
      two(d, () => box(0.05, 0.2, 0.34), sx, tf(sx * 0.35, 0.06, 0.74, 0.35, 0, -sx * 0.3), true, { outline: 0.018 });
      accent(d, () => box(0.055, 0.05, 0.3), sx, tf(sx * 0.38, 0.17, 0.8, 0.35, 0, -sx * 0.3), 0.8);
      const x = sx * 0.17;
      solid(d, cyl(0.1, 0.14, 0.34, 10), C.metal, tf(x, -0.08, 0.82, Math.PI / 2, 0, 0), { outline: 0.016 });
      solid(d, cyl(0.08, 0.08, 0.04, 10), 0xffffff, tf(x, -0.08, 1.0, Math.PI / 2, 0, 0), { glow: 0.7 });
    }
    other(d, () => box(0.035, 0.03, 1.5), tf(0, 0.075, -0.1), 1.1);
    this.deck.add(new THREE.Mesh(d.build(), mat));
    this.edgeMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA });
    const edge = new THREE.Mesh(boardGeo(1.09, 0.035, 0), this.edgeMat);
    edge.position.y = -0.055;
    this.deck.add(edge);
    this.flameMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA, transparent: true, opacity: 0.9 });
    const flameGeo = new THREE.ConeGeometry(0.1, 0.6, 10, 1, true);
    for (const x of [-0.17, 0.17]) {
      const f = new THREE.Mesh(flameGeo, this.flameMat);
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, -0.08, 1.25);
      this.deck.add(f);
      this.flames.push(f);
    }

    // --- Beine: weite Hose, übergroße Stiefel mit Leuchtsohle ---
    const legs = new SkinBuilder();
    for (const sx of [-1, 1]) {
      // Breiter Stand; mit der schrägen Hüfte stehen die Füße hintereinander auf dem Brett
      const x = sx * 0.27;
      const z = sx < 0 ? -0.02 : 0.04;
      const yaw = -sx * 0.12;
      const boot = (): THREE.BufferGeometry => cap(0.13, 0.16).rotateX(Math.PI / 2).scale(1, 0.85, 1);
      two(legs, boot, sx, tf(x, 0.17, z - 0.02, 0, yaw, 0));
      accent(legs, () => box(0.25, 0.055, 0.44), sx, tf(x, 0.075, z - 0.02, 0, yaw, 0), 0.8);
      two(legs, () => cyl(0.13, 0.115, 0.14, 9), sx, tf(x, 0.3, z + 0.02, 0.1, 0, 0), true);
      two(legs, () => half([[0.01, -0.2], [0.13, -0.19], [0.16, -0.02], [0.13, 0.2], [0.01, 0.22]], 1, 8), sx, tf(x - sx * 0.02, 0.5, z + 0.0, 0.25, 0, sx * 0.12));
      two(legs, () => half([[0.01, -0.2], [0.13, -0.19], [0.16, -0.02], [0.13, 0.2], [0.01, 0.22]], -1, 8), sx, tf(x - sx * 0.02, 0.5, z + 0.0, 0.25, 0, sx * 0.12));
      two(legs, () => cap(0.13, 0.16), sx, tf(x - sx * 0.1, 0.72, z * 0.5, -0.4, 0, sx * 0.3));
    }
    this.legs = new THREE.Mesh(legs.build(), mat);
    this.rider.add(this.legs);

    // --- Oberkörper: bauschige Jacke in zwei Hälften, Riss-Naht, Kragen, Riss-Kern auf dem Rücken ---
    const up = new SkinBuilder();
    const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => tf(x, y - HIP, z, rx, ry, rz, sx, sy, sz);
    const jacket: [number, number][] = [[0.2, -0.3], [0.31, -0.27], [0.36, -0.12], [0.36, 0.04], [0.31, 0.18], [0.2, 0.28], [0.12, 0.31]];
    for (const sx of [-1, 1]) {
      two(up, () => half(jacket, sx), sx, T(0, 1.06, 0.02, -0.18, 0, 0, 1, 1, 0.86));
      accent(up, () => half([[0.29, -0.05], [0.325, -0.04], [0.325, 0.04], [0.29, 0.05]], sx), sx, T(0, 0.8, 0.065, -0.18, 0, 0, 1, 1, 0.86), 0.45, 0.012);
      // Schulterpolster
      two(up, () => sph(0.145, 9, 7), sx, T(sx * 0.32, 1.2, 0.02, 0, 0, 0, 1, 0.9, 1), true);
      // Kragen
      two(up, () => half([[0.16, -0.06], [0.245, -0.05], [0.255, 0.05], [0.2, 0.08]], sx), sx, T(0, 1.35, 0, -0.12, 0, 0), true);
    }
    // Riss-Naht vorn (Zickzack)
    for (let i = 0; i < 5; i++) other(up, () => box(0.028, 0.11, 0.03), T((i % 2 ? 1 : -1) * 0.012, 0.88 + i * 0.085, -0.3 + Math.abs(i - 1.5) * 0.018, 0.1, 0, i % 2 ? 0.5 : -0.5), 1.1);
    // Riss-Kern: Gehäuse, leuchtender Wirbel, Träger
    solid(up, cyl(0.215, 0.24, 0.12, 16), C.metal, T(0, 1.08, 0.36, Math.PI / 2 - 0.18, 0, 0), { outline: 0.02 });
    solid(up, new THREE.TorusGeometry(0.2, 0.035, 6, 20), C.void, T(0, 1.09, 0.425, -0.18, 0, 0));
    other(up, () => cyl(0.165, 0.165, 0.03, 18), T(0, 1.09, 0.42, Math.PI / 2 - 0.18, 0, 0), 1.1);
    solid(up, sph(0.06, 8, 6), 0xffffff, T(0, 1.09, 0.435, 0, 0, 0, 1, 1, 0.5), { glow: 1.3 });
    this.upper.position.y = HIP;
    this.upper.add(new THREE.Mesh(up.build(), mat));
    this.rider.add(this.upper);
    // Drehender Blendenring: drei Klingen vor dem Wirbel
    const co = new SkinBuilder();
    for (let i = 0; i < 3; i++) solid(co, new THREE.TorusGeometry(0.115, 0.022, 4, 7, 1.35), C.void, tf(0, 0, 0, 0, 0, (i / 3) * Math.PI * 2));
    this.core.position.set(0, 1.09 - HIP, 0.45);
    this.core.rotation.x = -0.18;
    this.core.add(new THREE.Mesh(co.build(), mat));
    this.upper.add(this.core);

    // --- Kopf: große Kapuze in zwei Hälften, dunkles Maskengesicht, zwei verschiedene Augen ---
    const hd = new SkinBuilder();
    const H = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => tf(x, y - NECK, z, rx, ry, rz, sx, sy, sz);
    const hood: [number, number][] = [[0.14, -0.27], [0.27, -0.2], [0.325, -0.05], [0.32, 0.1], [0.25, 0.23], [0.12, 0.3], [0.001, 0.32]];
    for (const sx of [-1, 1]) {
      two(hd, () => half(hood, sx, 9), sx, H(0, 1.63, 0.0, 0, 0, 0, 1, 1, 0.98));
      accent(hd, () => new THREE.TorusGeometry(0.245, 0.04, 6, 12, Math.PI).rotateZ(sx > 0 ? -Math.PI / 2 : Math.PI / 2), sx, H(0, 1.61, -0.225, 0.06, 0, 0, 1, 0.94, 1), 0.35, 0.014);
    }
    solid(hd, sph(0.245, 14, 9), C.void, H(0, 1.61, -0.215, 0, 0, 0, 1, 0.94, 0.56));
    // Riss-Naht über Scheitel und Hinterkopf
    for (let i = 0; i < 7; i++) {
      const a = -0.55 + i * 0.36;
      other(hd, () => box(0.03, 0.13, 0.03), H((i % 2 ? 1 : -1) * 0.014, 1.63 + Math.cos(a) * 0.325, Math.sin(a) * 0.325, a + Math.PI / 2, 0, 0).multiply(tf(0, 0, 0, 0, 0, i % 2 ? 0.45 : -0.45)), 1.1);
    }
    this.head.position.set(0, NECK - HIP, 0.0);
    this.head.add(new THREE.Mesh(hd.build(), mat));
    const ey = new SkinBuilder();
    for (const sx of [-1, 1]) {
      solid(ey, sph(0.062, 10, 8), sx < 0 ? C.orange : C.cyan, tf(sx * 0.095, 0, 0, 0, 0, -sx * 0.12, 1, 1.5, 0.45), { glow: 1.5 });
      solid(ey, sph(0.02, 6, 5), 0xffffff, tf(sx * 0.095 + 0.018, 0.045, -0.024), { glow: 1.5 });
    }
    this.eyes = new THREE.Mesh(ey.build(), mat);
    this.eyes.position.set(0, 1.62 - NECK, -0.335);
    this.head.add(this.eyes);
    // Kapuzenzipfel: wachsen seitlich aus der Kapuze, biegen sich nach hinten, Spitze leuchtet
    for (const sx of [-1, 1]) {
      const tl = new SkinBuilder();
      two(tl, () => taper([[0, -0.02, -0.06, 0.125], [sx * 0.02, 0.03, 0.1, 0.12], [sx * 0.05, 0.06, 0.25, 0.105]]), sx, tf(0, 0, 0), false, { sway: 1 });
      two(tl, () => taper([[sx * 0.05, 0.06, 0.25, 0.105], [sx * 0.1, 0.05, 0.4, 0.088], [sx * 0.15, 0.0, 0.52, 0.07]]), sx, tf(0, 0, 0), true, { sway: 1 });
      two(tl, () => taper([[sx * 0.15, 0.0, 0.52, 0.07], [sx * 0.2, -0.08, 0.63, 0.052], [sx * 0.23, -0.19, 0.71, 0.034]]), sx, tf(0, 0, 0), false, { sway: 1 });
      accent(tl, () => new THREE.OctahedronGeometry(0.095), sx, tf(sx * 0.24, -0.28, 0.75, 0, 0, 0, 0.9, 1.2, 0.9), 1.2, 0.016, 1);
      const g = new THREE.Group();
      g.position.set(sx * 0.17, 1.86 - NECK, 0.04);
      g.add(new THREE.Mesh(tl.build(), mat));
      this.head.add(g);
      this.tails.push(g);
    }
    this.upper.add(this.head);

    // --- Arme: Puffärmel, Leuchtbündchen, übergroße Handschuhe ---
    for (const sx of [-1, 1]) {
      const ua = new SkinBuilder();
      two(ua, () => cap(0.115, 0.17), sx, tf(0, -0.14, 0));
      const fa = new SkinBuilder();
      two(fa, () => cyl(0.105, 0.135, 0.24, 10), sx, tf(0, -0.1, 0));
      accent(fa, () => cyl(0.14, 0.14, 0.05, 10), sx, tf(0, -0.225, 0), 0.7, 0.012);
      solid(fa, sph(0.115, 9, 7), C.metal, tf(0, -0.33, 0, 0, 0, 0, 0.9, 1.05, 1), { outline: 0.02 });
      solid(fa, sph(0.05, 6, 5), C.metal, tf(-sx * 0.09, -0.3, -0.05), { outline: 0.016 });
      const g = new THREE.Group();
      g.position.set(sx * 0.33, 1.22 - HIP, 0.0);
      g.add(new THREE.Mesh(ua.build(), mat));
      const f = new THREE.Group();
      f.position.set(0, -0.28, 0.0);
      f.add(new THREE.Mesh(fa.build(), mat));
      g.add(f);
      this.upper.add(g);
      this.arms.push(g);
      this.fore.push(f);
    }
    this.rider.position.y = 0.05;
    this.rider.rotation.y = STANCE;
    this.board.add(this.rider);
  }

  setJetColor(color: number): void {
    this.flameMat.color.setHex(color);
    this.edgeMat.color.setHex(color);
  }

  /** Düsenpositionen in Weltkoordinaten aktualisieren. */
  updateNozzles(): void {
    this.root.updateMatrixWorld();
    for (let i = 0; i < 2; i++) this.nozzleWorld[i].copy(this.nozzleLocal[i]).applyMatrix4(this.deck.matrixWorld);
  }

  /** Federn bei der Landung. */
  land(): void {
    this.squash = 1;
  }

  /**
   * Haltung: air 0..1 (in der Luft), grab 0..1 (Grab am Brett beim großen Sprung), lean = Neigung (−1..1).
   */
  pose(air: number, grab: number, lean: number): void {
    this.air = air;
    this.grab = grab;
    this.lean = lean;
  }

  /** Takt (für leichtes Mitwippen), Tempo 0..1 und Grind 0..1. */
  rhythm(beat: number, speed01: number, grind: number): void {
    this.beat = beat;
    this.speed01 = speed01;
    this.grind = grind;
  }

  update(dt: number, thrust = 1): void {
    this.t += dt;
    this.squash = Math.max(0, this.squash - dt * 7);
    const q = Math.sin(this.squash * Math.PI) * 0.22;
    this.board.scale.set(1 + q * 0.5, 1 - q, 1 + q * 0.5);
    // Flackern der Flammen, Länge wächst mit Schub
    for (let i = 0; i < this.flames.length; i++) {
      const s = (0.85 + Math.sin(this.t * 40 + i * 1.7) * 0.1 + Math.sin(this.t * 23 + i) * 0.05) * thrust * (1 + this.boost * 1.6);
      this.flames[i].scale.set(1 + this.boost * 0.6, s, 1 + this.boost * 0.6);
    }
    this.animate(dt, q);
  }

  /**
   * Körpersprache: lockere Fahrhaltung mit gebeugten Knien, Mitwippen im Takt, Hineinlehnen beim
   * Spurwechsel, Tuck beim Boost, Balancieren auf der Rail, Arme hoch in der Luft, Federn bei der Landung.
   */
  private animate(dt: number, squash: number): void {
    const t = this.t;
    const air = this.air;
    const grab = this.grab;
    const lean = this.lean;
    const boost = this.boost * (1 - air);
    const grind = this.grind * (1 - air);
    const ride = (1 - air) * (1 - grind) * (1 - boost);
    const ph = this.beat % 1;
    const bounce = (1 - ph) * (1 - ph) * (1 - ph) * (1 - air);
    const k = 1 - Math.exp(-14 * dt);
    const cruise = this.cruise * (1 - air);
    // Surfen: Brett pendelt sanft von Kante zu Kante (Carven), schneller mit Tempo
    this.carvePh += dt * (1.5 + this.speed01 * 0.7 + cruise * 0.4);
    const amtGoal = (1 - air) * (1 - grind) * (1 - boost * 0.6) * (1 + cruise * 1.3);
    this.carveAmt += (amtGoal - this.carveAmt) * Math.min(1, dt * 4);
    const ca = this.carveAmt;
    const cv = Math.sin(this.carvePh) + Math.sin(this.carvePh * 2.3 + 1.1) * 0.25;
    const pump = (1 - Math.min(1, Math.abs(cv))) * ca;
    this.board.rotation.set(0, Math.sin(this.carvePh - 0.5) * 0.06 * ca, cv * 0.075 * ca);

    // Knie: Grundhocke, tiefer mit Tempo, Boost, Rail, Landung; im Takt kurz einfedern
    const crouchGoal = 0.2 + this.speed01 * 0.18 + boost * 0.5 + grind * 0.45 + air * 0.3 + grab * 0.35 + bounce * 0.1 + pump * 0.07 + cruise * 0.12;
    this.crouch += (crouchGoal - this.crouch) * k;
    const c = Math.min(1.2, this.crouch + squash * 2.2);
    const ls = 1 - c * 0.2;
    this.legs.scale.set(1 + c * 0.08, ls, 1);
    // Oberkörper: nach vorn gebeugt, seitlich in die Kurve, Hüfte schiebt gegen, leichtes Atmen
    this.upper.position.set(-lean * 0.06 + cv * 0.035 * ca, HIP * ls - c * 0.02, c * 0.04);
    this.upper.rotation.set(
      -(0.02 + c * 0.2 + boost * 0.3) + Math.sin(t * 2.2) * 0.02 + cruise * 0.14,
      -STANCE * 0.55 + lean * 0.25 + Math.sin(t * 1.3) * 0.05 * ride - grind * 0.55 + Math.sin(this.carvePh - 0.9) * 0.07 * ca,
      lean * 0.35 + Math.sin(t * 22) * 0.04 * grind - cv * 0.06 * ca,
    );
    // Kopf: schaut nach vorn (auch quer auf der Rail), nickt im Takt, blickt in die Fahrtrichtung
    this.head.rotation.set(0.12 + c * 0.18 - bounce * 0.08 + boost * 0.15, -STANCE * 0.45 - lean * 0.35 - grind * 0.9 + Math.sin(this.carvePh - 0.3) * 0.08 * ca, -lean * 0.12 + cv * 0.03 * ca);

    // Arme: Ziele je Lage mischen [Abspreizen, Vor/Zurück, Ellbogen]
    const g = this.armGoal;
    const sw = Math.sin(t * 2.6);
    for (let i = 0; i < 2; i++) {
      const front = i === 0; // linker Arm = vorderer Arm
      const sx = front ? -1 : 1;
      // Fahren: locker, vorderer Arm leicht vor, hinterer zurück, Ellbogen gebeugt, pendelt sanft
      let out = 0.26 + sw * 0.04 * sx;
      let fwd = front ? 0.38 + sw * 0.06 : -0.32 - sw * 0.06;
      let elb = front ? 0.75 : 0.45;
      // Carven: Arme gehen leicht mit der Kante mit
      out += cv * sx * 0.1 * ca;
      fwd += front ? cv * 0.06 * ca : 0;
      // Tunnel: hinterer Arm weit raus wie an einer Welle, vorderer zeigt nach vorn
      out += cruise * (front ? 0.25 : 0.95);
      fwd += cruise * (front ? 0.45 : -0.35);
      elb -= cruise * (front ? 0.35 : 0.2);
      // Spurwechsel: äußerer Arm geht hoch zum Ausbalancieren
      out += Math.max(0, lean * sx) * 0.9;
      out = out * ride;
      fwd = fwd * ride;
      elb = elb * ride;
      // Boost: Arme nach hinten gestreckt, windschnittig
      out += boost * 0.22;
      fwd += boost * -1.05;
      elb += boost * 0.12;
      // Rail: Arme weit raus, balancieren gegeneinander
      out += grind * (1.05 + Math.sin(t * 6.5 + i * 2.1) * 0.18);
      fwd += grind * (front ? 0.35 : -0.15);
      elb += grind * 0.3;
      // Luft: Arme hoch und auseinander, kleine Ruderbewegung; Grab: rechte Hand ans Brett
      out += air * (1.15 + Math.sin(t * 9 + i * 1.3) * 0.12);
      fwd += air * 0.15;
      elb += air * 0.55;
      if (!front) {
        out += (0.2 - out) * grab;
        fwd += (0.95 - fwd) * grab;
        elb += (0.9 - elb) * grab;
      }
      // Landung: Arme fangen kurz ab
      out += squash * 0.6;
      g[i * 3] = sx * out;
      g[i * 3 + 1] = fwd;
      g[i * 3 + 2] = elb;
    }
    const n = this.armNow;
    for (let i = 0; i < 6; i++) n[i] += (g[i] - n[i]) * k;
    for (let i = 0; i < 2; i++) {
      this.arms[i].rotation.set(n[i * 3 + 1], 0, n[i * 3]);
      this.fore[i].rotation.set(n[i * 3 + 2], 0, 0);
    }
    this.rider.position.y = 0.05;

    // Kapuzenzipfel: hängen im Stand, streichen mit Tempo nach hinten, fliegen im Sprung hoch, schwingen in Kurven nach
    const lift = 0.72 - this.speed01 * 0.3 - boost * 0.5 + air * 0.4 - bounce * 0.12;
    this.tailLift += (lift - this.tailLift) * (1 - Math.exp(-7 * dt));
    for (let i = 0; i < 2; i++) {
      const sx = i === 0 ? -1 : 1;
      this.tails[i].rotation.set(-this.tailLift + Math.sin(t * 5 + i * 1.9) * 0.05, sx * (0.5 - boost * 0.25) + lean * 0.5 - cv * 0.12 * ca, 0, 'YXZ');
    }
    // Riss-Kern dreht sich mit Tempo, im Boost doppelt; Augen blinzeln ab und zu
    this.core.rotation.z -= dt * (2 + this.speed01 * 5 + this.boost * 14);
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 1.6 + ((t * 7.3) % 2.4);
    this.eyes.scale.y = this.blink < 0 ? 0.12 : 1;
  }
}
