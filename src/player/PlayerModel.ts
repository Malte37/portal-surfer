// Spielfigur „Split“, der Sternenwanderer: schlanker Reisender zwischen zwei Dimensionen. Linke und rechte Körperhälfte haben
// Gegenfarben und tauschen bei jedem Dimensionssprung (die Welle läuft sichtbar über die Figur). Unter der Mütze mit den zwei
// langen Zipfeln liegt ein halb verschattetes Gesicht mit einem orangen und einem türkisen Auge; auf der Haut leuchten Zeichen,
// Schal und geteilter Umhang wehen im Fahrtwind (auf dem Umhang ein Sternbild), kleine Splitter kreisen um ihn.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { SkinBuilder, skinMaterial, tf } from '../render/skin';

const PIVOT = 0.7;
const OL = 0.024;
/** Hüfte und Nacken (Drehpunkte, Höhe über dem Brett). */
const HIP = 0.95;
const NECK = 1.5;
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
  /** Haut: dämmriges Violett, Haar: Sternensilber. */
  skin: 0xf2c2dc,
  skinDark: 0xc48fc0,
  hair: 0xeaf2ff,
  metal: 0x4a4468,
};

const cap = (r: number, l: number): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, l, 3, 8);
const sph = (r: number, w = 10, h = 8): THREE.BufferGeometry => new THREE.SphereGeometry(r, w, h);
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
const cone4 = (r: number, h: number): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, 4);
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
  /** Mützenzipfel, Umhang und Schalenden (flattern im Shader, Lage je nach Tempo), kreisende Splitter. */
  private readonly tails: THREE.Group[] = [];
  private readonly cape = new THREE.Group();
  private readonly scarf = new THREE.Group();
  private readonly orbit = [new THREE.Group(), new THREE.Group()];
  private capeLift = 0.9;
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
    const other = (b: SkinBuilder, geo: () => THREE.BufferGeometry, m: THREE.Matrix4, glow = 1.2, sway = 0): void => {
      for (const dim of [0, 1] as const) b.add(geo(), { color: dim ? C.orange : C.cyan, dim, glow, sway }, m);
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

    // --- Beine: lang und schlank, Knie leicht gebeugt, gewickelte Stiefel ---
    const legs = new SkinBuilder();
    for (const sx of [-1, 1]) {
      // Breiter Stand; mit der schrägen Hüfte stehen die Füße hintereinander auf dem Brett
      const z = sx < 0 ? -0.02 : 0.04;
      const hip: P3 = [sx * 0.095, 0.93, 0.02];
      const knee: P3 = [sx * 0.25, 0.55, z - 0.13];
      const ankle: P3 = [sx * 0.3, 0.2, z + 0.03];
      two(legs, () => limb(hip, knee, 0.112, 0.08), sx, tf(0, 0, 0));
      two(legs, () => limb(knee, ankle, 0.078, 0.058), sx, tf(0, 0, 0), true);
      // Stiefel: Schaft, schmaler Fuß, Leuchtsohle
      two(legs, () => limb([sx * 0.285, 0.33, z - 0.02], [sx * 0.3, 0.17, z + 0.035], 0.092, 0.078), sx, tf(0, 0, 0));
      two(legs, () => cap(0.078, 0.2).rotateX(Math.PI / 2).scale(1, 0.85, 1), sx, tf(sx * 0.3, 0.125, z - 0.05, 0, -sx * 0.12, 0));
      accent(legs, () => box(0.15, 0.04, 0.36), sx, tf(sx * 0.3, 0.06, z - 0.05, 0, -sx * 0.12, 0), 0.8);
      accent(legs, () => new THREE.TorusGeometry(0.093, 0.016, 5, 12).rotateX(Math.PI / 2), sx, tf(sx * 0.285, 0.34, z - 0.02, 0.15, 0, -sx * 0.05), 0.7);
      // Leuchtzeichen außen am Oberschenkel
      for (let i = 0; i < 3; i++) other(legs, () => new THREE.OctahedronGeometry(0.024).scale(0.5, 1.4, 1), tf(sx * (0.225 + i * 0.03), 0.83 - i * 0.085, 0.0 - i * 0.03, 0, 0, sx * 0.4), 1.2);
    }
    this.legs = new THREE.Mesh(legs.build(), mat);
    this.rider.add(this.legs);

    // --- Oberkörper: tailliertes Reisegewand, Gürtel, geteilte Schöße, Schal ---
    const up = new SkinBuilder();
    const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => tf(x, y - HIP, z, rx, ry, rz, sx, sy, sz);
    const torso: [number, number][] = [[0.12, -0.1], [0.172, -0.04], [0.15, 0.08], [0.137, 0.16], [0.17, 0.29], [0.2, 0.39], [0.185, 0.47], [0.12, 0.53], [0.066, 0.56]];
    for (const sx of [-1, 1]) {
      two(up, () => half(torso, sx, 9), sx, T(0, 0.95, 0.02, -0.06, 0, 0, 1, 1, 0.76));
      // Schöße: außen länger, schwingen leicht aus
      two(up, () => half([[0.2, -0.25], [0.228, -0.24], [0.188, -0.08], [0.15, 0.03]], sx, 8), sx, T(0, 0.98, 0.03, -0.04, 0, sx * 0.05, 1, 1, 0.86), true);
      accent(up, () => half([[0.205, -0.264], [0.236, -0.255], [0.238, -0.236], [0.22, -0.215]], sx, 8), sx, T(0, 0.98, 0.03, -0.04, 0, sx * 0.05, 1, 1, 0.86), 0.6);
      // Gürtel
      accent(up, () => half([[0.14, -0.026], [0.158, -0.022], [0.158, 0.022], [0.14, 0.026]], sx, 9), sx, T(0, 1.06, 0.022, -0.06, 0, 0, 1, 1, 0.8), 0.35, 0.012);
      // Schultern unter dem Umhang
      two(up, () => sph(0.088, 9, 7), sx, T(sx * 0.2, 1.41, 0.02, 0, 0, sx * 0.3, 1.1, 0.85, 1));
      // Leuchtlinie von der Schulter zum Gürtel
      for (let i = 0; i < 4; i++) other(up, () => box(0.018, 0.075, 0.018), T(sx * (0.115 - i * 0.017), 1.37 - i * 0.075, -0.115 - (i === 0 ? 0 : 0.012) + i * 0.012, 0, 0, sx * 0.25), 1);
    }
    other(up, () => new THREE.OctahedronGeometry(0.045).scale(1, 1.3, 0.6), T(0, 1.06, -0.115), 1.3);
    // Schal: zwei Windungen um den Hals
    accent(up, () => new THREE.TorusGeometry(0.115, 0.052, 7, 9, Math.PI).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2), 1, T(0, 1.5, 0.0, -0.12, 0, 0, 1, 1, 0.95), 0.12, 0.018);
    accent(up, () => new THREE.TorusGeometry(0.115, 0.052, 7, 9, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), -1, T(0, 1.5, 0.0, -0.12, 0, 0, 1, 1, 0.95), 0.12, 0.018);
    accent(up, () => new THREE.TorusGeometry(0.135, 0.045, 7, 9, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), -1, T(0, 1.445, 0.0, 0.1, 0, 0.08, 1, 1, 0.95), 0.05, 0.018);
    accent(up, () => new THREE.TorusGeometry(0.135, 0.045, 7, 9, Math.PI).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2), 1, T(0, 1.445, 0.0, 0.1, 0, 0.08, 1, 1, 0.95), 0.05, 0.018);
    this.upper.position.y = HIP;
    this.upper.add(new THREE.Mesh(up.build(), mat));
    this.rider.add(this.upper);

    // --- Umhang: zwei Bahnen in den Gegenfarben, dazwischen offen; oben leuchtet ein Sternbild ---
    const cp = new SkinBuilder();
    for (const sx of [-1, 1]) {
      const rows: [number, number, number, number, number][] = [[0, 0.0, 0.17, 0.045, 0.0], [0.14, 0.004, 0.225, 0.05, -0.02], [0.32, 0.012, 0.255, 0.03, -0.035], [0.52, 0.028, 0.275, 0.005, -0.03], [0.7, 0.06, 0.275, 0, -0.015], [0.86, 0.13, 0.255, 0, 0]];
      two(cp, () => cloth(rows.map(([z, a, b, y0, y1]) => [z, a * sx, b * sx, y0, y1])), sx, tf(0, 0, 0), false, { sway: 1, outline: 0.02 });
      // Saum leuchtet
      accent(cp, () => cloth([[0.5, 0.262 * sx, 0.288 * sx, -0.026, -0.026], [0.7, 0.262 * sx, 0.29 * sx, -0.013, -0.013], [0.9, 0.235 * sx, 0.268 * sx, 0.002, 0.002]], 0.028), sx, tf(0, 0, 0), 0.9, 0, 1);
      accent(cp, () => cloth([[0.7, 0.048 * sx, 0.074 * sx, 0.002, 0.002], [0.87, 0.115 * sx, 0.25 * sx, 0.002, 0.002], [0.9, 0.15 * sx, 0.262 * sx, 0.002, 0.002]], 0.027), sx, tf(0, 0, 0), 0.9, 0, 1);
    }
    // Sternbild: ein Tor aus Sternen, verbunden durch feine Linien
    const stars: [number, number, number][] = [[0, 0.11, 1.5], [-0.12, 0.24, 1], [0.12, 0.24, 1], [-0.15, 0.43, 1.15], [0.15, 0.43, 1.15], [-0.075, 0.57, 0.8], [0.085, 0.6, 0.8]];
    const capeY = (x: number, z: number): number => (z < 0.2 ? 0.07 : 0.045) - Math.abs(x) * 0.28;
    for (const [x, z, k] of stars) other(cp, () => new THREE.OctahedronGeometry(0.03 * k).scale(1, 0.55, 1.25), tf(x, capeY(x, z) + 0.01, z), 1.4, 1);
    for (const [a, b] of [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6]] as const) {
      const [x0, z0] = stars[a];
      const [x1, z1] = stars[b];
      const l = Math.hypot(x1 - x0, z1 - z0);
      other(cp, () => box(0.013, 0.012, l), tf((x0 + x1) / 2, (capeY(x0, z0) + capeY(x1, z1)) / 2 + 0.008, (z0 + z1) / 2, 0, Math.atan2(x1 - x0, z1 - z0), 0), 0.8, 1);
    }
    this.cape.position.set(0, 1.455 - HIP, 0.12);
    this.cape.add(new THREE.Mesh(cp.build(), mat));
    this.upper.add(this.cape);
    // Schalenden: zwei schmale lange Bänder
    const sc = new SkinBuilder();
    for (const sx of [-1, 1]) {
      const L = sx < 0 ? 1.12 : 0.92;
      const rows: [number, number, number, number, number][] = Array.from({ length: 7 }, (_, i) => {
        const u = i / 6;
        const w = 0.03 + 0.014 * u;
        const x = sx * (0.03 + 0.2 * u + 0.03 * Math.sin(u * 5));
        return [u * L, x - w * sx, x + w * sx, 0.03 * Math.sin(u * 4), 0.03 * Math.sin(u * 4 + 0.5)];
      });
      accent(sc, () => cloth(rows, 0.014), sx, tf(0, 0, 0), 0.22, 0.014, 0.9);
      two(sc, () => new THREE.OctahedronGeometry(0.05).scale(0.8, 0.6, 1.5), sx, tf(sx * 0.2, 0, L + 0.05), false, { sway: 0.9, glow: 0.3 });
    }
    this.scarf.position.set(-0.03, 1.52 - HIP, 0.13);
    this.scarf.add(new THREE.Mesh(sc.build(), mat));
    this.upper.add(this.scarf);

    // --- Kopf: Gesicht im Schatten der Mütze, silberne Strähnen, leuchtende Zeichen ---
    const hd = new SkinBuilder();
    const H = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => tf(x, y - NECK, z, rx, ry, rz, sx, sy, sz);
    solid(hd, cyl(0.055, 0.065, 0.14, 8), C.skinDark, H(0, 1.53, 0.0));
    // Schädel und schmales Kinn, Nase, Mund, Ohren
    solid(hd, sph(0.165, 14, 10), C.skin, H(0, 1.71, -0.01, 0, 0, 0, 0.94, 1.08, 1), { outline: 0.016 });
    solid(hd, sph(0.105, 10, 8), C.skin, H(0, 1.615, -0.065, 0.25, 0, 0, 0.92, 0.85, 0.95), { outline: 0.014 });
    solid(hd, cone4(0.02, 0.055), C.skin, H(0, 1.665, -0.172, -0.35, 0, 0));
    solid(hd, box(0.046, 0.008, 0.012), 0x5a2f7a, H(0.004, 1.603, -0.161, 0, 0, 0.09));
    // Schatten der Mütze über der Augenpartie
    solid(hd, sph(0.17, 14, 6), 0x4a2a78, H(0, 1.75, -0.014, 0, 0, 0, 0.95, 0.44, 0.99));
    // Zeichen auf Wangen, Stirn und Kinn
    for (const sx of [-1, 1]) {
      accent(hd, () => box(0.013, 0.05, 0.01), sx, H(sx * 0.092, 1.648, -0.133, 0, sx * -0.6, sx * 0.35), 1.3);
      accent(hd, () => box(0.011, 0.034, 0.01), sx, H(sx * 0.116, 1.655, -0.112, 0, sx * -0.8, sx * 0.35), 1.3);
    }
    other(hd, () => new THREE.OctahedronGeometry(0.014), H(0, 1.565, -0.158), 1.3);
    // Haarsträhnen fallen seitlich aus der Mütze
    for (const [x, y, z, l, r] of [[-0.145, 1.69, -0.095, 0.2, 0.16], [0.15, 1.7, -0.09, 0.15, -0.2], [-0.075, 1.775, -0.165, 0.11, 0.5], [0.04, 1.78, -0.172, 0.085, -0.35]] as const)
      solid(hd, new THREE.ConeGeometry(0.026, l, 5), C.hair, H(x, y - l * 0.3, z, Math.PI, 0, r), { glow: 0.25, outline: 0.01 });
    // Hinterkopf: kurzes Haar schaut unter der Mütze hervor
    solid(hd, sph(0.172, 12, 8), C.hair, H(0, 1.7, 0.035, 0, 0, 0, 1, 1, 0.95), { outline: 0.014, glow: 0.12 });
    for (const [x, l, r] of [[-0.1, 0.13, 0.25], [-0.03, 0.17, 0.08], [0.045, 0.15, -0.1], [0.11, 0.12, -0.3]] as const) solid(hd, new THREE.ConeGeometry(0.05, l, 5), C.hair, H(x, 1.57, 0.12 - Math.abs(x) * 0.4, Math.PI - 0.35, 0, r), { glow: 0.12, outline: 0.012 });
    // Mütze: sitzt auf dem Hinterkopf, vorn umgeschlagener Rand
    const hood: [number, number][] = [[0.19, -0.04], [0.213, 0.0], [0.207, 0.08], [0.168, 0.16], [0.09, 0.21], [0.001, 0.222]];
    for (const sx of [-1, 1]) {
      two(hd, () => half(hood, sx, 9), sx, H(0, 1.77, 0.03, 0.5, 0, 0, 1, 1, 1.02));
      accent(hd, () => half([[0.196, -0.035], [0.226, -0.028], [0.23, 0.02], [0.205, 0.035]], sx, 10), sx, H(0, 1.768, 0.026, 0.5, 0, 0, 1, 1, 1.02), 0.22, 0.014);
    }
    // Riss-Naht über Scheitel und Hinterkopf
    for (let i = 0; i < 6; i++) {
      const a = 0.1 + i * 0.36;
      other(hd, () => box(0.02, 0.085, 0.02), H((i % 2 ? 1 : -1) * 0.01, 1.755 + Math.cos(a) * 0.222, 0.03 + Math.sin(a) * 0.222, a + Math.PI / 2, 0, 0).multiply(tf(0, 0, 0, 0, 0, i % 2 ? 0.45 : -0.45)), 1.1);
    }
    this.head.position.set(0, NECK - HIP, 0.0);
    this.head.add(new THREE.Mesh(hd.build(), mat));
    // Augen: schmal, leicht schräg
    const ey = new SkinBuilder();
    for (const sx of [-1, 1]) {
      solid(ey, sph(0.036, 10, 8), sx < 0 ? C.orange : C.cyan, tf(sx * 0.068, 0, 0, 0, 0, sx * 0.24, 1.2, 0.6, 0.45), { glow: 1.5 });
      solid(ey, sph(0.01, 6, 5), 0xffffff, tf(sx * 0.068 + 0.008, 0.005, -0.014), { glow: 1.6 });
    }
    this.eyes = new THREE.Mesh(ey.build(), mat);
    this.eyes.position.set(0, 1.712 - NECK, -0.168);
    this.head.add(this.eyes);
    // Mützenzipfel: wachsen seitlich heraus, lang und schlank, Spitze leuchtet
    for (const sx of [-1, 1]) {
      const tl = new SkinBuilder();
      two(tl, () => taper([[0, -0.02, -0.07, 0.108], [sx * 0.02, 0.03, 0.08, 0.1], [sx * 0.05, 0.07, 0.24, 0.086]]), sx, tf(0, 0, 0), false, { sway: 0.9 });
      two(tl, () => taper([[sx * 0.05, 0.07, 0.24, 0.086], [sx * 0.1, 0.07, 0.42, 0.07], [sx * 0.15, 0.02, 0.58, 0.056]]), sx, tf(0, 0, 0), true, { sway: 0.9 });
      two(tl, () => taper([[sx * 0.15, 0.02, 0.58, 0.056], [sx * 0.2, -0.07, 0.72, 0.042], [sx * 0.23, -0.19, 0.83, 0.026]]), sx, tf(0, 0, 0), false, { sway: 0.9 });
      for (const [q, r] of [[0.24, 0.092], [0.58, 0.062]] as const) accent(tl, () => new THREE.TorusGeometry(r, 0.013, 5, 10), sx, tf(sx * (q < 0.4 ? 0.05 : 0.15), q < 0.4 ? 0.07 : 0.02, q, 0.1, 0, 0), 0.8, 0, 0.9);
      accent(tl, () => new THREE.OctahedronGeometry(0.075), sx, tf(sx * 0.24, -0.27, 0.87, 0, 0, 0, 0.8, 1.35, 0.8), 1.2, 0.014, 0.9);
      const g = new THREE.Group();
      g.position.set(sx * 0.12, 1.9 - NECK, 0.03);
      g.add(new THREE.Mesh(tl.build(), mat));
      this.head.add(g);
      this.tails.push(g);
    }
    this.upper.add(this.head);

    // --- Arme: schmale Ärmel, gewickelte Unterarme mit Leuchtzeichen, bloße Hände ---
    for (const sx of [-1, 1]) {
      const ua = new SkinBuilder();
      two(ua, () => limb([0, 0, 0], [0, -0.26, 0], 0.074, 0.058), sx, tf(0, 0, 0));
      accent(ua, () => new THREE.TorusGeometry(0.068, 0.014, 5, 12).rotateX(Math.PI / 2), sx, tf(0, -0.13, 0), 0.7);
      const fa = new SkinBuilder();
      two(fa, () => limb([0, 0, 0], [0, -0.21, 0], 0.056, 0.05), sx, tf(0, 0, 0), true);
      for (let i = 0; i < 3; i++) other(fa, () => new THREE.TorusGeometry(0.058 - i * 0.001, 0.008, 4, 10, Math.PI * 1.4).rotateX(Math.PI / 2), tf(0, -0.07 - i * 0.05, 0, 0.18, i * 1.3, 0), 1.1);
      solid(fa, sph(0.055, 9, 7), C.skin, tf(0, -0.275, 0, 0, 0, 0, 0.62, 1, 0.95), { outline: 0.013 });
      for (let i = 0; i < 3; i++) solid(fa, cap(0.016, 0.06), C.skin, tf(0, -0.345 + Math.abs(i - 1) * 0.008, -0.03 + i * 0.03, (i - 1) * -0.14, 0, sx * -0.12), { outline: 0.01 });
      solid(fa, cap(0.016, 0.045), C.skin, tf(-sx * 0.012, -0.285, -0.062, 0.7, 0, 0), { outline: 0.01 });
      // Zeichen auf dem Handrücken
      accent(fa, () => new THREE.OctahedronGeometry(0.02).scale(0.6, 1.3, 1), sx, tf(sx * 0.034, -0.275, 0), 1.4);
      const g = new THREE.Group();
      g.position.set(sx * 0.225, 1.405 - HIP, 0.02);
      g.add(new THREE.Mesh(ua.build(), mat));
      const f = new THREE.Group();
      f.position.set(0, -0.26, 0.0);
      f.add(new THREE.Mesh(fa.build(), mat));
      g.add(f);
      this.upper.add(g);
      this.arms.push(g);
      this.fore.push(f);
    }

    // --- Splitter kreisen um ihn: Bruchstücke der Welten, die er durchquert hat ---
    for (let o = 0; o < 2; o++) {
      const sp = new SkinBuilder();
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + o;
        const r = o ? 0.5 : 0.62;
        const k = 0.8 + ((i * 7 + o * 3) % 5) * 0.12;
        const m = tf(Math.cos(a) * r, (i - 1) * 0.12, Math.sin(a) * r, i, a, 0.4);
        if (i === 1) other(sp, () => new THREE.OctahedronGeometry(0.042 * k).scale(0.75, 1.7, 0.75), m, 1.3);
        else accent(sp, () => new THREE.OctahedronGeometry(0.042 * k).scale(0.75, 1.7, 0.75), i ? 1 : -1, m, 1.1, 0.01);
      }
      const g = this.orbit[o];
      g.position.y = o ? 1.72 : 1.12;
      g.add(new THREE.Mesh(sp.build(), mat));
      this.rider.add(g);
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
    // Umhang und Schal: hängen im Stand, wehen mit Tempo waagerecht, bauschen sich im Sprung
    const cape = 1.12 - this.speed01 * 0.42 - boost * 0.42 - air * 0.5 + bounce * 0.07 + Math.sin(t * 3.1) * 0.04;
    this.capeLift += (cape - this.capeLift) * (1 - Math.exp(-6 * dt));
    this.cape.rotation.set(this.capeLift - this.upper.rotation.x, lean * 0.3 - cv * 0.08 * ca - this.upper.rotation.y * 0.5, lean * -0.2);
    this.scarf.rotation.set(this.capeLift * 0.55 - 0.22 - this.upper.rotation.x + Math.sin(t * 4.2) * 0.05, 0.12 + lean * 0.55 - cv * 0.16 * ca - this.upper.rotation.y * 0.6, 0);
    // Splitter kreisen gegenläufig, im Boost schneller; Augen blinzeln ab und zu
    for (let o = 0; o < 2; o++) {
      const g = this.orbit[o];
      g.rotation.y += dt * (o ? -1 : 1) * (0.9 + o * 0.4 + this.boost * 5);
      g.rotation.x = Math.sin(t * 0.9 + o * 2) * 0.22;
      g.position.y = (o ? 1.72 : 1.12) - c * 0.16 + Math.sin(t * 1.7 + o * 1.4) * 0.05;
    }
    this.blink -= dt;
    if (this.blink < -0.14) this.blink = 1.6 + ((t * 7.3) % 2.4);
    this.eyes.scale.y = this.blink < 0 ? 0.12 : 1;
  }
}
