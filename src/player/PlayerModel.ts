// Platzhalter-Board aus Primitiven (Figur folgt in M5).
import * as THREE from 'three';
import { PALETTE } from '../config/palette';

export class PlayerModel {
  readonly root = new THREE.Group();
  private readonly flames: THREE.Mesh[] = [];
  private readonly flameMat: THREE.MeshBasicMaterial;
  private t = 0;

  constructor() {
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x1b1030, roughness: 0.4, metalness: 0.3 });
    const edgeMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA });

    // Deck: abgeflachte Kapsel
    const deck = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.2, 4, 12), deckMat);
    deck.rotation.x = Math.PI / 2;
    deck.scale.set(1, 1, 0.22);
    this.root.add(deck);

    // Leuchtende Kante
    const edge = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.22, 4, 12), edgeMat);
    edge.rotation.x = Math.PI / 2;
    edge.scale.set(1, 1, 0.08);
    edge.position.y = -0.03;
    this.root.add(edge);

    // Zwei Düsen hinten
    const nozzleGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.3, 10);
    const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x444455, metalness: 0.8, roughness: 0.3 });
    this.flameMat = new THREE.MeshBasicMaterial({ color: PALETTE.jetA, transparent: true, opacity: 0.9 });
    const flameGeo = new THREE.ConeGeometry(0.09, 0.6, 10, 1, true);
    for (const x of [-0.14, 0.14]) {
      const n = new THREE.Mesh(nozzleGeo, nozzleMat);
      n.rotation.x = Math.PI / 2;
      n.position.set(x, -0.08, 0.85);
      this.root.add(n);
      const f = new THREE.Mesh(flameGeo, this.flameMat);
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, -0.08, 1.25);
      this.root.add(f);
      this.flames.push(f);
    }
  }

  setJetColor(color: number): void {
    this.flameMat.color.setHex(color);
  }

  update(dt: number): void {
    this.t += dt;
    // Flackern der Flammen
    for (let i = 0; i < this.flames.length; i++) {
      const s = 0.85 + Math.sin(this.t * 40 + i * 1.7) * 0.1 + Math.sin(this.t * 23 + i) * 0.05;
      this.flames[i].scale.set(1, s, 1);
    }
  }
}
