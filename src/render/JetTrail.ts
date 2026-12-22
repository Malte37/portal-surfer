// Leuchtspur hinter dem Board: zwei Bänder folgen dem Weg der Düsen, schwingen beim Spurwechsel und Sprung nach.
// Ein Draw Call, feste Arrays (keine Allokation).
import * as THREE from 'three';
import { TUNING } from '../config/tuning';

const T = TUNING.fx.trail;
const N = T.points;

export class JetTrail {
  readonly mesh: THREE.Mesh;
  private readonly geo = new THREE.BufferGeometry();
  private readonly pos: THREE.BufferAttribute;
  private readonly mat: THREE.MeshBasicMaterial;
  /** Verlauf je Band: x, y, z; Eintrag 0 = Düse. */
  private readonly hist = [new Float32Array(N * 3), new Float32Array(N * 3)];
  private acc = 0;
  private fresh = true;

  constructor() {
    const verts = 2 * N * 3;
    this.pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const col = new Float32Array(verts * 3);
    const idx: number[] = [];
    for (let b = 0; b < 2; b++) {
      for (let i = 0; i < N; i++) {
        const v = (b * N + i) * 3;
        // Mitte leuchtet, Ränder und Ende laufen aus
        const k = Math.pow(1 - i / (N - 1), 1.6);
        col.fill(k, (v + 1) * 3, (v + 1) * 3 + 3);
        if (i === N - 1) continue;
        for (const s of [0, 1]) idx.push(v + s, v + s + 1, v + 3 + s, v + s + 1, v + 4 + s, v + 3 + s);
      }
    }
    this.geo.setAttribute('position', this.pos);
    this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geo.setIndex(idx);
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: T.opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  setColor(hex: number): void {
    this.mat.color.setHex(hex);
  }

  reset(): void {
    this.fresh = true;
    this.mesh.visible = false;
  }

  update(dt: number, speed: number, nozzles: readonly THREE.Vector3[], power: number): void {
    if (dt <= 0) return;
    this.mesh.visible = true;
    this.mat.opacity = T.opacity * (0.75 + 0.5 * power);
    const drift = dt * (T.drift + speed * T.driftPerSpeed);
    this.acc += dt;
    const shift = this.acc >= T.step;
    if (shift) this.acc %= T.step;
    const p = this.pos.array as Float32Array;
    for (let b = 0; b < 2; b++) {
      const h = this.hist[b];
      const n = nozzles[b];
      if (this.fresh) for (let i = 0; i < N; i++) h.set([n.x, n.y, n.z + i * 0.01], i * 3);
      if (shift) h.copyWithin(3, 0, (N - 1) * 3);
      h[0] = n.x;
      h[1] = n.y;
      h[2] = n.z;
      for (let i = 1; i < N; i++) h[i * 3 + 2] += drift;
      for (let i = 0; i < N; i++) {
        const w = T.width * (0.45 + (1.4 * i) / N) * (0.8 + 0.6 * power);
        const o = (b * N + i) * 9;
        const x = h[i * 3];
        const y = h[i * 3 + 1];
        const z = h[i * 3 + 2];
        // Breite quer zum Weg (auf der Straßenebene), sonst wird die Spur beim Spurwechsel zum Strich
        const i0 = Math.max(0, i - 1) * 3;
        const i1 = Math.min(N - 1, i + 1) * 3;
        const tx = h[i1] - h[i0];
        const tz = h[i1 + 2] - h[i0 + 2];
        const l = w / Math.max(1e-4, Math.sqrt(tx * tx + tz * tz));
        const wx = tz * l;
        const wz = -tx * l;
        p[o] = x - wx;
        p[o + 3] = x;
        p[o + 6] = x + wx;
        p[o + 1] = p[o + 4] = p[o + 7] = y;
        p[o + 2] = z - wz;
        p[o + 5] = z;
        p[o + 8] = z + wz;
      }
    }
    this.fresh = false;
    this.pos.needsUpdate = true;
  }
}
