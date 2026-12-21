// Deko neben der Strecke: wenige vorgebaute Blöcke (beide Dimensionen in einer Geometrie),
// recycelt wie die Fahrbahn. Ein Draw Call pro Block. Pro Welt eigener Satz (zwischengespeichert).
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { skinMaterial, skinView } from '../render/skin';
import { visibleDim } from '../render/materials';
import type { WorldConfig } from './worlds/WorldConfig';

export class Scenery {
  readonly root = new THREE.Group();
  private readonly blocks: THREE.Mesh[] = [];
  private readonly sets = new Map<string, THREE.BufferGeometry[]>();
  private geos: THREE.BufferGeometry[] = [];
  readonly mat: THREE.Material;
  private next = 0;
  /** Volle Geometrie je Block (gezeichnet wird nur die passende Ansicht). */
  private readonly full: THREE.BufferGeometry[] = [];

  constructor(world: WorldConfig) {
    const L = TUNING.scenery.blockLength;
    this.geos = this.prepare(world);
    const mat = (this.mat = skinMaterial('wave', { calm: true }));
    const count = Math.ceil((TUNING.world.viewDistance + 20) / L) + 1;
    for (let i = 0; i < count; i++) {
      this.full.push(this.geos[i % this.geos.length]);
      const m = new THREE.Mesh(this.full[i], mat);
      m.position.z = L - i * L;
      this.root.add(m);
      this.blocks.push(m);
    }
    this.next = count;
  }

  /** Blöcke einer Welt bauen (einmalig). */
  prepare(world: WorldConfig): THREE.BufferGeometry[] {
    for (let i = 0; i < TUNING.scenery.variants; i++) this.prepareVariant(world, i);
    return this.sets.get(world.id)!;
  }

  /** Einen Block bauen (in kleinen Häppchen, damit nichts ruckelt). */
  prepareVariant(world: WorldConfig, i: number): THREE.BufferGeometry {
    let set = this.sets.get(world.id);
    if (!set) this.sets.set(world.id, (set = []));
    return (set[i] ??= world.art.scenery(i + 1, TUNING.scenery.blockLength));
  }

  /** Alle Blöcke sofort auf die neue Welt umstellen (im Tunnel). */
  setWorld(world: WorldConfig): void {
    this.geos = this.prepare(world);
    for (let i = 0; i < this.blocks.length; i++) this.full[i] = this.geos[(i * 3) % this.geos.length];
    this.updateViews();
  }

  /** Pro Block nur zeichnen, was zu sehen ist: aktive Dimension, fern ohne Kontur (jeden Frame aufrufen). */
  updateViews(): void {
    const sel = visibleDim();
    const far = TUNING.render.outlineFar + TUNING.scenery.blockLength / 2;
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      b.geometry = skinView(this.full[i], sel, -b.position.z > far);
    }
  }

  advance(dz: number): void {
    const L = TUNING.scenery.blockLength;
    const total = this.blocks.length * L;
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      b.position.z += dz;
      if (b.position.z > L * 1.2) {
        b.position.z -= total;
        // Nächste Variante, gespiegelt im Wechsel – weniger Wiederholung
        this.next++;
        this.full[i] = this.geos[(this.next * 3) % this.geos.length];
        b.scale.x = this.next % 2 ? -1 : 1;
      }
    }
  }
}
