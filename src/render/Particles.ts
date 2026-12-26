// Düsenfunken (schlanke Striche in Fahrtrichtung): ein InstancedMesh, feste Arrays (keine Allokation).
import * as THREE from 'three';
import { TUNING } from '../config/tuning';

export class JetParticles {
  readonly mesh: THREE.InstancedMesh;
  private readonly n = TUNING.fx.jetParticles;
  private readonly pos = new Float32Array(this.n * 3);
  private readonly vel = new Float32Array(this.n * 3);
  private readonly life = new Float32Array(this.n);
  private next = 0;
  private acc = 0;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();
  private readonly tmp = new THREE.Vector3();

  constructor() {
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xff7b00,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.06, 0).scale(0.55, 0.55, 5), this.mat, this.n);
    this.mesh.frustumCulled = false;
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, this.dummy.matrix);
  }

  setColor(hex: number): void {
    this.mat.color.setHex(hex);
  }

  /** Funkenstoß (z. B. bei der Landung). */
  burst(x: number, y: number, z: number, count: number, speed: number): void {
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.n;
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 4;
      this.pos[i * 3] = x;
      this.pos[i * 3 + 1] = y;
      this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = Math.cos(a) * r;
      this.vel[i * 3 + 1] = 1 + Math.random() * 3;
      this.vel[i * 3 + 2] = Math.sin(a) * r * 0.5 + speed * 0.6;
      this.life[i] = TUNING.fx.jetLife * (1.5 + Math.random());
    }
  }

  /** nozzles: Düsenpositionen in Weltkoordinaten. */
  update(dt: number, speed: number, nozzles: readonly THREE.Vector3[], emit: boolean): void {
    if (emit) {
      this.acc += dt * TUNING.fx.jetRate;
      while (this.acc >= 1) {
        this.acc -= 1;
        const src = nozzles[this.next % nozzles.length];
        const i = this.next;
        this.next = (this.next + 1) % this.n;
        this.pos[i * 3] = src.x;
        this.pos[i * 3 + 1] = src.y;
        this.pos[i * 3 + 2] = src.z;
        this.vel[i * 3] = (Math.random() - 0.5) * 1.5;
        this.vel[i * 3 + 1] = (Math.random() - 0.5) * 1.5;
        this.vel[i * 3 + 2] = 6 + speed * 0.5;
        this.life[i] = TUNING.fx.jetLife * (0.7 + Math.random() * 0.6);
      }
    }
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const p = i * 3;
      this.pos[p] += this.vel[p] * dt;
      this.pos[p + 1] += this.vel[p + 1] * dt;
      this.pos[p + 2] += this.vel[p + 2] * dt;
      const s = Math.max(0, this.life[i] / TUNING.fx.jetLife);
      this.dummy.position.copy(this.tmp.set(this.pos[p], this.pos[p + 1], this.pos[p + 2]));
      this.dummy.scale.setScalar(s * 1.3);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
