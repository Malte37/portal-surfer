// Kurven und Hügel als reine Optik: Vertices werden mit dem Abstand nach vorn quadratisch
// verschoben (Curved-World). Spurlogik und Kollision bleiben gerade; am Board ist der Versatz ~0.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { DEBUG } from '../debug/Debug';

/** Geteilte Uniforms: Biegung (x = seitlich, y = Hügel) und Zeit (für Wackel-Deko). */
export const bendUniforms = {
  uBend: { value: new THREE.Vector2() },
  uTime: { value: 0 },
};

/** GLSL: Weltposition biegen (erwartet vec4 w in Weltkoordinaten). */
export const BEND_GLSL = /* glsl */ `
  uniform vec2 uBend;
  uniform float uTime;
  vec4 bendWorld(vec4 w) {
    float d = max(0.0, -w.z);
    w.x += uBend.x * d * d;
    w.y += uBend.y * d * d;
    return w;
  }`;

/** Ersetzt die Projektion eines eingebauten Materials durch die gebogene. */
export function patchBend(shader: THREE.WebGLProgramParametersWithUniforms, extraWorld = ''): void {
  Object.assign(shader.uniforms, bendUniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${BEND_GLSL}`)
    .replace(
      '#include <project_vertex>',
      `vec4 bw = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        bw = instanceMatrix * bw;
      #endif
      bw = modelMatrix * bw;
      ${extraWorld}
      bw = bendWorld(bw);
      vec4 mvPosition = viewMatrix * bw;
      gl_Position = projectionMatrix * mvPosition;`,
    );
}

const patched = new WeakSet<THREE.Material>();

/** Material biegt schon selbst (z. B. Skin-Material) – nicht noch einmal patchen. */
export function markBent(mat: THREE.Material): void {
  patched.add(mat);
}

/** Material biegen (verkettet mit einem vorhandenen onBeforeCompile). */
export function bendMaterial<T extends THREE.Material>(mat: T): T {
  if (patched.has(mat) || mat instanceof THREE.ShaderMaterial) return mat;
  patched.add(mat);
  const prev = mat.onBeforeCompile.bind(mat);
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    patchBend(shader);
  };
  mat.customProgramCacheKey = () => prevKey() + '|bend';
  return mat;
}

/** Alle Materialien eines Teilbaums biegen (inkl. in userData hinterlegter Wechsel-Materialien). */
export function bendTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (Array.isArray(m)) m.forEach(bendMaterial);
    else if (m) bendMaterial(m);
    const solid = o.userData.solid as THREE.Material | undefined;
    if (solid) bendMaterial(solid);
  });
}

/** Langsam wandernde Kurven/Hügel; Stärke wächst mit der Runde. */
export class BendDriver {
  private t = 0;

  update(dt: number, round: number, speed: number): void {
    const B = TUNING.bend;
    // Zeit läuft mit dem Tempo – schneller = Kurven kommen öfter
    this.t += dt * (0.6 + speed / 40);
    const s = Math.min(B.maxScale, 1 + round * B.perRound);
    const x = Math.sin(this.t * 0.21) * 0.7 + Math.sin(this.t * 0.083 + 1.3) * 0.3;
    const y = Math.sin(this.t * 0.17 + 0.6) * 0.6 + Math.sin(this.t * 0.061) * 0.4;
    if (!DEBUG.bend) bendUniforms.uBend.value.set(0, 0);
    else bendUniforms.uBend.value.set(x * B.side * s, y * B.hill * s - B.horizonDrop);
  }

  reset(): void {
    this.t = 0;
    bendUniforms.uBend.value.set(0, -TUNING.bend.horizonDrop);
  }
}
