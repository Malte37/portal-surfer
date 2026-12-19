// Tunnel-Sequenz hinter dem Portal: Röhre aus wirbelndem Licht (Spirale, Energieringe, Sterne),
// am Ende gleißendes Licht = neue Runde/Welt. Liegt in der Welt und fährt wie alles mit dem Tempo heran.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { BEND_GLSL, bendUniforms } from './bend';

const T = TUNING.tunnel;

export class Tunnel {
  readonly root = new THREE.Group();
  private readonly tube: THREE.Mesh;
  private readonly exit: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;
  /** z der Mündung (Eingang) und Länge. */
  private mouth = 999;
  private length = 1;
  /** 0..1: wie sehr der Spieler gerade im Tunnel ist (weich). */
  inside = 0;

  constructor() {
    const geo = new THREE.CylinderGeometry(T.radius, T.radius, 1, 28, 40, true);
    geo.rotateX(Math.PI / 2); // Achse entlang z, y=-0.5 → z=+0.5 (Mündung vorn beim Spieler)
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        ...bendUniforms,
        uTime: bendUniforms.uTime,
        uColA: { value: new THREE.Color(T.colorA) },
        uColB: { value: new THREE.Color(T.colorB) },
        uMouth: { value: 0 },
        uLen: { value: 1 },
      },
      vertexShader: /* glsl */ `
        ${BEND_GLSL}
        varying vec2 vUv;
        varying float vZ;
        void main() {
          vUv = uv;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vZ = w.z;
          gl_Position = projectionMatrix * viewMatrix * bendWorld(w);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColA; uniform vec3 uColB;
        uniform float uMouth; uniform float uLen;
        varying vec2 vUv;
        varying float vZ;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float a = vUv.x;
          // 0 an der Mündung, 1 am Ausgang
          float k = clamp((uMouth - vZ) / uLen, 0.0, 1.0);
          // Spiralbänder, die sich nach innen drehen
          float s = fract(a * 5.0 + vZ * 0.045 + uTime * 0.9);
          float band = smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.42, 0.55, s));
          vec3 col = mix(uColA, uColB, 0.5 + 0.5 * sin(a * 6.2832 * 2.0 + vZ * 0.08 - uTime * 2.0));
          vec3 c = col * (0.1 + band * 0.55);
          // Energieringe rasen vorbei
          float ring = fract(vZ * 0.12 + uTime * 2.6);
          c += vec3(1.0, 0.95, 1.0) * smoothstep(0.93, 1.0, ring) * 0.45;
          // Sternenfunken
          vec2 cell = floor(vec2(a * 80.0, vZ * 1.5));
          float st = step(0.985, hash(cell));
          c += vec3(0.8) * st * (0.5 + 0.4 * sin(uTime * 9.0 + hash(cell + 3.0) * 30.0));
          // Leuchtender Rand der Mündung, gleißendes Licht zum Ausgang hin
          c += col * smoothstep(0.05, 0.0, k) * 0.9;
          c = mix(c, vec3(0.75, 0.8, 0.95), smoothstep(0.8, 1.0, k) * 0.6);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.tube = new THREE.Mesh(geo, this.mat);
    this.tube.frustumCulled = false;
    // Licht am Ende: heller Kern, Strahlenkranz in den Tunnelfarben, dreht sich
    const exitMat = new THREE.ShaderMaterial({
      uniforms: { ...bendUniforms, uColA: this.mat.uniforms.uColA, uColB: this.mat.uniforms.uColB },
      vertexShader: /* glsl */ `
        ${BEND_GLSL}
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0));
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uColA; uniform vec3 uColB;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          float a = atan(p.y, p.x);
          float rays = 0.5 + 0.5 * sin(a * 9.0 + uTime * 2.5 - r * 6.0);
          vec3 edge = mix(uColA, uColB, 0.5 + 0.5 * sin(a * 2.0 + uTime));
          vec3 c = mix(vec3(0.95, 0.95, 1.0), edge * (0.35 + rays * 0.45), smoothstep(0.15, 0.95, r));
          c *= 0.85;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.exit = new THREE.Mesh(new THREE.CircleGeometry(T.radius * 1.02, 28), exitMat);
    this.exit.frustumCulled = false;
    this.root.add(this.tube, this.exit);
    this.root.visible = false;
  }

  /** Tunnel beginnt bei z = mouth (negativ = vor dem Spieler) und ist `length` m lang. */
  spawn(mouth: number, length: number): void {
    this.mouth = mouth;
    this.length = Math.max(1, length);
    this.root.visible = true;
    this.place();
  }

  setColors(a: number, b: number): void {
    (this.mat.uniforms.uColA.value as THREE.Color).setHex(a);
    (this.mat.uniforms.uColB.value as THREE.Color).setHex(b);
  }

  private place(): void {
    this.tube.scale.set(1, 1, this.length);
    this.tube.position.set(0, T.centerY, this.mouth - this.length / 2);
    this.exit.position.set(0, T.centerY, this.mouth - this.length);
    this.mat.uniforms.uMouth.value = this.mouth;
    this.mat.uniforms.uLen.value = this.length;
  }

  update(dz: number, dt: number): void {
    let goal = 0;
    if (this.root.visible) {
      this.mouth += dz;
      this.place();
      const exitZ = this.mouth - this.length;
      goal = this.mouth > 0 && exitZ < 0 ? 1 : 0;
      // Ausgang hinter der Kamera: weg damit
      if (exitZ > TUNING.camera.distance + 2) this.root.visible = false;
    }
    this.inside += (goal - this.inside) * Math.min(1, dt * 6);
  }

  hide(): void {
    this.root.visible = false;
    this.mouth = 999;
    this.inside = 0;
  }
}
