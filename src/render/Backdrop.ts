// Himmel (Verlauf, Sterne ↔ Wolken) hinter allem + Silhouetten am Horizont.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { skinMaterial } from './skin';
import { buildBackdrop } from '../world/worlds/pumpkinArt';

export class Backdrop {
  readonly sky: THREE.Mesh;
  readonly skyline: THREE.Mesh;
  /** Lichtstrahlen vom Mond (A) bzw. der Zucker-Sonne (B), additiv. */
  readonly rays: THREE.Mesh;
  private readonly uni = {
    uTop: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uNight: { value: 1 },
    uTime: { value: 0 },
    uAspect: { value: 1 },
  };

  constructor() {
    // Himmel: Vollbild-Fläche ganz hinten (Tiefe ≈ 1), füllt immer das ganze Bild
    this.sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uni,
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`,
        fragmentShader: `
          uniform vec3 uTop; uniform vec3 uHorizon; uniform float uNight; uniform float uTime; uniform float uAspect;
          varying vec2 vUv;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            float h = smoothstep(0.35, 1.0, vUv.y);
            vec3 col = mix(uHorizon, uTop, h);
            vec2 p = vec2(vUv.x * uAspect, vUv.y) * 60.0;
            // Sterne (Nacht)
            vec2 id = floor(p);
            float s = step(0.985, hash(id));
            float tw = 0.6 + 0.4 * sin(uTime * 3.0 + hash(id + 3.1) * 40.0);
            float d = length(fract(p) - 0.5);
            col += vec3(1.0, 0.9, 1.0) * s * tw * smoothstep(0.18, 0.0, d) * uNight * h;
            // Weiche Wolkenbänder (Tag)
            float c = sin(vUv.x * 9.0 + uTime * 0.05) * sin(vUv.y * 23.0 + vUv.x * 4.0) ;
            col = mix(col, vec3(1.0), (1.0 - uNight) * smoothstep(0.55, 1.0, c) * 0.35 * (1.0 - h * 0.5));
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
        depthWrite: false,
        depthTest: true,
        fog: false,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;

    this.skyline = new THREE.Mesh(buildBackdrop(), skinMaterial('wave', { fog: false }));
    this.skyline.position.set(0, -2, -TUNING.world.viewDistance - 8);
    this.skyline.frustumCulled = false;
    this.skyline.renderOrder = -5;

    // Strahlenfächer vom Himmelskörper (Position wie in buildBackdrop)
    const pos: number[] = [];
    const t: number[] = [];
    const side: number[] = [];
    const id: number[] = [];
    const mx = 24;
    const my = 46;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI / 2 + (i - 4) * 0.19 + Math.sin(i * 7.3) * 0.05;
      const len = 70 + Math.sin(i * 3.1) * 15;
      const w = 4 + (i % 3) * 3;
      const ex = mx + Math.cos(a) * len;
      const ey = my + Math.sin(a) * len;
      const nx = -Math.sin(a) * w;
      const ny = Math.cos(a) * w;
      // Dreieck: schmal am Mond, breit am Ende
      pos.push(mx, my, -7, ex - nx, ey - ny, -7, ex + nx, ey + ny, -7);
      t.push(0, 1, 1);
      side.push(0, -1, 1);
      id.push(i, i, i);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1));
    rg.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
    rg.setAttribute('aId', new THREE.Float32BufferAttribute(id, 1));
    this.rays = new THREE.Mesh(
      rg,
      new THREE.ShaderMaterial({
        uniforms: { uNight: this.uni.uNight, uTime: this.uni.uTime, uStrength: { value: TUNING.render.rays } },
        vertexShader: `
          attribute float aT; attribute float aSide; attribute float aId;
          varying float vT; varying float vSide; varying float vId;
          void main() { vT = aT; vSide = aSide; vId = aId; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uNight; uniform float uTime; uniform float uStrength;
          varying float vT; varying float vSide; varying float vId;
          void main() {
            float edge = 1.0 - smoothstep(0.0, 1.0, abs(vSide) / max(vT, 0.001));
            float fade = pow(1.0 - vT, 1.6) * smoothstep(0.0, 0.08, vT);
            float flick = 0.65 + 0.35 * sin(uTime * 0.6 + vId * 1.9);
            vec3 col = mix(vec3(1.0, 0.85, 0.95), vec3(0.75, 0.95, 1.0), uNight);
            gl_FragColor = vec4(col * edge * fade * flick * uStrength, 1.0);
          }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    this.rays.frustumCulled = false;
    this.rays.renderOrder = -4;
    this.skyline.add(this.rays);
  }

  /** Farben aus der Dimensions-Überblendung; night = 1 in A (Sterne), 0 in B (Wolken). */
  update(dt: number, top: THREE.Color, horizon: THREE.Color, night: number, aspect: number): void {
    this.uni.uTop.value.copy(top);
    this.uni.uHorizon.value.copy(horizon);
    this.uni.uNight.value = night;
    this.uni.uTime.value += dt;
    this.uni.uAspect.value = aspect;
  }
}
