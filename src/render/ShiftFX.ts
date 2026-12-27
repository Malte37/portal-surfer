// Dimensionssprung in 3D: Riss-Kugel (Membran zwischen den Welten, wabenartiges Gitter), Bodenwelle
// unter dem Board und Splitter der alten Realität, die davonfliegen und zerfallen. Drei Draw Calls, nur kurz sichtbar.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { BEND_GLSL, bendUniforms } from './bend';

const S = TUNING.shiftFx;

interface Shard {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  rx: number; ry: number; rz: number;
  sx: number; sy: number; sz: number;
  size: number;
}

export class ShiftFX {
  readonly root = new THREE.Group();
  private readonly sphere: THREE.Mesh;
  private readonly sphereMat: THREE.ShaderMaterial;
  private readonly ripple: THREE.Mesh;
  private readonly rippleMat: THREE.ShaderMaterial;
  private readonly shards: THREE.InstancedMesh;
  private readonly shardMat: THREE.MeshBasicMaterial;
  private readonly list: Shard[] = [];
  private readonly dummy = new THREE.Object3D();
  private t = 1;
  private strong = 0;
  private originX = 0;
  private rnd: () => number;

  constructor(rnd: () => number = Math.random) {
    this.rnd = rnd;
    const common = {
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    };
    // Riss-Kugel: Fresnel-Rand, Wabengitter, Blitzadern, zerfällt von innen
    this.sphereMat = new THREE.ShaderMaterial({
      ...common,
      uniforms: { ...bendUniforms, uT: { value: 1 }, uCol: { value: new THREE.Color() }, uOld: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `
        ${BEND_GLSL}
        varying vec3 vN; varying vec3 vView; varying vec3 vObj;
        void main() {
          vObj = position;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vView = normalize(cameraPosition - w.xyz);
          gl_Position = projectionMatrix * viewMatrix * bendWorld(w);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT; uniform float uTime; uniform vec3 uCol; uniform vec3 uOld;
        varying vec3 vN; varying vec3 vView; varying vec3 vObj;
        void main() {
          float f = pow(1.0 - abs(dot(normalize(vN), vView)), 2.2);
          // Wabengitter auf der Kugel
          vec3 p = normalize(vObj);
          vec2 uv = vec2(atan(p.z, p.x) * 3.0, asin(p.y) * 6.0);
          vec2 g = abs(fract(uv + vec2(0.5 * floor(uv.y), 0.0)) - 0.5);
          float grid = smoothstep(0.42, 0.5, max(g.x, g.y));
          // Blitzadern
          float bolt = smoothstep(0.96, 1.0, sin(uv.x * 7.0 + sin(uv.y * 5.0 + uTime * 30.0) * 2.0));
          float life = 1.0 - uT;
          vec3 c = uCol * (f * 0.9 + grid * 0.45) + uOld * bolt * 0.6 + vec3(1.0) * pow(f, 6.0) * 0.35;
          gl_FragColor = vec4(c * life * life, 1.0);
        }`,
    });
    this.sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), this.sphereMat);
    this.sphere.frustumCulled = false;

    // Bodenwelle: Ring, der über die Fahrbahn rast, mit Interferenzlinien
    this.rippleMat = new THREE.ShaderMaterial({
      ...common,
      uniforms: { ...bendUniforms, uT: { value: 1 }, uCol: { value: new THREE.Color() } },
      vertexShader: /* glsl */ `
        ${BEND_GLSL}
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0));
        }`,
      fragmentShader: /* glsl */ `
        uniform float uT; uniform float uTime; uniform vec3 uCol;
        varying vec2 vUv;
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float front = exp(-pow((r - 0.92) * 14.0, 2.0));
          float lines = (0.5 + 0.5 * sin(r * 60.0 - uTime * 40.0)) * smoothstep(0.92, 0.3, r) * smoothstep(0.0, 0.5, r);
          float life = 1.0 - uT;
          vec3 c = uCol * (front * 1.6 + lines * 0.25) + vec3(1.0) * front * 0.4;
          gl_FragColor = vec4(c * life, 1.0);
        }`,
    });
    const rg = new THREE.PlaneGeometry(2, 2, 8, 8);
    rg.rotateX(-Math.PI / 2);
    this.ripple = new THREE.Mesh(rg, this.rippleMat);
    this.ripple.frustumCulled = false;

    // Splitter: flache Dreiecke in der Farbe der alten Dimension
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.6, 0, -0.45, -0.35, 0, 0.5, -0.3, 0.05], 3));
    sg.computeVertexNormals();
    this.shardMat = new THREE.MeshBasicMaterial({ ...common, color: 0xffffff, opacity: 1, fog: false });
    this.shards = new THREE.InstancedMesh(sg, this.shardMat, S.shards);
    this.shards.frustumCulled = false;
    this.shards.count = 0;
    for (let i = 0; i < S.shards; i++) this.list.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, sz: 0, size: 1 });

    this.root.add(this.sphere, this.ripple, this.shards);
    this.root.visible = false;
  }

  /** Sprung auslösen: neue und alte Dimensionsfarbe, strong = Perfect. */
  trigger(x: number, colNew: number, colOld: number, strong: boolean): void {
    this.t = 0;
    this.strong = strong ? 1 : 0;
    this.originX = x;
    (this.sphereMat.uniforms.uCol.value as THREE.Color).setHex(colNew);
    (this.sphereMat.uniforms.uOld.value as THREE.Color).setHex(colOld);
    (this.rippleMat.uniforms.uCol.value as THREE.Color).setHex(colNew);
    this.shardMat.color.setHex(colOld);
    const r = this.rnd;
    for (const s of this.list) {
      // Splitter starten auf einer Schale um den Fahrer und fliegen nach außen/hinten weg
      const a = r() * Math.PI * 2;
      const e = (r() - 0.3) * 1.2;
      const d = 0.8 + r() * 1.6;
      const dx = Math.cos(a) * Math.cos(e);
      const dy = Math.sin(e);
      const dz = Math.sin(a) * Math.cos(e);
      s.x = x + dx * d;
      s.y = 1 + dy * d;
      s.z = dz * d;
      const v = S.shardSpeed * (0.6 + r() * 0.8) * (1 + this.strong * 0.4);
      s.vx = dx * v;
      s.vy = dy * v + 2;
      s.vz = dz * v + 6;
      s.rx = r() * 6;
      s.ry = r() * 6;
      s.rz = r() * 6;
      s.sx = (r() - 0.5) * 18;
      s.sy = (r() - 0.5) * 18;
      s.sz = (r() - 0.5) * 18;
      s.size = 0.25 + r() * 0.45;
    }
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
  }

  update(dt: number, dz: number): void {
    if (!this.root.visible) return;
    this.t += dt / S.duration;
    if (this.t >= 1) {
      this.root.visible = false;
      return;
    }
    const t = this.t;
    const e = 1 - (1 - t) * (1 - t) * (1 - t);
    this.sphereMat.uniforms.uT.value = t;
    this.rippleMat.uniforms.uT.value = t;
    // Kugel bläht sich vom Fahrer aus auf (mit der Welt mitgezogen)
    const R = 0.8 + e * S.sphereRadius * (1 + this.strong * 0.35);
    this.sphere.scale.setScalar(R);
    this.sphere.position.set(this.originX, 1, 0);
    const RR = 0.5 + e * S.rippleRadius;
    this.ripple.scale.set(RR, 1, RR);
    this.ripple.position.set(this.originX, 0.05, 0);
    // Splitter: fliegen, drehen sich, schrumpfen
    const k = 1 - t;
    let n = 0;
    for (const s of this.list) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += (s.vz * dt) + dz;
      s.vy -= 6 * dt;
      s.rx += s.sx * dt;
      s.ry += s.sy * dt;
      s.rz += s.sz * dt;
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.rx, s.ry, s.rz);
      this.dummy.scale.setScalar(s.size * k);
      this.dummy.updateMatrix();
      this.shards.setMatrixAt(n++, this.dummy.matrix);
    }
    this.shards.count = n;
    this.shards.instanceMatrix.needsUpdate = true;
    this.shardMat.opacity = k;
  }
}
