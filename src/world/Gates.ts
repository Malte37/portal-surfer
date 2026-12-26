// Takt-Tore am Anfang jedes Abschnitts: geben der Strecke Rhythmus und Tiefe, sind aber nie ein Hindernis.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { visibleDim } from '../render/materials';
import { skinView } from '../render/skin';
import { buildGate } from './worlds/gates';
import type { WorldConfig } from './worlds/WorldConfig';

export class Gates {
  readonly root = new THREE.Group();
  private readonly sets = new Map<string, THREE.BufferGeometry>();
  private readonly meshes: THREE.Mesh[] = [];
  private geo: THREE.BufferGeometry;
  private next = 0;

  constructor(world: WorldConfig, mat: THREE.Material) {
    this.geo = this.prepare(world);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(this.geo, mat);
      m.visible = false;
      m.frustumCulled = false;
      this.meshes.push(m);
      this.root.add(m);
    }
  }

  prepare(w: WorldConfig): THREE.BufferGeometry {
    let g = this.sets.get(w.id);
    if (!g) this.sets.set(w.id, (g = buildGate(w.id)));
    return g;
  }

  setWorld(w: WorldConfig): void {
    // Tore des nächsten Abschnitts können schon stehen (hinter dem Tunnel): sie wechseln einfach mit
    this.geo = this.prepare(w);
  }

  spawn(z: number): void {
    const m = this.meshes[this.next];
    this.next = (this.next + 1) % this.meshes.length;
    m.position.z = z;
    m.visible = true;
  }

  advance(dz: number): void {
    const sel = visibleDim();
    for (const m of this.meshes) {
      if (!m.visible) continue;
      m.position.z += dz;
      if (m.position.z > 7) m.visible = false;
      else m.geometry = skinView(this.geo, sel, -m.position.z > TUNING.render.outlineFar);
    }
  }

  clear(): void {
    for (const m of this.meshes) m.visible = false;
  }
}
