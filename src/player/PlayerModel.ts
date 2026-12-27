// Spielfigur „Split“: halb Tag, halb Nacht. Linke und rechte Körperhälfte haben Gegenfarben und tauschen bei jedem Dimensionssprung
// (die Welle läuft sichtbar über die Figur). Kapuze mit zwei langen Zipfeln; statt eines Gesichts öffnet sich darin ein Portal in den
// Sternenhimmel, aus dem zwei verschiedenfarbige Augen schauen (mit Mimik). Steppjacke mit Riss-Adern, Schal und Schößen im Fahrtwind,
// auf dem Rücken schwebt der Riss-Kern. Er führt auch die Konterangriffe aus (`cast`).
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { BOARDS, SUITS, type BoardDef, type HoodId, type Look, type SuitDef } from '../config/looks';
import { SkinBuilder, skinMaterial, tf } from '../render/skin';

const PIVOT = 0.7;
const OL = 0.024;
/** Hüfte und Nacken (Drehpunkte, Höhe über dem Brett). */
const HIP = 0.9;
const NECK = 1.42;
/** Surf-Haltung: Hüfte und Füße stehen schräg auf dem Brett, Kopf und Brust drehen sich nach vorn (rad). */
const STANCE = -0.62;

/** Feste Farben; Anzugfarben kommen aus `config/looks.ts`. orange/cyan = Licht der anderen Dimension. */
const C = {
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

const smoothstep = (x: number): number => x * x * (3 - 2 * x);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
type P3 = readonly [number, number, number];

/** Glied zwischen zwei Punkten: verjüngter Zylinder mit runden Gelenken. */
function limb(a: P3, b: P3, ra: number, rb: number, seg = 8): THREE.BufferGeometry {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A);
  const l = d.length();
  const g = new THREE.LatheGeometry([[0.001, -ra * 0.9], [ra * 0.72, -ra * 0.6], [ra, 0], [(ra + rb) / 2 + 0.006, l * 0.45], [rb, l], [rb * 0.7, l + rb * 0.6], [0.001, l + rb * 0.9]].map(([r, y]) => new THREE.Vector2(r, y)), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_AXIS, d.normalize()));
  return g.translate(A.x, A.y, A.z);
}

/** Stoffbahn entlang +z (weht im Shader): [z, x innen, x außen, y innen, y außen] je Reihe, Dicke d. */
function cloth(rows: [number, number, number, number, number][], d = 0.022): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [z, x0, x1, y0, y1] of rows) pos.push(x0, y0 + d, z, x1, y1 + d, z, x1, y1 - d, z, x0, y0 - d, z);
  const flip = rows[0][2] < rows[0][1];
  const quad = (a: number, b: number, c: number, e: number): void => void (flip ? idx.push(a, c, b, a, e, c) : idx.push(a, b, c, a, c, e));
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < 4; i++) {
    const n = (i + 1) % 4;
    quad(j * 4 + n, j * 4 + i, (j + 1) * 4 + i, (j + 1) * 4 + n);
  }
  const e = (rows.length - 1) * 4;
  quad(0, 1, 2, 3);
  quad(e + 3, e + 2, e + 1, e);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Brett von oben (Umriss der rechten Hälfte). k = Vergrößerung, sx = nur eine Hälfte (0 = ganz). */
function boardGeo(right: BoardDef['shape'], k: number, h: number, sx: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const pts: (readonly [number, number])[] = sx === 0 ? [...right, ...right.slice(1, -1).reverse().map(([x, z]): [number, number] => [-x, z])] : right.map(([x, z]): [number, number] => [x * sx, z]);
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

/** Gesichtsausdrücke (je eine Augen-Geometrie). */
const FACES = ['calm', 'fierce', 'happy', 'wide', 'dizzy'] as const;
export type Face = (typeof FACES)[number];

function eyeGeo(face: Face, S: SuitDef): THREE.BufferGeometry {
  const b = new SkinBuilder();
  for (const sx of [-1, 1]) {
    const color = sx < 0 ? S.glowA : S.glowB;
    const put = (g: THREE.BufferGeometry, c: number, x = 0, y = 0, z = 0, rz = 0): void => void b.add(g, { color: c, glow: 1.5 }, tf(sx * 0.088 + x, y, z, 0, 0, rz));
    if (face === 'calm' || face === 'wide') {
      const k = face === 'wide' ? 1.22 : 1;
      put(sph(0.054 * k, 12, 9).scale(1, face === 'wide' ? 1.25 : 1.45, 0.45), color, 0, 0, 0, -sx * 0.12);
      put(sph(0.018 * k, 6, 5), 0xffffff, 0.017, 0.037, -0.024);
      put(sph(0.009, 5, 4), 0xffffff, -0.018, -0.03, -0.024);
    } else if (face === 'fierce') {
      // Oben schräg abgeschnitten: entschlossen
      const s = new THREE.Shape();
      s.moveTo(-sx * 0.07, -0.004);
      s.lineTo(sx * 0.072, 0.062);
      s.quadraticCurveTo(sx * 0.085, -0.03, sx * 0.02, -0.062);
      s.quadraticCurveTo(-sx * 0.055, -0.06, -sx * 0.07, -0.004);
      put(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.02), color);
    } else if (face === 'happy') put(new THREE.TorusGeometry(0.046, 0.0165, 6, 12, Math.PI), color, 0, -0.012, -0.008);
    else {
      // Schwindel: Spirale
      for (const [r, a, l] of [[0.055, 0, 4.4], [0.028, 2.6, 4]] as const) put(new THREE.TorusGeometry(r, 0.0115, 5, 14, l), color, 0, 0, -0.008, a);
    }
  }
  return b.build();
}

/** Konterangriffe, die er ausführt: Speerwurf, Klingenwirbel, Splitterschwarm, Riesenfaust; beam = letzter Schlag. */
export const CAST_KINDS = ['spear', 'fist', 'swarm', 'blade'] as const;
export type CastKind = (typeof CAST_KINDS)[number] | 'beam';
const CAST = TUNING.strike.cast;

type TwoFn = (b: SkinBuilder, geo: () => THREE.BufferGeometry, sx: number, m: THREE.Matrix4, shade?: boolean, o?: { outline?: number }) => void;
type AccentFn = (b: SkinBuilder, geo: () => THREE.BufferGeometry, sx: number, m: THREE.Matrix4, glow?: number, outline?: number) => void;
type SolidFn = (b: SkinBuilder, geo: THREE.BufferGeometry, color: number, m: THREE.Matrix4, o?: { glow?: number; outline?: number }) => void;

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
  private legs!: THREE.Mesh;
  private readonly upper = new THREE.Group();
  private readonly head = new THREE.Group();
  /** Kapuzenzipfel, Schöße und Schalenden (flattern im Shader, Lage je nach Tempo), Riss-Kern, kreisende Splitter. */
  private readonly tails: THREE.Group[] = [];
  private readonly cape = new THREE.Group();
  private readonly scarf = new THREE.Group();
  private readonly core = new THREE.Group();
  private readonly orbit = new THREE.Group();
  private capeLift = 0.9;
  private mood: Face = 'calm';
  private moodT = 0;
  private castKind: CastKind = 'spear';
  /** Sekunden seit Beginn des Angriffs (−1 = keiner), ausführende Hand, Zielwinkel der Arme. */
  private castT = -1;
  private castHand = 0;
  private pop = 0;
  private readonly castArm = [0, 0, 0, 0, 0, 0];
  private readonly tmp = new THREE.Vector3();
  private eyes!: THREE.Mesh;
  private faces: THREE.BufferGeometry[] = [];
  /** Alle Teile nach Namen: beim Umziehen wird nur ihre Geometrie getauscht. */
  private readonly parts = new Map<string, THREE.Mesh>();
  private readonly mat = skinMaterial('wave', { hero: true });
  private look: Look | null = null;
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
    this.edgeMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA });
    this.flameMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA, transparent: true, opacity: 0.9 });
    this.upper.position.y = HIP;
    this.core.position.set(0, 1.12 - HIP, 0.35);
    this.cape.position.set(0, 0.83 - HIP, 0.17);
    this.scarf.position.set(-0.1, 1.46 - HIP, 0.12);
    this.head.position.set(0, NECK - HIP, 0.0);
    this.orbit.position.y = 1.15;
    this.rider.position.y = 0.05;
    this.rider.rotation.y = STANCE;
    this.board.add(this.rider);
    this.rider.add(this.upper, this.orbit);
    this.upper.add(this.core, this.cape, this.scarf, this.head);
    for (const sx of [-1, 1]) {
      const tail = new THREE.Group();
      tail.position.set(sx * 0.155, 1.905 - NECK, 0.035);
      this.head.add(tail);
      this.tails.push(tail);
      const arm = new THREE.Group();
      arm.position.set(sx * 0.285, 1.265 - HIP, 0.01);
      const fore = new THREE.Group();
      fore.position.set(0, -0.25, 0.0);
      arm.add(fore);
      this.upper.add(arm);
      this.arms.push(arm);
      this.fore.push(fore);
    }
    const flameGeo = new THREE.ConeGeometry(0.1, 0.6, 10, 1, true);
    for (const x of [-0.17, 0.17]) {
      const f = new THREE.Mesh(flameGeo, this.flameMat);
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, -0.08, 1.25);
      this.deck.add(f);
      this.flames.push(f);
    }
    this.dress({ suit: 'split', hood: 'tails', board: 'arrow' });
  }

  /** Teil anlegen oder (beim Umziehen) nur seine Geometrie tauschen. */
  private put(id: string, parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material = this.mat): THREE.Mesh {
    let m = this.parts.get(id);
    if (!m) {
      m = new THREE.Mesh(geo, mat);
      parent.add(m);
      this.parts.set(id, m);
    } else if (m.geometry !== geo) {
      m.geometry.dispose();
      m.geometry = geo;
    }
    return m;
  }

  /** Aussehen anziehen: Farben, Kopfschmuck, Brett (nur im Menü – baut die Figur neu). */
  dress(look: Look): void {
    const prev = this.look;
    if (prev && prev.suit === look.suit && prev.hood === look.hood && prev.board === look.board) return;
    this.look = { ...look };
    const S = SUITS.find((x) => x.id === look.suit) ?? SUITS[0];
    const B = BOARDS.find((x) => x.id === look.board) ?? BOARDS[0];

    type Opt = { glow?: number; outline?: number; sway?: number };
    /** Teil einer Körperhälfte: helle und dunkle Farbe tauschen mit der Dimension. shade = Schattenton. */
    const two = (b: SkinBuilder, geo: () => THREE.BufferGeometry, sx: number, m: THREE.Matrix4, shade = false, o: Opt = {}): void => {
      for (const dim of [0, 1] as const) {
        const light = sx < 0 === (dim === 0);
        const color = light ? (shade ? S.lightShade : S.light) : shade ? S.darkShade : S.dark;
        b.add(geo(), { color, dim, outline: o.outline ?? OL, glow: o.glow ?? 0, sway: o.sway ?? 0 }, m);
      }
    };
    /** Akzent in den zwei Leuchtfarben des Anzugs. */
    const accent = (b: SkinBuilder, geo: () => THREE.BufferGeometry, sx: number, m: THREE.Matrix4, glow = 0.55, outline = 0, sway = 0): void => {
      for (const dim of [0, 1] as const) b.add(geo(), { color: sx < 0 === (dim === 0) ? S.glowA : S.glowB, dim, glow, outline, sway }, m);
    };
    /** Leuchtet in der Farbe der ANDEREN Dimension. */
    const other = (b: SkinBuilder, geo: () => THREE.BufferGeometry, m: THREE.Matrix4, glow = 1.2, sway = 0): void => {
      for (const dim of [0, 1] as const) b.add(geo(), { color: dim ? C.orange : C.cyan, dim, glow, sway }, m);
    };
    const solid = (b: SkinBuilder, geo: THREE.BufferGeometry, color: number, m: THREE.Matrix4, o: Opt = {}): void => {
      b.add(geo, { color, outline: o.outline ?? 0, glow: o.glow ?? 0, sway: o.sway ?? 0 }, m);
    };

    // --- Brett: zwei Hälften, leuchtende Naht, Finnen je nach Form ---
    const d = new SkinBuilder();
    for (const sx of [-1, 1]) {
      two(d, () => boardGeo(B.shape, 1, 0.11, sx), sx, tf(0, 0, 0), false, { outline: 0.026 });
      // Standflächen und Seitenfinnen
      for (const z of [-0.3, 0.32]) solid(d, box(0.24, 0.025, 0.3), C.void, tf(sx * 0.15, 0.07, z, 0, sx * 0.12, 0));
      if (B.fin) {
        const [fx, fz] = B.fin;
        two(d, () => box(0.05, 0.2, 0.34), sx, tf(sx * fx, 0.06, fz, 0.35, 0, -sx * 0.3), true, { outline: 0.018 });
        accent(d, () => box(0.055, 0.05, 0.3), sx, tf(sx * (fx + 0.03), 0.17, fz + 0.06, 0.35, 0, -sx * 0.3), 0.8);
      }
      // Leuchtpunkte entlang der Kante
      for (const [lx, lz] of B.lights ?? []) accent(d, () => new THREE.OctahedronGeometry(0.045).scale(1, 0.5, 1), sx, tf(sx * lx, 0.075, lz), 1.1);
      const x = sx * 0.17;
      solid(d, cyl(0.1, 0.14, 0.34, 10), C.metal, tf(x, -0.08, 0.82, Math.PI / 2, 0, 0), { outline: 0.016 });
      solid(d, cyl(0.08, 0.08, 0.04, 10), 0xffffff, tf(x, -0.08, 1.0, Math.PI / 2, 0, 0), { glow: 0.7 });
    }
    other(d, () => box(0.035, 0.03, B.seam), tf(0, 0.075, -0.1), 1.1);
    this.put('deck', this.deck, d.build());
    this.put('edge', this.deck, boardGeo(B.shape, 1.09, 0.035, 0), this.edgeMat).position.y = -0.055;

    // --- Beine: weite Hose, die sich zum Knöchel verjüngt, Knieflicken, klobige Schuhe mit Leuchtsohle ---
    const legs = new SkinBuilder();
    for (const sx of [-1, 1]) {
      // Breiter Stand; mit der schrägen Hüfte stehen die Füße hintereinander auf dem Brett
      const z = sx < 0 ? -0.02 : 0.04;
      const hip: P3 = [sx * 0.11, 0.86, 0.02];
      const knee: P3 = [sx * 0.25, 0.54, z - 0.11];
      const ankle: P3 = [sx * 0.285, 0.27, z + 0.03];
      const yaw = -sx * 0.14;
      two(legs, () => limb(hip, knee, 0.15, 0.125, 9), sx, tf(0, 0, 0));
      two(legs, () => limb(knee, ankle, 0.125, 0.105, 9), sx, tf(0, 0, 0));
      two(legs, () => cap(0.07, 0.06).scale(1, 1, 0.5), sx, tf(sx * 0.25, 0.55, z - 0.215, 0.25, yaw, 0), true, { outline: 0.012 });
      accent(legs, () => new THREE.TorusGeometry(0.107, 0.024, 6, 12).rotateX(Math.PI / 2), sx, tf(sx * 0.285, 0.3, z + 0.02, 0.08, 0, 0), 0.6);
      // Schuh: Schaft, runde Kappe, Zunge, dicke Sohle
      two(legs, () => cap(0.115, 0.13).rotateX(Math.PI / 2).scale(1, 0.92, 1), sx, tf(sx * 0.29, 0.17, z - 0.015, 0, yaw, 0));
      solid(legs, sph(0.112, 9, 6).scale(1.04, 0.8, 0.85), S.glove, tf(sx * 0.29 + sx * 0.012, 0.155, z - 0.125, 0, yaw, 0), { outline: 0.016 });
      two(legs, () => box(0.1, 0.12, 0.05), sx, tf(sx * 0.29, 0.27, z - 0.085, 0.5, yaw, 0), true, { outline: 0.012 });
      accent(legs, () => box(0.235, 0.05, 0.42), sx, tf(sx * 0.29, 0.07, z - 0.03, 0, yaw, 0), 0.85);
      other(legs, () => box(0.012, 0.03, 0.17).rotateX(0.35), tf(sx * 0.408, 0.18, z - 0.0, 0, yaw, 0), 1);
    }
    this.legs = this.put('legs', this.rider, legs.build());

    // --- Oberkörper: Steppjacke in zwei Hälften, Riss-Naht vorn, Riss-Adern auf dem Rücken, Schal ---
    const up = new SkinBuilder();
    const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => tf(x, y - HIP, z, rx, ry, rz, sx, sy, sz);
    // Drei Steppwülste übereinander, tailliert
    const puffs: [number, number][][] = [
      [[0.19, -0.1], [0.255, -0.07], [0.27, 0.0], [0.25, 0.06], [0.2, 0.08]],
      [[0.2, 0.05], [0.258, 0.09], [0.278, 0.16], [0.262, 0.23], [0.21, 0.25]],
      [[0.21, 0.22], [0.28, 0.26], [0.296, 0.33], [0.262, 0.42], [0.15, 0.485], [0.1, 0.49]],
    ];
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) two(up, () => half(puffs[i], sx, 9), sx, T(0, 0.92, 0.015, -0.08, 0, 0, 1, 1, 0.84), i === 1);
      // Bund
      accent(up, () => half([[0.2, -0.04], [0.262, -0.035], [0.262, 0.025], [0.2, 0.035]], sx, 9), sx, T(0, 0.825, 0.025, -0.08, 0, 0, 1, 1, 0.84), 0.5, 0.014);
      // Schulterkappe
      two(up, () => sph(0.118, 9, 7), sx, T(sx * 0.262, 1.265, 0.015, 0, 0, sx * 0.35, 1.1, 0.8, 1.02), true);
      // Tasche mit Leuchtkante, Zeichen auf der Brust
      two(up, () => box(0.1, 0.085, 0.03), sx, T(sx * 0.145, 0.97, -0.2, 0.06, -sx * 0.55, 0), true, { outline: 0.01 });
      accent(up, () => box(0.1, 0.016, 0.036), sx, T(sx * 0.145, 1.013, -0.203, 0.06, -sx * 0.55, 0), 0.9);
      for (let i = 0; i < 3; i++) other(up, () => new THREE.OctahedronGeometry(0.02).scale(1, 1.5, 0.6), T(sx * (0.12 + i * 0.045), 1.24 - i * 0.012, -0.235 + i * 0.03), 1.2);
    }
    // Riss-Naht vorn (Zickzack)
    for (let i = 0; i < 6; i++) other(up, () => box(0.026, 0.09, 0.03), T((i % 2 ? 1 : -1) * 0.014, 0.85 + i * 0.07, -0.218 - Math.sin(i * 0.55) * 0.012, 0.05, 0, i % 2 ? 0.55 : -0.55), 1.15);
    // Riss-Adern: laufen vom Kern über den Rücken
    for (const [a, l0, l1, k] of [[0.55, 0.17, 0.27, 0.35], [1.35, 0.17, 0.25, -0.5], [2.45, 0.17, 0.27, 0.4], [3.7, 0.17, 0.28, -0.35], [4.75, 0.17, 0.26, 0.5], [5.7, 0.17, 0.27, -0.4]] as const) {
      for (const [r, da, len] of [[l0 + 0.03, k * 0.35, 0.08], [l1, k * -0.1, 0.085]] as const) {
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        other(up, () => box(len, 0.02, 0.03), T(x, 1.12 + y, 0.262 - Math.abs(x) ** 2 * 1.25 - y * 0.08, 0, x * 1.3, a + da), 1.1);
      }
    }
    // Schal: zwei dicke Windungen
    for (const sx of [-1, 1]) {
      const loop = (r: number, d: number) => (): THREE.BufferGeometry => new THREE.TorusGeometry(r, d, 7, 10, Math.PI).rotateZ(sx > 0 ? -Math.PI / 2 : Math.PI / 2).rotateX(Math.PI / 2);
      accent(up, loop(0.165, 0.062), sx, T(0, 1.4, -0.005, 0.1, 0, 0.07, 1, 1, 0.98), 0.08, 0.018);
      accent(up, loop(0.14, 0.055), sx, T(0, 1.47, 0.0, -0.1, 0, -0.04, 1, 1, 0.98), 0.16, 0.018);
    }
    this.put('upper', this.upper, up.build());

    // --- Riss-Kern: schwebt am Rücken – Portalscheibe, zwei Ringe mit Zeichen, Kristall in der Mitte ---
    const co = new SkinBuilder();
    solid(co, cyl(0.15, 0.15, 0.02, 20).rotateX(Math.PI / 2), C.void, tf(0, 0, -0.012));
    for (const sx of [-1, 1]) two(co, () => new THREE.TorusGeometry(0.158, 0.028, 7, 12, Math.PI).rotateZ(sx > 0 ? -Math.PI / 2 : Math.PI / 2), sx, tf(0, 0, 0), false, { outline: 0.016 });
    for (let i = 0; i < 3; i++) other(co, () => new THREE.TorusGeometry(0.102, 0.017, 5, 8, 1.35), tf(0, 0, 0.012, 0, 0, (i / 3) * Math.PI * 2), 1.2);
    for (let i = 0; i < 6; i++) other(co, () => box(0.014, 0.04, 0.02), tf(Math.cos(i * 1.0472) * 0.158, Math.sin(i * 1.0472) * 0.158, 0.026, 0, 0, i * 1.0472 + Math.PI / 2), 1);
    solid(co, new THREE.OctahedronGeometry(0.05).scale(1, 1.4, 0.8), 0xffffff, tf(0, 0, 0.03), { glow: 1.1 });
    this.put('core', this.core, co.build());

    // --- Schöße: zwei kurze Stoffbahnen hinten am Bund, darunter blitzt die Gegenfarbe ---
    const cp = new SkinBuilder();
    for (const sx of [-1, 1]) {
      const rows: [number, number, number, number, number][] = [[0, 0.012, 0.19, 0.03, -0.03], [0.14, 0.02, 0.215, 0.025, -0.035], [0.28, 0.04, 0.215, 0.012, -0.02], [0.4, 0.09, 0.19, 0, 0]];
      two(cp, () => cloth(rows.map(([z, a, b, y0, y1]) => [z, a * sx, b * sx, y0, y1])), sx, tf(0, 0, 0), true, { sway: 1.5, outline: 0.016 });
      accent(cp, () => cloth([[0.26, 0.03 * sx, 0.055 * sx, 0.012, 0.01], [0.41, 0.08 * sx, 0.2 * sx, 0.001, 0.001], [0.435, 0.095 * sx, 0.2 * sx, 0.001, 0.001]], 0.027), sx, tf(0, 0, 0), 0.8, 0, 1.5);
    }
    this.put('cape', this.cape, cp.build());
    // Schalenden: zwei verschieden lange Bänder mit Kristall am Ende
    const sc = new SkinBuilder();
    // Beide wehen zur linken Seite, damit der Riss-Kern frei bleibt
    const scarfX = (u: number, sx: number): number => (sx < 0 ? -0.06 - 0.34 * u : -0.02 - 0.16 * u) + 0.03 * Math.sin(u * 5 + sx);
    for (const sx of [-1, 1]) {
      const L = sx < 0 ? 0.92 : 0.7;
      const rows: [number, number, number, number, number][] = Array.from({ length: 7 }, (_, i) => {
        const u = i / 6;
        const w = 0.04 + 0.022 * u;
        const x = scarfX(u, sx);
        return [u * L, x - w * sx, x + w * sx, 0.03 * Math.sin(u * 4), 0.03 * Math.sin(u * 4 + 0.5)];
      });
      accent(sc, () => cloth(rows, 0.016), sx, tf(0, 0, 0), 0.18, 0.015, 1);
      for (const u of [0.72, 0.86]) two(sc, () => box(0.12, 0.04, 0.035), sx, tf(scarfX(u, sx), 0.03 * Math.sin(u * 4 + 0.25), u * L), false, { sway: 1 });
    }
    this.put('scarf', this.scarf, sc.build());

    // --- Kopf: Kapuze in zwei Hälften, im Ausschnitt ein Portal voller Sterne ---
    const hd = new SkinBuilder();
    const HY = 1.7;
    const H = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => tf(x, y - NECK, z, rx, ry, rz, sx, sy, sz);
    const hood: [number, number][] = [[0.13, -0.255], [0.24, -0.2], [0.295, -0.06], [0.297, 0.08], [0.24, 0.205], [0.12, 0.275], [0.001, 0.295]];
    for (const sx of [-1, 1]) {
      two(hd, () => half(hood, sx, 9), sx, H(0, HY, 0.0));
      // Saum der Kapuze: heller Wulst außen, Portalrand innen
      two(hd, () => new THREE.TorusGeometry(0.248, 0.036, 6, 12, Math.PI).rotateZ(sx > 0 ? -Math.PI / 2 : Math.PI / 2), sx, H(0, HY - 0.015, -0.175, 0.06, 0, 0, 1, 0.95, 1), true, { outline: 0.016 });
      accent(hd, () => new THREE.TorusGeometry(0.217, 0.024, 6, 14, Math.PI).rotateZ(sx > 0 ? -Math.PI / 2 : Math.PI / 2), sx, H(0, HY - 0.015, -0.205, 0.06, 0, 0, 1, 0.95, 1), 0.8);
      // Leuchtzeichen seitlich an der Kapuze
      for (let i = 0; i < 3; i++) other(hd, () => new THREE.OctahedronGeometry(0.026 - i * 0.004).scale(0.6, 1.5, 1), H(sx * 0.292, HY + 0.02 - i * 0.075, 0.03 + i * 0.035), 1.1);
    }
    solid(hd, sph(0.222, 16, 10), C.void, H(0, HY - 0.015, -0.208, 0.06, 0, 0, 1, 0.95, 0.62));
    // Sterne im Gesicht
    for (const [a, r, k, c] of [[0.5, 0.17, 1, C.cyan], [1.2, 0.13, 0.7, 0xffffff], [2.1, 0.17, 0.8, C.orange], [3.5, 0.18, 0.7, 0xffffff], [4.1, 0.13, 1, C.orange], [4.75, 0.17, 0.6, 0xffffff], [5.5, 0.16, 0.9, C.cyan]] as const) {
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.95;
      solid(hd, new THREE.OctahedronGeometry(0.0095 * k), c, H(x, HY - 0.015 + y, -0.21 - 0.14 * Math.sqrt(Math.max(0, 1 - (r / 0.222) ** 2))), { glow: 1.3 });
    }
    // Riss-Naht über Scheitel und Hinterkopf
    for (let i = 0; i < 8; i++) {
      const a = -0.5 + i * 0.34;
      other(hd, () => box(0.026, 0.115, 0.028), H((i % 2 ? 1 : -1) * 0.014, HY + Math.cos(a) * 0.3, Math.sin(a) * 0.3, a + Math.PI / 2, 0, 0).multiply(tf(0, 0, 0, 0, 0, i % 2 ? 0.48 : -0.48)), 1.15);
    }
    // Stirnkristall
    other(hd, () => new THREE.OctahedronGeometry(0.04).scale(0.8, 1.4, 0.7), H(0, HY + 0.235, -0.225, -0.35, 0, 0), 1.3);
    this.put('head', this.head, hd.build());
    // Augen: je Ausdruck eine Geometrie
    const oldFaces = this.faces;
    this.faces = FACES.map((f) => eyeGeo(f, S));
    this.eyes = this.put('eyes', this.head, this.faces[0]);
    for (const g of oldFaces) g.dispose();
    this.eyes.position.set(0, HY - 0.01 - NECK, -0.342);
    // Kapuzenzipfel: lang, geringelt, biegen sich nach hinten; an der Spitze schwebt ein Kristall
    for (const sx of [-1, 1]) {
      const tl = new SkinBuilder();
      const pt: [number, number, number, number][] = [[0, -0.02, -0.06, 0.13], [sx * 0.02, 0.035, 0.08, 0.122], [sx * 0.045, 0.07, 0.21, 0.108], [sx * 0.085, 0.075, 0.35, 0.09], [sx * 0.13, 0.045, 0.48, 0.073], [sx * 0.18, -0.02, 0.6, 0.056], [sx * 0.22, -0.11, 0.7, 0.04], [sx * 0.245, -0.22, 0.77, 0.022]];
      for (let i = 0; i < 6; i += 2) two(tl, () => taper([pt[i], pt[i + 1], pt[i + 2]]), sx, tf(0, 0, 0), i === 2, { sway: 1 });
      two(tl, () => taper([pt[6], pt[7]]), sx, tf(0, 0, 0), true, { sway: 1 });
      for (const i of [2, 4]) accent(tl, () => new THREE.TorusGeometry(pt[i][3] + 0.004, 0.016, 5, 11), sx, tf(pt[i][0], pt[i][1], pt[i][2], i * 0.09, 0, 0), 0.8, 0, 1);
      accent(tl, () => new THREE.OctahedronGeometry(0.085), sx, tf(sx * 0.255, -0.335, 0.81, 0, 0, 0, 0.85, 1.35, 0.85), 1.2, 0.016, 1);
      const g = this.tails[sx < 0 ? 0 : 1];
      this.put(`tail${sx}`, g, tl.build());
      g.visible = look.hood === 'tails';
    }
    const hat = new SkinBuilder();
    this.buildHat(hat, look.hood, S, HY - NECK, two, accent, solid);
    // Auch ohne Schmuck angelegt: der Aufbau der Figur bleibt immer gleich
    this.put('hat', this.head, hat.vertexCount ? hat.build() : new THREE.BufferGeometry()).visible = look.hood !== 'tails';

    // --- Arme: gesteppte Ärmel, Leuchtbündchen, Handschuhe mit Fingern und Leuchtzeichen ---
    for (const sx of [-1, 1]) {
      const ua = new SkinBuilder();
      two(ua, () => new THREE.LatheGeometry([[0.001, -0.29], [0.07, -0.27], [0.1, -0.21], [0.098, -0.15], [0.08, -0.13], [0.108, -0.08], [0.108, -0.01], [0.07, 0.05], [0.001, 0.07]].map(([r, y]) => new THREE.Vector2(r, y)), 9), sx, tf(0, 0, 0));
      const fa = new SkinBuilder();
      two(fa, () => new THREE.LatheGeometry([[0.001, -0.21], [0.085, -0.205], [0.112, -0.17], [0.112, -0.12], [0.088, -0.095], [0.1, -0.05], [0.088, 0.02], [0.001, 0.06]].map(([r, y]) => new THREE.Vector2(r, y)), 9), sx, tf(0, 0, 0));
      accent(fa, () => cyl(0.1, 0.104, 0.045, 11), sx, tf(0, -0.215, 0), 0.75, 0.012);
      solid(fa, sph(0.085, 9, 7), S.glove, tf(0, -0.3, 0, 0, 0, 0, 0.75, 1, 1), { outline: 0.016 });
      for (let i = 0; i < 3; i++) solid(fa, cap(0.028, 0.055), S.glove, tf(-sx * 0.012, -0.39 + Math.abs(i - 1) * 0.01, -0.05 + i * 0.05, (i - 1) * -0.16, 0, -sx * 0.22), { outline: 0.013 });
      solid(fa, cap(0.028, 0.04), S.glove, tf(-sx * 0.03, -0.31, -0.095, 0.75, 0, 0), { outline: 0.013 });
      for (let i = 0; i < 3; i++) solid(fa, sph(0.021, 6, 5), S.gloveLight, tf(sx * 0.044, -0.355, -0.05 + i * 0.05));
      accent(fa, () => new THREE.OctahedronGeometry(0.036).scale(0.5, 1.3, 1), sx, tf(sx * 0.063, -0.295, 0), 1.4);
      const i = sx < 0 ? 0 : 1;
      this.put(`arm${sx}`, this.arms[i], ua.build());
      this.put(`fore${sx}`, this.fore[i], fa.build());
    }

    // --- Splitter kreisen um ihn: Bruchstücke der Welten; beim Angriff sausen sie los ---
    const sp = new SkinBuilder();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const r = 0.6 + (i % 2) * 0.1;
      const k = 0.8 + ((i * 7) % 5) * 0.13;
      const m = tf(Math.cos(a) * r, ((i * 3) % 5) * 0.09 - 0.18, Math.sin(a) * r, i, a, 0.4);
      const geo = (): THREE.BufferGeometry => new THREE.OctahedronGeometry(0.044 * k).scale(0.75, 1.7, 0.75);
      if (i % 2) other(sp, geo, m, 1.3);
      else accent(sp, geo, i ? 1 : -1, m, 1.1, 0.01);
    }
    this.put('orbit', this.orbit, sp.build());
  }

  /** Kopfschmuck statt der Kapuzenzipfel (y = Mitte der Kapuze über dem Nacken). */
  private buildHat(b: SkinBuilder, hood: HoodId, S: SuitDef, y: number, two: TwoFn, accent: AccentFn, solid: SolidFn): void {
    for (const sx of [-1, 1]) {
      if (hood === 'cat') {
        two(b, () => new THREE.ConeGeometry(0.135, 0.27, 7).scale(1, 1, 0.6), sx, tf(sx * 0.185, y + 0.3, 0, 0.05, 0, -sx * 0.36));
        accent(b, () => new THREE.ConeGeometry(0.078, 0.17, 5).scale(1, 1, 0.5), sx, tf(sx * 0.187, y + 0.285, -0.052, 0.05, 0, -sx * 0.36), 0.8);
      } else if (hood === 'bunny') {
        // Ein Ohr steht, eins knickt
        two(b, () => new THREE.CapsuleGeometry(0.072, 0.3, 4, 9).scale(1, 1, 0.6), sx, tf(sx * 0.135, y + 0.42, 0.02, 0.12, 0, -sx * 0.16));
        accent(b, () => new THREE.CapsuleGeometry(0.036, 0.23, 3, 7).scale(1, 1, 0.5), sx, tf(sx * 0.135, y + 0.42, -0.028, 0.12, 0, -sx * 0.16), 0.7);
        if (sx > 0) {
          two(b, () => new THREE.CapsuleGeometry(0.07, 0.16, 4, 9).scale(1, 1, 0.6), sx, tf(0.29, y + 0.56, 0.05, 0.12, 0, -1.9));
          accent(b, () => new THREE.CapsuleGeometry(0.035, 0.12, 3, 7).scale(1, 1, 0.5), sx, tf(0.29, y + 0.56, 0.0, 0.12, 0, -1.9), 0.7);
        } else {
          two(b, () => new THREE.CapsuleGeometry(0.066, 0.16, 4, 9).scale(1, 1, 0.6), sx, tf(-0.205, y + 0.68, 0.06, 0.12, 0, 0.16));
          accent(b, () => new THREE.CapsuleGeometry(0.034, 0.14, 3, 7).scale(1, 1, 0.5), sx, tf(-0.205, y + 0.67, 0.012, 0.12, 0, 0.16), 0.7);
        }
      } else if (hood === 'horns') {
        const pts: P3[] = [[0.17, 0.2, -0.02], [0.27, 0.29, -0.03], [0.33, 0.4, -0.04], [0.33, 0.51, -0.06], [0.285, 0.6, -0.09]];
        const r = [0.085, 0.072, 0.055, 0.036, 0.012];
        const at = (i: number): P3 => [pts[i][0] * sx, y + pts[i][1], pts[i][2]];
        for (let i = 0; i < 4; i++) {
          if (i < 2) solid(b, limb(at(i), at(i + 1), r[i], r[i + 1], 8), S.darkShade, tf(0, 0, 0), { outline: 0.016 });
          else accent(b, () => limb(at(i), at(i + 1), r[i], r[i + 1], 8), sx, tf(0, 0, 0), 0.9, 0.016);
        }
      } else if (hood === 'phones') {
        // Kopfhörer: Leuchtbügel über der Kapuze, dicke Muscheln mit Ring
        const half = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.rotateZ(sx > 0 ? 0 : Math.PI / 2);
        two(b, () => half(new THREE.TorusGeometry(0.345, 0.045, 7, 11, Math.PI / 2)), sx, tf(0, y, 0.02), false, { outline: 0.016 });
        accent(b, () => half(new THREE.TorusGeometry(0.39, 0.014, 5, 11, Math.PI / 2)), sx, tf(0, y, 0.02), 1);
        two(b, () => cyl(0.13, 0.15, 0.13, 14).rotateZ(sx * -Math.PI / 2), sx, tf(sx * 0.355, y - 0.03, 0), false, { outline: 0.02 });
        accent(b, () => new THREE.TorusGeometry(0.142, 0.024, 6, 18).rotateY(Math.PI / 2), sx, tf(sx * 0.375, y - 0.03, 0), 1.1);
        solid(b, cyl(0.075, 0.075, 0.03, 12).rotateZ(Math.PI / 2), S.darkShade, tf(sx * 0.425, y - 0.03, 0));
      }
    }
    if (hood === 'crown') {
      // Krone schwebt leicht schief über der Kapuze
      const m = (g: THREE.Matrix4): THREE.Matrix4 => tf(0.02, y + 0.35, 0.0, 0.08, 0, -0.14).multiply(g);
      const gold = 0xffc628;
      solid(b, cyl(0.195, 0.175, 0.085, 14), gold, m(tf(0, 0, 0)), { outline: 0.018, glow: 0.12 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const x = Math.sin(a) * 0.172;
        const z = Math.cos(a) * 0.172;
        solid(b, new THREE.ConeGeometry(0.066, 0.16, 5), gold, m(tf(x, 0.105, z)), { outline: 0.014, glow: 0.12 });
        solid(b, new THREE.OctahedronGeometry(0.032), i % 2 ? S.glowA : S.glowB, m(tf(x * 1.06, 0.2, z * 1.06)), { glow: 1.3 });
      }
    }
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

  /** Easter Egg: Dickkopf an/aus. */
  bigHead(on: boolean): void {
    this.head.scale.setScalar(on ? TUNING.eggs.bigHead : 1);
  }

  /** Gesichtsausdruck für ein paar Sekunden. */
  emote(face: Face, seconds: number): void {
    this.mood = face;
    this.moodT = seconds;
  }

  /** Konterangriff ausführen: Ausholen, Loslassen (Rückgabe: Sekunden bis dahin), Nachschwingen. */
  cast(kind: CastKind): number {
    this.castKind = kind;
    this.castT = 0;
    this.castHand ^= 1;
    return CAST[kind].release;
  }

  get casting(): boolean {
    return this.castT >= 0;
  }

  /** Weltlage der angreifenden Hand (bei beidhändigen Angriffen die Mitte davor). */
  handWorld(out: THREE.Vector3): THREE.Vector3 {
    const both = this.castKind === 'swarm' || this.castKind === 'beam';
    this.fore[this.castHand].localToWorld(out.set(0, -0.42, 0));
    if (both) out.add(this.fore[this.castHand ^ 1].localToWorld(this.tmp.set(0, -0.42, 0))).multiplyScalar(0.5);
    return out;
  }

  /** Bewegung des Angriffs: füllt castArm, dreht Oberkörper und Figur. Gibt zurück, wie stark der Angriff die Haltung bestimmt (0..1). */
  private updateCast(dt: number): number {
    if (this.castT < 0) {
      this.rider.rotation.y = STANCE;
      this.pop = 0;
      return 0;
    }
    this.castT += dt;
    const K = CAST[this.castKind];
    const t = this.castT;
    if (t >= K.total) {
      this.castT = -1;
      this.rider.rotation.y = STANCE;
      return 0;
    }
    const w = Math.min(1, t / 0.06) * Math.min(1, (K.total - t) / 0.18);
    // 0 = ausgeholt, 1 = losgelassen
    const go = Math.min(1, Math.max(0, (t - K.release + 0.07) / 0.09));
    const hit = go * go * (3 - 2 * go);
    const pull = Math.min(1, t / Math.max(0.01, K.release - 0.07));
    const a = this.castArm;
    const h = this.castHand;
    const sx = h ? 1 : -1;
    /** Arm i: [Abspreizen, Vor/Zurück, Ellbogen]. */
    const arm = (i: number, out: number, fwd: number, elb: number): void => {
      a[i * 3] = (i ? 1 : -1) * out;
      a[i * 3 + 1] = fwd;
      a[i * 3 + 2] = elb;
    };
    const mix = (x: number, y: number): number => x + (y - x) * hit;
    let yaw = 0;
    let pitch = 0;
    let spin = 0;
    switch (this.castKind) {
      case 'spear':
        // Speerwerfer: Hand weit hinter den Kopf, anderer Arm zielt, dann peitscht der Körper nach vorn
        arm(h, mix(0.35, 0.1), mix(3.5, 1.35), mix(0.7, 0.05));
        arm(h ^ 1, mix(0.15, 0.7), mix(1.6, -0.7), mix(0.1, 0.6));
        yaw = sx * mix(-0.85 * pull, 0.75);
        pitch = mix(0.3 * pull, -0.4);
        break;
      case 'blade':
        // Wirbel um die eigene Achse, Arme weit, die Klinge löst sich vorn
        arm(0, 1.45, 0.25, 0.1);
        arm(1, 1.45, 0.25, 0.1);
        spin = -sx * Math.PI * 2 * smoothstep(Math.min(1, t / (K.total - 0.1)));
        pitch = -0.12;
        break;
      case 'swarm':
        // Arme hoch, Splitter sammeln, dann beide Hände nach vorn stoßen
        arm(0, mix(0.9, 0.12), mix(2.7, 1.5), mix(0.3, 0.05));
        arm(1, mix(0.9, 0.12), mix(2.7, 1.5), mix(0.3, 0.05));
        pitch = mix(0.35 * pull, -0.35);
        break;
      case 'fist':
        // Aufwärtshaken: tief ausholen, dann reißt der ganze Körper die Faust hoch
        arm(h, mix(0.35, 0.12), mix(-0.9, 2.95), mix(1.5, 0.15));
        arm(h ^ 1, mix(0.3, 0.25), mix(1.3, -0.6), mix(0.5, 1.6));
        yaw = sx * mix(-1.05 * pull, 1.0);
        pitch = mix(-0.35 * pull, 0.22);
        break;
      case 'beam':
        // Kraft an der Hüfte ballen, dann beide Hände vor und gegenhalten
        arm(0, mix(-0.25, 0.02), mix(h ? 0.5 : -0.75, 1.55), mix(1.5, 0.06));
        arm(1, mix(-0.25, 0.02), mix(h ? -0.75 : 0.5, 1.55), mix(1.5, 0.06));
        yaw = sx * mix(-0.9 * pull, 0);
        pitch = mix(-0.3 * pull, 0.12) + Math.sin(this.t * 50) * 0.03 * hit;
        break;
    }
    this.upper.rotation.y += yaw * w;
    this.upper.rotation.x += pitch * w;
    this.head.rotation.y -= yaw * w * 0.8;
    this.rider.rotation.y = STANCE + spin;
    // Kurzer Wachstumsschub beim Loslassen – der Angriff kommt sichtbar von ihm
    this.pop = Math.sin(hit * Math.PI * 0.5) * w;
    return w;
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

    const cast = this.updateCast(dt);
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
    if (cast > 0) for (let i = 0; i < 6; i++) g[i] += (this.castArm[i] - g[i]) * cast;
    const ka = cast > 0.05 ? 1 - Math.exp(-34 * dt) : k;
    for (let i = 0; i < 6; i++) n[i] += (g[i] - n[i]) * ka;
    for (let i = 0; i < 2; i++) {
      this.arms[i].rotation.set(n[i * 3 + 1], 0, n[i * 3]);
      this.fore[i].rotation.set(n[i * 3 + 2], 0, 0);
    }
    this.rider.position.y = 0.05 + this.pop * 0.1;
    this.rider.scale.setScalar(1 + this.pop * 0.14);

    // Kapuzenzipfel: hängen im Stand, streichen mit Tempo nach hinten, fliegen im Sprung hoch, schwingen in Kurven nach
    const lift = 0.72 - this.speed01 * 0.3 - boost * 0.5 + air * 0.4 - bounce * 0.12;
    this.tailLift += (lift - this.tailLift) * (1 - Math.exp(-7 * dt));
    for (let i = 0; i < 2; i++) {
      const sx = i === 0 ? -1 : 1;
      this.tails[i].rotation.set(-this.tailLift + Math.sin(t * 5 + i * 1.9) * 0.05, sx * (0.5 - boost * 0.25) + lean * 0.5 - cv * 0.12 * ca, 0, 'YXZ');
    }
    // Schöße und Schal: hängen im Stand, wehen mit Tempo, bauschen sich im Sprung
    const cape = 1.2 - this.speed01 * 0.5 - boost * 0.45 - air * 0.75 + bounce * 0.12 + Math.sin(t * 3.1) * 0.05;
    this.capeLift += (cape - this.capeLift) * (1 - Math.exp(-6 * dt));
    this.cape.rotation.set(this.capeLift - this.upper.rotation.x, lean * 0.3 - cv * 0.08 * ca - this.upper.rotation.y * 0.5, lean * -0.2);
    this.scarf.rotation.set(this.capeLift * 0.6 - 0.28 - this.upper.rotation.x + Math.sin(t * 4.2) * 0.05, -0.3 + lean * 0.55 - cv * 0.16 * ca - this.upper.rotation.y * 0.6, 0);
    // Riss-Kern dreht mit dem Tempo und pulsiert im Takt, beim Angriff glüht er auf
    this.core.rotation.z -= dt * (1.2 + this.speed01 * 2.5 + this.boost * 9 + cast * 16);
    this.core.scale.setScalar(1 + bounce * 0.07 + cast * 0.3);
    this.core.position.z = 0.35 + Math.sin(t * 2.4) * 0.012 + cast * 0.05;
    // Splitter kreisen, im Boost und beim Angriff schneller und enger
    this.orbit.rotation.y += dt * (0.9 + this.boost * 5 + cast * 13);
    this.orbit.rotation.x = Math.sin(t * 0.9) * 0.2;
    this.orbit.position.y = 1.15 - c * 0.16 + Math.sin(t * 1.7) * 0.05;
    this.orbit.scale.setScalar(1 - cast * 0.3);
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 1.6 + ((t * 7.3) % 2.4);
    // Mimik: gesetzter Ausdruck > Angriff/Boost > Alltag; geblinzelt wird nur mit offenen Augen
    this.moodT = Math.max(0, this.moodT - dt);
    const face: Face = this.moodT > 0 ? this.mood : cast > 0.1 || this.boost > 0.5 ? 'fierce' : 'calm';
    this.eyes.geometry = this.faces[FACES.indexOf(face)];
    this.eyes.scale.y = this.blink < 0 && (face === 'calm' || face === 'wide') ? 0.12 : 1;
  }
}
