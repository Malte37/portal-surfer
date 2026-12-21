// Himmel (Verlauf, Sterne ↔ Wolken) hinter allem (Tiefe genau 1) + Silhouetten am Horizont.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { bendPoint } from './bend';
import { skinMaterial, skinView } from './skin';
import { visibleDim } from './materials';
import type { WorldConfig } from '../world/worlds/WorldConfig';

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
    uStyle: { value: 0 },
    /** Himmel kippen (Schrauben-Rollen der Kipp-Wüste), rad. */
    uSkyRoll: { value: 0 },
    /** Mond/Sonne: Lage im Bild (0..1) und Farbe des Scheins. */
    uSun: { value: new THREE.Vector2(0.6, 0.7) },
    uGlow: { value: new THREE.Color() },
    uGlowK: { value: TUNING.render.skyGlow },
    uRaster: { value: TUNING.render.skyRaster },
  };
  private readonly sun = new THREE.Vector3();
  private readonly glowA = new THREE.Color();
  private readonly glowB = new THREE.Color();
  private full: THREE.BufferGeometry;
  private readonly geos = new Map<string, THREE.BufferGeometry>();

  constructor(world: WorldConfig) {
    // Himmel: Vollbild-Fläche ganz hinten (Tiefe genau 1, sonst verdeckt er Mond und Sonne), füllt immer das ganze Bild
    this.sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uni,
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
        fragmentShader: `
          uniform vec3 uTop; uniform vec3 uHorizon; uniform float uNight; uniform float uTime; uniform float uAspect; uniform float uStyle; uniform float uSkyRoll;
          uniform vec2 uSun; uniform vec3 uGlow; uniform float uGlowK; uniform float uRaster;
          varying vec2 vUv;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            vec2 uv = vUv;
            if (uSkyRoll != 0.0) {
              vec2 q = (uv - 0.5) * vec2(uAspect, 1.0);
              float c = cos(-uSkyRoll); float s = sin(-uSkyRoll);
              q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
              uv = q / vec2(uAspect, 1.0) + 0.5;
            }
            if (abs(uStyle - 1.0) < 0.5) {
              // Pixel-Himmel: grobe Raster, Glitch-Nacht verschiebt ganze Zeilen
              float row = floor(uv.y * 90.0);
              float gl = step(0.93, fract(sin(row * 12.9 + floor(uTime * 6.0) * 7.1) * 4375.5)) * uNight;
              uv.x += gl * (fract(sin(row * 3.7 + floor(uTime * 6.0)) * 917.3) - 0.5) * 0.08;
            }
            float h = smoothstep(0.5, 1.0, uv.y);
            if (abs(uStyle - 1.0) < 0.5) h = floor(h * 12.0) / 12.0; // Farbstufen wie alte Konsolen
            // Horizont glüht, damit sich die Silhouetten abheben; nach oben ruhiger, satter Verlauf
            vec3 col = mix(uHorizon * 1.25, uTop, h);
            // Schein um Mond/Sonne, gedruckt wie im Comic: weicher Kern + Punktraster, das nach außen ausdünnt
            vec2 sd = (vUv - uSun) * vec2(uAspect, 1.0);
            float g = exp(-length(sd) * 3.2);
            vec2 rq = mat2(0.7071, -0.7071, 0.7071, 0.7071) * (vUv * vec2(uAspect, 1.0)) * 64.0;
            vec2 rc = fract(rq) - 0.5;
            bool px = abs(uStyle - 1.0) < 0.5;
            float rr = sqrt(g) * 0.62;
            float dotK = 1.0 - smoothstep(rr - 0.09, rr + 0.03, px ? max(abs(rc.x), abs(rc.y)) * 1.15 : length(rc));
            // Mischen statt addieren: auch helle Tage brennen nicht ins Weiße aus
            col = mix(col, uGlow, clamp((g * g * 1.1 + dotK * g * uRaster) * uGlowK, 0.0, 0.85));
            vec2 p = vec2(uv.x * uAspect, uv.y) * 60.0;
            // Sterne (Nacht)
            vec2 id = floor(p);
            float s = step(0.985, hash(id));
            float tw = 0.6 + 0.4 * sin(uTime * 3.0 + hash(id + 3.1) * 40.0);
            vec2 fp = fract(p) - 0.5;
            float d = abs(uStyle - 1.0) < 0.5 ? max(abs(fp.x), abs(fp.y)) * 1.6 : length(fp);
            vec3 starCol = abs(uStyle - 1.0) < 0.5 ? mix(vec3(1.0, 0.25, 0.95), vec3(0.3, 1.0, 1.0), hash(id + 7.7)) : vec3(1.0, 0.9, 1.0);
            col += starCol * s * tw * smoothstep(0.18, 0.0, d) * uNight * h;
            if (!(abs(uStyle - 1.0) < 0.5)) {
              // Weiche Wolkenbänder (Tag)
              float c = sin(uv.x * 9.0 + uTime * 0.05) * sin(uv.y * 23.0 + uv.x * 4.0);
              col = mix(col, vec3(1.0), (1.0 - uNight) * smoothstep(0.55, 1.0, c) * 0.35 * (1.0 - h * 0.5));
            } else {
              // Block-Wolken (Tag): Raster aus Rauschen, ziehen langsam
              vec2 cp = floor(vec2(uv.x * uAspect * 14.0 + uTime * 0.25, uv.y * 30.0));
              float n = hash(floor(cp / vec2(4.0, 2.0))) * 0.7 + hash(cp) * 0.3;
              float band = smoothstep(0.5, 0.62, uv.y) * smoothstep(0.95, 0.78, uv.y);
              col = mix(col, vec3(1.0), (1.0 - uNight) * step(0.86, n) * band * 0.7);
            }
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
        depthWrite: false,
        depthTest: true,
        fog: false,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 10; // als Letztes der festen Teile: nur Pixel rechnen, die wirklich Himmel zeigen

    this.full = this.prepare(world);
    this.skyline = new THREE.Mesh(this.full, skinMaterial('wave', { fog: false, far: true }));
    this.uni.uStyle.value = world.style;
    this.setGlow(world);
    this.skyline.position.set(0, -2, -TUNING.world.viewDistance - 8);
    this.skyline.frustumCulled = false;
    this.skyline.renderOrder = 5;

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

  private setGlow(world: WorldConfig): void {
    this.glowA.setHex(world.A.glow);
    this.glowB.setHex(world.B.glow);
  }

  /** Horizont einer Welt bauen (einmalig). */
  prepare(world: WorldConfig): THREE.BufferGeometry {
    let g = this.geos.get(world.id);
    if (!g) {
      g = world.art.backdrop();
      this.geos.set(world.id, g);
    }
    return g;
  }

  setWorld(world: WorldConfig): void {
    this.full = this.prepare(world);
    this.uni.uStyle.value = world.style;
    this.setGlow(world);
    this.updateViews();
  }

  /** Nur die sichtbare Dimension zeichnen (jeden Frame aufrufen). */
  updateViews(): void {
    this.skyline.geometry = skinView(this.full, visibleDim(), true);
  }

  /** Farben aus der Dimensions-Überblendung; night = 1 in A (Sterne), 0 in B (Wolken). */
  update(dt: number, top: THREE.Color, horizon: THREE.Color, night: number, camera: THREE.PerspectiveCamera, dimT: number, skyRoll = 0): void {
    this.uni.uSkyRoll.value = skyRoll;
    this.uni.uTop.value.copy(top);
    this.uni.uHorizon.value.copy(horizon);
    this.uni.uNight.value = night;
    this.uni.uTime.value += dt;
    this.uni.uAspect.value = camera.aspect;
    this.uni.uGlow.value.copy(this.glowA).lerp(this.glowB, dimT);
    // Mond/Sonne sitzt in der Horizont-Geometrie (siehe Strahlenfächer) – Lage im Bild nachführen
    bendPoint(this.sun.set(24, 44, this.skyline.position.z - 7)).project(camera);
    this.uni.uSun.value.set(this.sun.x * 0.5 + 0.5, this.sun.y * 0.5 + 0.5);
  }
}
