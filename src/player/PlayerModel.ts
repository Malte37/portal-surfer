// Platzhalter-Board + Fahrer aus Primitiven (richtige Figur folgt in M5).
import * as THREE from 'three';
import { PALETTE } from '../config/palette';

const PIVOT = 0.7;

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
  private t = 0;

  constructor() {
    this.root.add(this.body);
    this.body.position.y = PIVOT;
    this.body.add(this.board);
    this.board.position.y = -PIVOT;
    this.board.add(this.deck);
    // Drehachse des Kickflips etwa in Brettmitte
    this.deck.position.y = 0;
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1b1030, roughness: 0.4, metalness: 0.3 });
    this.edgeMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA });

    // Deck: abgeflachte Kapsel
    const deckMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.2, 4, 12), deckMat);
    deckMesh.rotation.x = Math.PI / 2;
    deckMesh.scale.set(1, 1, 0.22);
    this.deck.add(deckMesh);

    // Leuchtende Kante
    const edge = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.22, 4, 12), this.edgeMat);
    edge.rotation.x = Math.PI / 2;
    edge.scale.set(1, 1, 0.08);
    edge.position.y = -0.03;
    this.deck.add(edge);

    // Zwei Düsen hinten
    const nozzleGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.3, 10);
    const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x444455, metalness: 0.8, roughness: 0.3 });
    this.flameMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA, transparent: true, opacity: 0.9 });
    const flameGeo = new THREE.ConeGeometry(0.09, 0.6, 10, 1, true);
    for (const x of [-0.14, 0.14]) {
      const n = new THREE.Mesh(nozzleGeo, nozzleMat);
      n.rotation.x = Math.PI / 2;
      n.position.set(x, -0.08, 0.85);
      this.deck.add(n);
      const f = new THREE.Mesh(flameGeo, this.flameMat);
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, -0.08, 1.25);
      this.deck.add(f);
      this.flames.push(f);
    }
    this.addRider();
  }

  private addRider(): void {
    const hoodie = new THREE.MeshStandardMaterial({ color: 0x2b2340, roughness: 0.8 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x15121f, roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe0a77c, roughness: 0.7 });
    const goggle = new THREE.MeshBasicMaterial({ color: PALETTE.jetB });
    const rider = new THREE.Group();
    const leg = new THREE.CapsuleGeometry(0.09, 0.42, 3, 8);
    for (const x of [-0.16, 0.16]) {
      const l = new THREE.Mesh(leg, pants);
      l.position.set(x, 0.3, 0.05);
      l.rotation.x = 0.35;
      rider.add(l);
    }
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.38, 4, 10), hoodie);
    torso.position.set(0, 0.82, 0.02);
    torso.rotation.x = -0.45; // nach vorne gebeugt
    rider.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin);
    head.position.set(0, 1.22, -0.18);
    rider.add(head);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 16), goggle);
    band.position.copy(head.position);
    band.position.y += 0.03;
    band.rotation.x = Math.PI / 2;
    rider.add(band);
    const arm = new THREE.CapsuleGeometry(0.07, 0.4, 3, 8);
    for (const side of [-1, 1]) {
      const a = new THREE.Mesh(arm, hoodie);
      a.position.set(side * 0.34, 0.8, 0.05);
      a.rotation.z = side * 1.0;
      rider.add(a);
    }
    rider.position.y = 0.05;
    this.board.add(rider);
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
  }
}
