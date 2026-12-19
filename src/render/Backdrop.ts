// Himmel (Verlauf, Sterne ↔ Wolken) hinter allem + Silhouetten am Horizont.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { skinMaterial } from './skin';
import { buildBackdrop } from '../world/worlds/pumpkinArt';

export class Backdrop {
  readonly sky: THREE.Mesh;
  readonly skyline: THREE.Mesh;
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
