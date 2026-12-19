// Spielfigur: multiversaler Kurier mit zu großem Hoodie, Leuchtbrille, Sneakers und Kuriertasche
// (mit leuchtendem Paket aus einer anderen Dimension). Comic-Stil: Toon-Licht + schwarze Outline.
// Wenige Draw Calls: Körper, zwei Arme, Brett je ein Mesh; Leuchtkante und Flammen eigene Farbe.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { SkinBuilder, skinMaterial, tf } from '../render/skin';

const PIVOT = 0.7;
const OL = 0.022;

const C = {
  hoodie: 0xf2b33d,
  hoodieDark: 0xcf8f22,
  pants: 0x283456,
  shoe: 0xf4f1ea,
  sole: 0xff3d9a,
  skin: 0xe8b48a,
  hair: 0x2b1838,
  strap: 0x18141f,
  lens: 0x5ff0ff,
  bag: 0x8c2340,
  parcel: 0xc77dff,
  glove: 0x1d1a26,
  deck: 0x1b1030,
  grip: 0x3d2c5c,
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
    const mat = skinMaterial('wave');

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

    // --- Fahrer (ohne Arme) ---
    const b = new SkinBuilder();
    const P = (color: number, glow = 0, outline = OL, sway = 0) => ({ color, glow, outline, sway });
    for (const sx of [-1, 1]) {
      const x = sx * 0.17;
      b.add(box(0.2, 0.14, 0.38), P(C.shoe), tf(x, 0.16, 0.02));
      b.add(box(0.22, 0.05, 0.4), P(C.sole, 0.7, 0), tf(x, 0.085, 0.02));
      b.add(box(0.21, 0.04, 0.08), P(C.sole, 0.5, 0), tf(x, 0.2, -0.17));
      b.add(cap(0.085, 0.3), P(C.pants), tf(x, 0.42, 0.02, 0.35, 0, 0));
      b.add(cap(0.105, 0.32), P(C.pants), tf(x, 0.72, 0.0, -0.45, 0, 0));
      b.add(box(0.06, 0.12, 0.1), P(0x3a4670, 0, 0), tf(x + sx * 0.1, 0.7, 0.02));
    }
    // Hoodie (zu groß), Bund, Rückendruck (leuchtendes Portal-Symbol)
    b.add(cap(0.27, 0.3), P(C.hoodie), tf(0, 1.06, 0.03, -0.38, 0, 0, 1.15, 1, 0.92));
    b.add(new THREE.CylinderGeometry(0.29, 0.3, 0.1, 12), P(C.hoodieDark, 0, 0), tf(0, 0.84, 0.08, -0.38, 0, 0, 1.12, 1, 0.92));
    b.add(new THREE.TorusGeometry(0.1, 0.022, 6, 18), P(C.lens, 1, 0), tf(0, 1.12, 0.29, -0.38, 0, 0));
    b.add(sph(0.035, 6, 4), P(C.lens, 1, 0), tf(0, 1.12, 0.3));
    // Kapuze hängt im Nacken
    b.add(sph(0.2), P(C.hoodieDark), tf(0, 1.36, 0.17, 0, 0, 0, 1.25, 0.7, 0.9));
    // Kopf, Haare mit Strähne, Leuchtbrille
    b.add(sph(0.19), P(C.skin), tf(0, 1.5, -0.08));
    b.add(sph(0.2), P(C.hair), tf(0, 1.57, -0.04, 0, 0, 0, 1.02, 0.75, 1.02));
    b.add(new THREE.ConeGeometry(0.07, 0.22, 5), P(C.hair, 0, OL, 0.6), tf(0.05, 1.74, 0.02, -0.5, 0, -0.3));
    b.add(new THREE.TorusGeometry(0.195, 0.035, 6, 20), P(C.strap, 0, 0), tf(0, 1.53, -0.08, Math.PI / 2, 0, 0));
    for (const sx of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), P(C.strap, 0, 0), tf(sx * 0.085, 1.53, -0.27, Math.PI / 2, 0, 0));
      b.add(sph(0.07, 10, 6), P(C.lens, 1, 0), tf(sx * 0.085, 1.53, -0.3, 0, 0, 0, 1, 1, 0.45));
    }
    // Kuriertasche mit Paket aus einer anderen Dimension
    b.add(box(0.4, 0.3, 0.13), P(C.bag), tf(0.12, 0.98, 0.3, -0.25, 0, 0.12));
    b.add(box(0.42, 0.12, 0.15), P(0x6a1a32, 0, 0), tf(0.12, 1.1, 0.29, -0.25, 0, 0.12));
    b.add(box(0.16, 0.16, 0.16), P(C.parcel, 1, 0.015, 0.4), tf(0.05, 1.2, 0.3, 0.3, 0.6, 0.2));
    b.add(box(0.05, 0.62, 0.03), P(C.strap, 0, 0), tf(0.02, 1.15, 0.27, -0.38, 0, -0.75));
    this.rider.add(new THREE.Mesh(b.build(), mat));

    // --- Arme (Schulter als Drehpunkt) ---
    for (const sx of [-1, 1]) {
      const a = new SkinBuilder();
      a.add(cap(0.1, 0.22), P(C.hoodie), tf(0, -0.15, 0));
      a.add(cap(0.09, 0.2), P(C.hoodie), tf(0, -0.42, 0.02));
      a.add(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 10), P(C.hoodieDark, 0, 0), tf(0, -0.56, 0.02));
      a.add(sph(0.075, 8, 6), P(C.glove), tf(0, -0.64, 0.02));
      const g = new THREE.Group();
      g.position.set(sx * 0.3, 1.22, 0.0);
      g.add(new THREE.Mesh(a.build(), mat));
      this.rider.add(g);
      this.arms.push(g);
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
    // Arme: balancieren gegen die Neigung, in der Luft hoch, beim Grab greift die rechte Hand ans Brett
    const sway = Math.sin(this.t * 3.1) * 0.05;
    for (let i = 0; i < 2; i++) {
      const sx = i === 0 ? -1 : 1;
      const a = this.arms[i];
      let rz = sx * (0.95 + this.air * 0.7) + this.lean * 0.5 + sway * sx;
      let rx = -0.2 - this.air * 0.3;
      if (sx > 0) {
        rz += (0.15 - rz) * this.grab;
        rx += (0.9 - rx) * this.grab;
      }
      a.rotation.set(rx, 0, rz);
    }
    // In der Hocke beim Grab und bei der Landung
    this.rider.position.y = 0.05 - this.grab * 0.12 - q * 0.1;
    this.rider.rotation.x = -this.grab * 0.25;
  }
}
