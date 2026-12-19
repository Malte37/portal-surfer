// Hindernisse in der Welt: Daten + Meshes aus Pools, Geist-Umrisse der anderen Dimension.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { Pool } from '../core/Pool';
import { ghostMaterial } from '../render/materials';
import { mergeSimple, spikes, zigzag } from '../render/geometry';
import { inDim, obstacleLength, type Dim, type DimTag, type ObstacleData, type ObstacleType } from './Collision';
import type { WorldConfig } from './worlds/WorldConfig';

type PieceKind = ObstacleType | 'gapEdge';

export interface Obstacle extends ObstacleData {
  hit: boolean;
  /** Wird gerade als Geist gezeigt. */
  ghost: boolean;
  /** Spielzeit, zu der die Welle das Hindernis erreicht (−1 = nichts geplant). */
  switchAt: number;
  pieces: THREE.Mesh[];
  kinds: PieceKind[];
  /** Risse auf der Fahrbahn (nur Riss-Wand). */
  crack: THREE.Mesh | null;
  /** Düsen-Flackern schon ausgelöst. */
  warned: boolean;
}

const LANES = TUNING.lanes.x;
const O = TUNING.obstacles;
const RIFT_W = 7.6;

export class ObstacleField {
  readonly root = new THREE.Group();
  readonly active: Obstacle[] = [];
  private readonly free: Obstacle[] = [];
  private readonly pools: Record<PieceKind, Pool<THREE.Mesh>>;
  private readonly ghostMats: Record<Dim, THREE.ShaderMaterial>;

  constructor(world: WorldConfig) {
    // Geist der Dimension A (gesehen aus B) in A-Farbe und umgekehrt
    this.ghostMats = { A: ghostMaterial(world.A.ghost), B: ghostMaterial(world.B.ghost) };

    const dangerMat = new THREE.MeshStandardMaterial({
      color: PALETTE.danger,
      emissive: PALETTE.danger,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      fog: false, // leuchtet schon von Weitem (Fern-Signal)
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x3a1030,
      emissive: PALETTE.danger,
      emissiveIntensity: 0.25,
      roughness: 0.6,
      fog: false,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: PALETTE.danger, fog: false });
    const gapMat = new THREE.MeshBasicMaterial({ color: 0x000000 });

    const lowGeo = new THREE.BoxGeometry(O.width, O.lowHeight, O.lowDepth);
    lowGeo.translate(0, O.lowHeight / 2, 0);
    const wallGeo = new THREE.BoxGeometry(O.width, O.wallHeight, O.wallDepth);
    wallGeo.translate(0, O.wallHeight / 2, 0);
    const wallDeco = mergeSimple([
      ...spikes(O.width, O.wallHeight, 4, 0.45),
      (() => {
        const g = new THREE.BoxGeometry(O.width + 0.04, 0.2, O.wallDepth + 0.04);
        g.translate(0, O.wallHeight - 0.25, 0);
        return g;
      })(),
    ]);
    // Lücke: Einheitslänge 1, wird in z skaliert
    const gapGeo = new THREE.PlaneGeometry(2.2, 1);
    gapGeo.rotateX(-Math.PI / 2);
    gapGeo.translate(0, 0.02, 0);
    const edgeGeo = new THREE.BoxGeometry(2.2, 0.06, 0.12);

    // Riss-Wand: breite Wand mit leuchtenden Rissen und Zacken
    const riftGeo = new THREE.BoxGeometry(RIFT_W, O.riftHeight, O.riftDepth);
    riftGeo.translate(0, O.riftHeight / 2, 0);
    const zf = O.riftDepth / 2 + 0.03;
    const riftDeco = mergeSimple([
      ...spikes(RIFT_W, O.riftHeight, 9, 0.6),
      ...zigzag([[-3.2, 0.2, zf], [-2.4, 1.4, zf], [-2.9, 2.3, zf], [-1.8, 3.4, zf], [-2.2, 4.1, zf]], 0.14),
      ...zigzag([[0.2, 0.1, zf], [-0.5, 1.2, zf], [0.6, 2.1, zf], [-0.2, 3.2, zf], [0.4, 4.1, zf]], 0.16),
      ...zigzag([[3.1, 0.2, zf], [2.3, 1.5, zf], [3.0, 2.6, zf], [2.2, 3.6, zf], [2.7, 4.1, zf]], 0.14),
    ]);
    // Risse auf der Fahrbahn: Einheitslänge in +z, wird skaliert
    const crackParts: THREE.BufferGeometry[] = [];
    for (const lx of LANES) {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 8; i++) pts.push([lx + (i % 2 ? 0.35 : -0.35) * (1 - i / 10), 0.03, i / 8]);
      crackParts.push(...zigzag(pts, 0.1, true));
    }
    const crackGeo = mergeSimple(crackParts);

    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, deco?: THREE.BufferGeometry) => () => {
      const m = new THREE.Mesh(geo, mat);
      m.userData.solid = mat;
      if (deco) m.add(new THREE.Mesh(deco, glowMat));
      m.visible = false;
      this.root.add(m);
      return m;
    };
    this.pools = {
      low: new Pool(mk(lowGeo, dangerMat), 12),
      wall: new Pool(mk(wallGeo, darkMat, wallDeco), 12),
      gap: new Pool(mk(gapGeo, gapMat), 8),
      gapEdge: new Pool(mk(edgeGeo, glowMat), 16),
      riftwall: new Pool(() => {
        const m = mk(riftGeo, darkMat, riftDeco)();
        // Jede Riss-Wand bekommt eigene Risse mit eigener Deckkraft
        const crack = new THREE.Mesh(
          crackGeo,
          new THREE.MeshBasicMaterial({
            color: PALETTE.danger,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
          }),
        );
        crack.position.z = O.riftDepth / 2;
        crack.visible = false;
        m.add(crack);
        m.userData.crack = crack;
        return m;
      }, 6),
    };
  }

  spawn(type: ObstacleType, lanes: number, dim: DimTag, length: number, z: number, active: Dim): void {
    const o: Obstacle = this.free.pop() ?? {
      type, lanes, dim, z, length: 0, hit: false, ghost: false, switchAt: -1, pieces: [], kinds: [], crack: null, warned: false,
    };
    o.type = type;
    o.lanes = type === 'riftwall' ? 7 : lanes;
    o.dim = dim;
    o.z = z;
    o.length = obstacleLength(type, length);
    o.hit = o.warned = false;
    o.switchAt = -1;
    o.crack = null;
    o.pieces.length = o.kinds.length = 0;

    const add = (kind: PieceKind, x: number, offset: number, sz = 1): THREE.Mesh => {
      const m = this.pools[kind].acquire();
      m.visible = true;
      m.position.set(x, kind === 'gapEdge' ? 0.03 : 0, 0);
      m.scale.set(1, 1, sz);
      m.userData.offset = offset;
      o.pieces.push(m);
      o.kinds.push(kind);
      return m;
    };
    if (type === 'riftwall') {
      const m = add('riftwall', 0, 0);
      o.crack = m.userData.crack as THREE.Mesh;
    } else {
      for (let l = 0; l < 3; l++) {
        if ((o.lanes & (1 << l)) === 0) continue;
        if (type === 'gap') {
          add('gap', LANES[l], 0, o.length);
          add('gapEdge', LANES[l], -o.length / 2);
          add('gapEdge', LANES[l], o.length / 2);
        } else {
          add(type, LANES[l], 0);
        }
      }
    }
    this.setGhost(o, !inDim(o, active));
    this.place(o);
    this.active.push(o);
  }

  private setGhost(o: Obstacle, ghost: boolean): void {
    o.ghost = ghost;
    const gm = o.dim === 'both' ? null : this.ghostMats[o.dim];
    for (const m of o.pieces) {
      m.material = ghost && gm ? gm : (m.userData.solid as THREE.Material);
      for (const c of m.children) if (c !== o.crack) c.visible = !ghost;
    }
    if (o.crack && ghost) o.crack.visible = false;
  }

  /** Nach einem Sprung: jedes Hindernis wechselt, wenn die Welle es erreicht. */
  scheduleSwitch(now: number): void {
    const D = TUNING.dimension;
    for (const o of this.active) {
      if (o.dim === 'both') continue;
      o.switchAt = now + Math.min(1, Math.abs(o.z) / D.waveRadius) * D.waveDuration;
    }
  }

  /** Geplante Wechsel ausführen. */
  updateSwitches(now: number, active: Dim): void {
    for (const o of this.active) {
      if (o.switchAt < 0 || now < o.switchAt) continue;
      o.switchAt = -1;
      const ghost = !inDim(o, active);
      if (ghost !== o.ghost) this.setGhost(o, ghost);
    }
  }

  private place(o: Obstacle): void {
    for (const m of o.pieces) m.position.z = o.z + (m.userData.offset as number);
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
    for (let i = 0; i < o.pieces.length; i++) {
      const m = o.pieces[i];
      m.visible = false;
      this.pools[o.kinds[i]].release(m);
    }
    if (o.crack) o.crack.visible = false;
    o.pieces.length = o.kinds.length = 0;
    o.crack = null;
    this.free.push(o);
  }
}
