// Speedlines am Bildrand: ein InstancedMesh, ein Draw Call.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';

interface Line {
  x: number;
  y: number;
  z: number;
}

export class SpeedLines {
  readonly mesh: THREE.InstancedMesh;
  private readonly lines: Line[] = [];
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();

  constructor(private readonly rnd: () => number = Math.random) {
    const n = TUNING.fx.speedLineCount;
    const geo = new THREE.BoxGeometry(0.025, 0.025, 1);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      const l: Line = { x: 0, y: 0, z: 0 };
      this.respawn(l, -this.rnd() * 60);
      this.lines.push(l);
    }
  }

  private respawn(l: Line, z: number): void {
    // Auf einem Bogen über und neben der Fahrbahn
    const a = (-0.15 + this.rnd() * 1.3) * Math.PI;
    const r = 3.5 + this.rnd() * 4;
    l.x = Math.cos(a) * r;
    l.y = 1.2 + Math.sin(a) * r;
    l.z = z;
  }

  update(dt: number, speed: number): void {
    const f = Math.min(1, Math.max(0, (speed - TUNING.fx.speedLinesFrom) / (TUNING.speed.max - TUNING.fx.speedLinesFrom)));
    this.mat.opacity = 0.15 + f * 0.45;
    this.mesh.visible = speed > TUNING.fx.speedLinesFrom * 0.85;
    if (!this.mesh.visible) return;
    const len = 2 + f * 6;
    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i];
      l.z += speed * 1.6 * dt;
      if (l.z > 6) this.respawn(l, -50 - this.rnd() * 10);
      this.dummy.position.set(l.x, l.y, l.z);
      this.dummy.scale.set(1, 1, len);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
