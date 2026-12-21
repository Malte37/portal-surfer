// Spielfigur: multiversaler Kurier mit zu großem Hoodie, Leuchtbrille, Sneakers und Kuriertasche
// (mit leuchtendem Paket aus einer anderen Dimension). Comic-Stil: Toon-Licht + schwarze Outline.
// Wenige Draw Calls: Körper, zwei Arme, Brett je ein Mesh; Leuchtkante und Flammen eigene Farbe.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { SkinBuilder, skinMaterial, tf } from '../render/skin';

const PIVOT = 0.7;
const OL = 0.022;
/** Hüfte und Nacken (Drehpunkte, Höhe über dem Brett). */
const HIP = 0.84;
const NECK = 1.36;

const C = {
  hoodie: 0xf2b33d,
  hoodieDark: 0xcf8f22,
  pants: 0x3a4c86,
  shoe: 0xf4f1ea,
  sole: 0xff3d9a,
  skin: 0xe8b48a,
  hair: 0x2b1838,
  strap: 0x18141f,
  lens: 0x5ff0ff,
  bag: 0x8c2340,
  parcel: 0xc77dff,
  glove: 0x1d1a26,
  deck: 0x35206a,
  grip: 0x54407e,
  metal: 0x6a6a80,
};

const cap = (r: number, l: number): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, l, 3, 8);
const sph = (r: number, w = 10, h = 8): THREE.BufferGeometry => new THREE.SphereGeometry(r, w, h);
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);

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
  private readonly nozzleLocal = [new THREE.Vector3(-0.14, -0.08, 1.05), new THREE.Vector3(0.14, -0.08, 1.05)];
  private readonly flames: THREE.Mesh[] = [];
  private readonly flameMat: THREE.MeshBasicMaterial;
  private readonly edgeMat: THREE.MeshBasicMaterial;
  private readonly rider = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly fore: THREE.Group[] = [];
  private readonly legs: THREE.Mesh;
  private readonly upper = new THREE.Group();
  private readonly head = new THREE.Group();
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

    // --- Brett ---
    const d = new SkinBuilder();
    d.add(cap(0.32, 1.2), { color: C.deck, outline: 0.025 }, tf(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 0.22));
    d.add(box(0.5, 0.02, 1.3), { color: C.grip }, tf(0, 0.075, 0));
    for (const z of [-0.45, 0, 0.45]) d.add(box(0.52, 0.025, 0.06), { color: 0x7a5cff, glow: 0.4 }, tf(0, 0.08, z));
    for (const x of [-0.14, 0.14]) {
      d.add(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 10), { color: C.metal, outline: 0.015 }, tf(x, -0.08, 0.85, Math.PI / 2, 0, 0));
      d.add(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), { color: 0xffffff, glow: 0.6 }, tf(x, -0.08, 1.0, Math.PI / 2, 0, 0));
    }
    this.deck.add(new THREE.Mesh(d.build(), mat));
    this.edgeMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA });
    const edge = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.22, 4, 12), this.edgeMat);
    edge.rotation.x = Math.PI / 2;
    edge.scale.set(1, 1, 0.08);
    edge.position.y = -0.03;
    this.deck.add(edge);
    this.flameMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA, transparent: true, opacity: 0.9 });
    const flameGeo = new THREE.ConeGeometry(0.09, 0.6, 10, 1, true);
    for (const x of [-0.14, 0.14]) {
      const f = new THREE.Mesh(flameGeo, this.flameMat);
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, -0.08, 1.25);
      this.deck.add(f);
      this.flames.push(f);
    }

    // --- Fahrer: Beine (federn), Oberkörper (Hüfte als Drehpunkt), Kopf, Arme mit Ellbogen ---
    const P = (color: number, glow = 0, outline = OL, sway = 0) => ({ color, glow, outline, sway });
    const legs = new SkinBuilder();
    for (const sx of [-1, 1]) {
      // Lockerer Stand: Füße etwas ausgedreht, vorderer (linker) Fuß leicht vorn
      const x = sx * 0.19;
      const z = sx < 0 ? -0.05 : 0.07;
      const yaw = sx * 0.22;
      legs.add(box(0.2, 0.14, 0.38), P(C.shoe), tf(x, 0.16, z + 0.02, 0, yaw, 0));
      legs.add(box(0.22, 0.05, 0.4), P(C.sole, 0.7, 0), tf(x, 0.085, z + 0.02, 0, yaw, 0));
      legs.add(box(0.21, 0.04, 0.08), P(C.sole, 0.5, 0), tf(x, 0.2, z - 0.17, 0, yaw, 0));
      legs.add(cap(0.085, 0.3), P(C.pants), tf(x, 0.42, z + 0.02, 0.35, 0, -sx * 0.08));
      legs.add(cap(0.105, 0.32), P(C.pants), tf(x - sx * 0.02, 0.72, z, -0.45, 0, sx * 0.06));
      legs.add(box(0.06, 0.12, 0.1), P(0x3a4670, 0, 0), tf(x + sx * 0.1, 0.7, z + 0.02));
    }
    this.legs = new THREE.Mesh(legs.build(), mat);
    this.rider.add(this.legs);

    const up = new SkinBuilder();
    const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => tf(x, y - HIP, z, rx, ry, rz, sx, sy, sz);
    // Hoodie (zu groß), Bund, Rückendruck (leuchtendes Portal-Symbol)
    up.add(cap(0.27, 0.3), P(C.hoodie), T(0, 1.06, 0.03, -0.38, 0, 0, 1.15, 1, 0.92));
    up.add(new THREE.CylinderGeometry(0.29, 0.3, 0.1, 12), P(C.hoodieDark, 0, 0), T(0, 0.84, 0.08, -0.38, 0, 0, 1.12, 1, 0.92));
    up.add(new THREE.TorusGeometry(0.1, 0.022, 6, 18), P(C.lens, 1, 0), T(0, 1.12, 0.29, -0.38, 0, 0));
    up.add(sph(0.035, 6, 4), P(C.lens, 1, 0), T(0, 1.12, 0.3));
    // Kapuze hängt im Nacken (wippt mit)
    up.add(sph(0.2), P(C.hoodieDark, 0, OL, 0.15), T(0, 1.36, 0.17, 0, 0, 0, 1.25, 0.7, 0.9));
    // Kuriertasche mit Paket aus einer anderen Dimension
    up.add(box(0.4, 0.3, 0.13), P(C.bag), T(0.12, 0.98, 0.3, -0.25, 0, 0.12));
    up.add(box(0.42, 0.12, 0.15), P(0x6a1a32, 0, 0), T(0.12, 1.1, 0.29, -0.25, 0, 0.12));
    up.add(box(0.16, 0.16, 0.16), P(C.parcel, 1, 0.015, 0.4), T(0.05, 1.2, 0.3, 0.3, 0.6, 0.2));
    up.add(box(0.05, 0.62, 0.03), P(C.strap, 0, 0), T(0.02, 1.15, 0.27, -0.38, 0, -0.75));
    this.upper.position.y = HIP;
    this.upper.add(new THREE.Mesh(up.build(), mat));
    this.rider.add(this.upper);

    // Kopf, Haare mit Strähne, Leuchtbrille (Drehpunkt im Nacken)
    const hd = new SkinBuilder();
    const H = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => tf(x, y - NECK, z, rx, ry, rz, sx, sy, sz);
    hd.add(sph(0.19), P(C.skin), H(0, 1.5, -0.08));
    hd.add(sph(0.2), P(C.hair), H(0, 1.57, -0.04, 0, 0, 0, 1.02, 0.75, 1.02));
    hd.add(new THREE.ConeGeometry(0.07, 0.22, 5), P(C.hair, 0, OL, 0.6), H(0.05, 1.74, 0.02, -0.5, 0, -0.3));
    hd.add(new THREE.TorusGeometry(0.195, 0.035, 6, 20), P(C.strap, 0, 0), H(0, 1.53, -0.08, Math.PI / 2, 0, 0));
    for (const sx of [-1, 1]) {
      hd.add(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), P(C.strap, 0, 0), H(sx * 0.085, 1.53, -0.27, Math.PI / 2, 0, 0));
      hd.add(sph(0.07, 10, 6), P(C.lens, 1, 0), H(sx * 0.085, 1.53, -0.3, 0, 0, 0, 1, 1, 0.45));
    }
    this.head.position.set(0, NECK - HIP, 0.02);
    this.head.add(new THREE.Mesh(hd.build(), mat));
    this.upper.add(this.head);

    // Arme: Schulter → Oberarm, Ellbogen → Unterarm mit Handschuh
    const ua = new SkinBuilder();
    ua.add(cap(0.1, 0.2), P(C.hoodie), tf(0, -0.15, 0));
    const upperGeo = ua.build();
    const fa = new SkinBuilder();
    fa.add(cap(0.09, 0.17), P(C.hoodie), tf(0, -0.11, 0));
    fa.add(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 10), P(C.hoodieDark, 0, 0), tf(0, -0.25, 0));
    fa.add(sph(0.075, 8, 6), P(C.glove), tf(0, -0.33, 0));
    const foreGeo = fa.build();
    for (const sx of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(sx * 0.3, 1.22 - HIP, 0.0);
      g.add(new THREE.Mesh(upperGeo, mat));
      const f = new THREE.Group();
      f.position.set(0, -0.3, 0.0);
      f.add(new THREE.Mesh(foreGeo, mat));
      g.add(f);
      this.upper.add(g);
      this.arms.push(g);
      this.fore.push(f);
    }
    this.rider.position.y = 0.05;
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
      lean * 0.25 + Math.sin(t * 1.3) * 0.05 * ride - grind * 0.55 + Math.sin(this.carvePh - 0.9) * 0.07 * ca,
      lean * 0.35 + Math.sin(t * 22) * 0.04 * grind - cv * 0.06 * ca,
    );
    // Kopf: schaut nach vorn (auch quer auf der Rail), nickt im Takt, blickt in die Fahrtrichtung
    this.head.rotation.set(0.12 + c * 0.18 - bounce * 0.08 + boost * 0.15, -lean * 0.35 - grind * 0.9 + Math.sin(this.carvePh - 0.3) * 0.08 * ca, -lean * 0.12 + cv * 0.03 * ca);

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
    this.rider.rotation.x = 0;
  }
}
