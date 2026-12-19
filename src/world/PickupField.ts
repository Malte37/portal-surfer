// Bonus-Elemente: Rampen (großer Sprung), Grind-Rails, Boost-Ringe. Keine Gefahr.
// Farben laut Design: Boost/Pickups = Lime, Rails = Gelb. In der anderen Dimension nur als blasser Umriss.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { Pool } from '../core/Pool';
import { mergeSimple, zigzag } from '../render/geometry';
import type { Dim, DimTag } from './Collision';

export type PickupType = 'ramp' | 'rail' | 'ring';

export interface Pickup {
  type: PickupType;
  lane: number;
  dim: DimTag;
  /** Mittelpunkt in z (Spieler bei 0). */
  z: number;
  length: number;
  high: boolean;
  /** Ring eingesammelt / Rampe benutzt. */
  used: boolean;
  /** Board fährt gerade die Rampe hoch. */
  riding: boolean;
  mesh: THREE.Object3D;
}

/** Ergebnis pro Frame (wiederverwendet, keine Allokation). */
export interface PickupResult {
  /** Bodenhöhe durch Rampe (0 = keine). */
  groundY: number;
  /** Rampenkante erreicht → großer Sprung. */
  launch: boolean;
  grinding: boolean;
  rings: number;
  /** x des zuletzt eingesammelten Rings (für Partikel). */
  ringX: number;
  ringY: number;
}

export interface PickupProbe {
  lane: number;
  y: number;
  airborne: boolean;
}

const LANES = TUNING.lanes.x;
const R = TUNING.ramp;
const W = TUNING.obstacles.width;

const inDim = (tag: DimTag, d: Dim): boolean => tag === 'both' || tag === d;

/** Reine Logik: Wirkung der Bonus-Elemente auf den Spieler. */
export function interact(list: readonly Pickup[], p: PickupProbe, d: Dim, out: PickupResult): PickupResult {
  out.groundY = 0;
  out.launch = false;
  out.grinding = false;
  out.rings = 0;
  for (const k of list) {
    if (k.lane !== p.lane || !inDim(k.dim, d)) {
      k.riding = false;
      continue;
    }
    const front = k.z + k.length / 2; // näher am Spieler
    const back = k.z - k.length / 2;
    if (k.type === 'ramp') {
      if (k.used) continue;
      if (front >= 0 && back < 0) {
        // Auf der Rampe: Höhe steigt linear zur Kante
        if (!p.airborne || k.riding) {
          k.riding = true;
          out.groundY = Math.max(out.groundY, R.height * (front / k.length));
        }
      } else if (back >= 0 && k.riding) {
        k.riding = false;
        k.used = true;
        out.launch = true;
      }
    } else if (k.type === 'rail') {
      if (front >= 0 && back < 0 && p.y < TUNING.grind.railHeight + 0.05) out.grinding = true;
    } else if (!k.used && front >= 0 && back < 0.6) {
      // Ring: Boden-Ring nur am Boden/niedrig, hoher Ring nur im Sprung
      const ok = k.high ? p.y > 1.2 : p.y < 1.6;
      if (ok) {
        k.used = true;
        out.rings++;
        out.ringX = LANES[k.lane];
        out.ringY = (k.high ? TUNING.ring.height + 2.2 : TUNING.ring.height);
      }
    }
  }
  return out;
}

export class PickupField {
  readonly root = new THREE.Group();
  readonly active: Pickup[] = [];
  private readonly free: Record<PickupType, Pickup[]> = { ramp: [], rail: [], ring: [] };
  private readonly pools: Record<PickupType, Pool<THREE.Group>>;
  private readonly solid: Record<PickupType, THREE.Material[]>;
  private readonly ghost: Record<PickupType, THREE.Material[]>;
  private readonly glowMats: THREE.MeshBasicMaterial[] = [];
  readonly result: PickupResult = { groundY: 0, launch: false, grinding: false, rings: 0, ringX: 0, ringY: 0 };

  constructor() {
    const lime = PALETTE.boost;
    const ghostOf = (c: number): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, depthWrite: false, fog: false });
    const glow = (c: number): THREE.MeshBasicMaterial => {
      const m = new THREE.MeshBasicMaterial({ color: c, fog: false });
      this.glowMats.push(m);
      return m;
    };

    // Rampe: Keil, Kante vorne niedrig (in +z), hinten hoch; Lime-Kanten + Winkel auf der Fläche
    const wedge = new THREE.BufferGeometry();
    const hw = W / 2;
    const L = R.length;
    const H = R.height;
    // Punkte: vorne unten (z = +L/2), hinten unten/oben (z = −L/2)
    const v = [
      [-hw, 0, L / 2], [hw, 0, L / 2], [hw, 0, -L / 2], [-hw, 0, -L / 2],
      [-hw, H, -L / 2], [hw, H, -L / 2],
    ];
    const tri = [
      [0, 1, 5], [0, 5, 4], // Fahrfläche
      [3, 4, 5], [3, 5, 2], // Rückwand
      [0, 4, 3], [1, 2, 5], // Seiten
    ];
    const pos: number[] = [];
    for (const t of tri) for (const i of t) pos.push(...v[i]);
    wedge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wedge.computeVertexNormals();
    const slope = Math.atan2(H, L);
    const chev = mergeSimple(
      [0.25, 0.55].flatMap((f) => {
        const z = L / 2 - f * L;
        const y = H * f + 0.03;
        return zigzag([[-0.6, y - 0.12, z + 0.35], [0, y + 0.06, z - 0.2], [0.6, y - 0.12, z + 0.35]], 0.14, true);
      }),
    );
    const edge = new THREE.BoxGeometry(W + 0.1, 0.1, 0.16);
    edge.translate(0, H, -L / 2);
    const rails = mergeSimple(
      [-hw, hw].map((x) => {
        const g = new THREE.BoxGeometry(0.08, 0.08, Math.hypot(L, H));
        g.rotateX(slope);
        g.translate(x, H / 2 + 0.03, 0);
        return g;
      }),
    );
    const rampEdges = mergeSimple([edge, rails, chev]);
    const rampBody = new THREE.MeshStandardMaterial({ color: 0x2b2440, roughness: 0.55, metalness: 0.2, emissive: lime, emissiveIntensity: 0.06 });
    const rampGlow = glow(lime);

    // Rail: Einheitslänge in z, wird skaliert; Pfosten separat
    const railGeo = new THREE.BoxGeometry(0.14, 0.12, 1);
    railGeo.translate(0, TUNING.grind.railHeight, 0);
    const postGeo = new THREE.BoxGeometry(0.1, TUNING.grind.railHeight, 0.1);
    postGeo.translate(0, TUNING.grind.railHeight / 2, 0);
    const railGlow = glow(PALETTE.rail);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x555060, roughness: 0.5 });

    // Ring
    const ringGeo = new THREE.TorusGeometry(TUNING.ring.radius, 0.1, 8, 28);
    const ringGlow = glow(lime);
    const ringInner = new THREE.MeshBasicMaterial({ color: lime, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const discGeo = new THREE.CircleGeometry(TUNING.ring.radius - 0.05, 24);

    this.solid = { ramp: [rampBody, rampGlow], rail: [railGlow, postMat, postMat], ring: [ringGlow, ringInner] };
    this.ghost = {
      ramp: [ghostOf(lime), ghostOf(lime)],
      rail: [ghostOf(PALETTE.rail), ghostOf(PALETTE.rail), ghostOf(PALETTE.rail)],
      ring: [ghostOf(lime), ghostOf(lime)],
    };

    const group = (meshes: THREE.Mesh[]): THREE.Group => {
      const g = new THREE.Group();
      for (const m of meshes) g.add(m);
      g.visible = false;
      this.root.add(g);
      return g;
    };
    this.pools = {
      ramp: new Pool(() => group([new THREE.Mesh(wedge, rampBody), new THREE.Mesh(rampEdges, rampGlow)]), 3),
      rail: new Pool(() => group([new THREE.Mesh(railGeo, railGlow), new THREE.Mesh(postGeo, postMat), new THREE.Mesh(postGeo, postMat)]), 3),
      ring: new Pool(() => group([new THREE.Mesh(ringGeo, ringGlow), new THREE.Mesh(discGeo, ringInner)]), 6),
    };
  }

  spawn(type: PickupType, lane: number, dim: DimTag, length: number, z: number, high: boolean, active: Dim): void {
    const k: Pickup = this.free[type].pop() ?? {
      type, lane: 0, dim: 'both', z: 0, length: 0, high: false, used: false, riding: false, mesh: this.pools[type].acquire(),
    };
    k.lane = lane;
    k.dim = dim;
    k.z = z;
    k.length = length;
    k.high = high;
    k.used = k.riding = false;
    const m = k.mesh as THREE.Group;
    m.visible = true;
    m.scale.set(1, 1, 1);
    m.position.set(LANES[lane], 0, z);
    if (type === 'rail') {
      const [rail, p1, p2] = m.children;
      rail.scale.z = length;
      p1.position.z = length / 2 - 0.3;
      p2.position.z = -length / 2 + 0.3;
    } else if (type === 'ring') {
      m.position.y = high ? TUNING.ring.height + 2.2 : TUNING.ring.height;
    }
    this.applyDim(k, active);
    this.active.push(k);
  }

  private applyDim(k: Pickup, d: Dim): void {
    const mats = inDim(k.dim, d) ? this.solid[k.type] : this.ghost[k.type];
    const ch = k.mesh.children;
    for (let i = 0; i < ch.length; i++) (ch[i] as THREE.Mesh).material = mats[i];
  }

  /** Dimension gewechselt: Bonus-Elemente der anderen Dimension werden blass. */
  setDim(d: Dim): void {
    for (const k of this.active) this.applyDim(k, d);
  }

  /** Glühen im Beat, Ringe drehen sich, eingesammelte Ringe ploppen weg. */
  update(dt: number, beatPhase: number): void {
    const k = 0.75 + 0.25 * Math.cos(beatPhase * Math.PI * 2);
    for (const m of this.glowMats) m.color.setHex(m === this.glowMats[1] ? PALETTE.rail : PALETTE.boost).multiplyScalar(0.6 + 0.4 * k);
    for (const p of this.active) {
      if (p.type !== 'ring') continue;
      p.mesh.rotation.z += dt * 1.5;
      if (p.used) {
        // Eingesammelt: schnell zusammenschnurren und nach oben wegzischen
        const s = Math.max(0, p.mesh.scale.x - dt * 6);
        p.mesh.scale.set(s, s, s);
        p.mesh.position.y += dt * 6;
        p.mesh.visible = s > 0.02;
      }
    }
  }

  advance(dz: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const k = this.active[i];
      k.z += dz;
      k.mesh.position.z = k.z;
      if (k.z - k.length / 2 > 8) {
        this.active[i] = this.active[this.active.length - 1];
        this.active.pop();
        this.recycle(k);
      }
    }
  }

  clear(): void {
    while (this.active.length) this.recycle(this.active.pop()!);
  }

  private recycle(k: Pickup): void {
    k.mesh.visible = false;
    this.free[k.type].push(k);
  }
}
