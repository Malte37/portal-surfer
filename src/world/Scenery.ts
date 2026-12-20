// Deko neben der Strecke: wenige vorgebaute Blöcke (beide Dimensionen in einer Geometrie),
// recycelt wie die Fahrbahn. Ein Draw Call pro Block. Pro Welt eigener Satz (zwischengespeichert).
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { skinMaterial } from '../render/skin';
import type { WorldConfig } from './worlds/WorldConfig';

export class Scenery {
  readonly root = new THREE.Group();
  private readonly blocks: THREE.Mesh[] = [];
  private readonly sets = new Map<string, THREE.BufferGeometry[]>();
  private geos: THREE.BufferGeometry[] = [];
  private next = 0;

  constructor(world: WorldConfig) {
    const L = TUNING.scenery.blockLength;
    this.geos = this.prepare(world);
    const mat = skinMaterial('wave', { calm: true });
    const count = Math.ceil((TUNING.world.viewDistance + 20) / L) + 1;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.geos[i % this.geos.length], mat);
      m.position.z = L - i * L;
      this.root.add(m);
      this.blocks.push(m);
    }
    this.next = count;
  }

  /** Blöcke einer Welt bauen (einmalig). */
  prepare(world: WorldConfig): THREE.BufferGeometry[] {
    let set = this.sets.get(world.id);
    if (!set) {
      const L = TUNING.scenery.blockLength;
      set = [];
      for (let i = 0; i < TUNING.scenery.variants; i++) set.push(world.art.scenery(i + 1, L));
      this.sets.set(world.id, set);
    }
    return set;
  }

  /** Alle Blöcke sofort auf die neue Welt umstellen (im Tunnel). */
  setWorld(world: WorldConfig): void {
    this.geos = this.prepare(world);
    for (let i = 0; i < this.blocks.length; i++) this.blocks[i].geometry = this.geos[(i * 3) % this.geos.length];
  }

  advance(dz: number): void {
    const L = TUNING.scenery.blockLength;
    const total = this.blocks.length * L;
    for (const b of this.blocks) {
      b.position.z += dz;
      if (b.position.z > L * 1.2) {
        b.position.z -= total;
        // Nächste Variante, gespiegelt im Wechsel – weniger Wiederholung
        this.next++;
        b.geometry = this.geos[(this.next * 3) % this.geos.length];
        b.scale.x = this.next % 2 ? -1 : 1;
      }
    }
  }
}
