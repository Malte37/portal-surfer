// Hindernisse in der Welt: Daten + Meshes aus Pools.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { Pool } from '../core/Pool';
import { obstacleLength, type ObstacleData, type ObstacleType } from './Collision';

export interface Obstacle extends ObstacleData {
  hit: boolean;
  meshes: THREE.Object3D[];
}

const LANES = TUNING.lanes.x;
const O = TUNING.obstacles;

export class ObstacleField {
  readonly root = new THREE.Group();
  readonly active: Obstacle[] = [];
  private readonly free: Obstacle[] = [];
  private readonly pools: Record<ObstacleType, Pool<THREE.Mesh>>;
  private readonly gapEdgePool: Pool<THREE.Mesh>;

  constructor() {
    const dangerMat = new THREE.MeshStandardMaterial({
      color: PALETTE.danger,
      emissive: PALETTE.danger,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      fog: false, // leuchtet schon von Weitem (Fern-Signal)
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x3a1030,
      emissive: PALETTE.danger,
      emissiveIntensity: 0.25,
      roughness: 0.6,
    });
    const gapMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const edgeMat = new THREE.MeshBasicMaterial({ color: PALETTE.danger, fog: false });

    const lowGeo = new THREE.BoxGeometry(O.width, O.lowHeight, O.lowDepth);
    lowGeo.translate(0, O.lowHeight / 2, 0);
    const wallGeo = new THREE.BoxGeometry(O.width, O.wallHeight, O.wallDepth);
    wallGeo.translate(0, O.wallHeight / 2, 0);
    // Lücke: Einheitslänge 1, wird in z skaliert
    const gapGeo = new THREE.PlaneGeometry(2.2, 1);
    gapGeo.rotateX(-Math.PI / 2);
    gapGeo.translate(0, 0.02, 0);
    const edgeGeo = new THREE.BoxGeometry(2.2, 0.06, 0.12);

    // Wand bekommt einen leuchtenden Gefahren-Streifen oben (Zacken-Ersatz)
    const stripeGeo = new THREE.BoxGeometry(O.width + 0.04, 0.25, O.wallDepth + 0.04);
    stripeGeo.translate(0, O.wallHeight - 0.3, 0);

    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, extra?: () => THREE.Mesh) => () => {
      const m = new THREE.Mesh(geo, mat);
      if (extra) m.add(extra());
      m.visible = false;
      this.root.add(m);
      return m;
    };
    this.pools = {
      low: new Pool(mk(lowGeo, dangerMat), 12),
      wall: new Pool(mk(wallGeo, wallMat, () => new THREE.Mesh(stripeGeo, dangerMat)), 12),
      gap: new Pool(mk(gapGeo, gapMat), 8),
    };
    this.gapEdgePool = new Pool(mk(edgeGeo, edgeMat), 16);
  }

  spawn(type: ObstacleType, lanes: number, length: number, z: number): void {
    const o = this.free.pop() ?? { type, lanes, z, length: 0, hit: false, meshes: [] };
    o.type = type;
    o.lanes = lanes;
    o.z = z;
    o.length = obstacleLength(type, length);
    o.hit = false;
    o.meshes.length = 0;
    for (let l = 0; l < 3; l++) {
      if ((lanes & (1 << l)) === 0) continue;
      const m = this.pools[type].acquire();
      m.visible = true;
      m.position.set(LANES[l], 0, 0);
      m.scale.set(1, 1, type === 'gap' ? o.length : 1);
      o.meshes.push(m);
      if (type === 'gap') {
        // Leuchtende Kanten vorne und hinten
        for (const side of [-1, 1]) {
          const e = this.gapEdgePool.acquire();
          e.visible = true;
          e.position.set(LANES[l], 0.03, side * o.length / 2);
          e.userData.offset = side * o.length / 2;
          o.meshes.push(e);
        }
      }
    }
    this.place(o);
    this.active.push(o);
  }

  private place(o: Obstacle): void {
    for (const m of o.meshes) m.position.z = o.z + ((m.userData.offset as number | undefined) ?? 0);
  }

  advance(dz: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i];
      o.z += dz;
      if (o.z - o.length / 2 > 12) {
        this.recycle(o);
        this.active[i] = this.active[this.active.length - 1];
        this.active.pop();
      } else {
        this.place(o);
      }
    }
  }

  clear(): void {
    while (this.active.length) this.recycle(this.active.pop()!);
  }

  private recycle(o: Obstacle): void {
    for (const m of o.meshes) {
      m.visible = false;
      const mesh = m as THREE.Mesh;
      if (m.userData.offset !== undefined) {
        delete m.userData.offset;
        this.gapEdgePool.release(mesh);
      } else {
        this.pools[o.type].release(mesh);
      }
    }
    o.meshes.length = 0;
    this.free.push(o);
  }
}
