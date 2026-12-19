// Deko neben der Strecke: wenige vorgebaute Blöcke (beide Dimensionen in einer Geometrie),
// recycelt wie die Fahrbahn. Ein Draw Call pro Block.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { skinMaterial } from '../render/skin';
import { buildSceneryBlock } from './worlds/pumpkinArt';

export class Scenery {
  readonly root = new THREE.Group();
  private readonly blocks: THREE.Mesh[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private next = 0;

  constructor() {
    const L = TUNING.scenery.blockLength;
    for (let i = 0; i < TUNING.scenery.variants; i++) this.geos.push(buildSceneryBlock(i + 1, L));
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
