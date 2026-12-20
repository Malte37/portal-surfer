// Dimensions-Materialien: Farbe wechselt per Welle (onBeforeCompile), Ghost-Material.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import type { Dim } from '../world/Collision';

/** Globale Uniforms der Welle – von allen Dimensions-Materialien geteilt. */
export const waveUniforms = {
  uWaveOrigin: { value: new THREE.Vector3() },
  uWaveRadius: { value: 1e6 },
  uFrom: { value: 0 },
  uTo: { value: 0 },
};

const dimValue = (d: Dim): number => (d === 'A' ? 0 : 1);

/** Steuert die Welle vom Board bis zum Horizont. */
export class DimensionWave {
  private t = 1;

  reset(d: Dim): void {
    waveUniforms.uFrom.value = waveUniforms.uTo.value = dimValue(d);
    waveUniforms.uWaveRadius.value = 1e6;
    this.t = 1;
  }

  start(to: Dim, origin: THREE.Vector3): void {
    // Bisherige Zieldimension wird zur Ausgangsdimension
    waveUniforms.uFrom.value = waveUniforms.uTo.value;
    waveUniforms.uTo.value = dimValue(to);
    waveUniforms.uWaveOrigin.value.copy(origin);
    waveUniforms.uWaveRadius.value = 0;
    this.t = 0;
  }

  /** Fortschritt 0..1 (für Hintergrund-Überblendung). */
  get progress(): number {
    return this.t;
  }

  update(dt: number): void {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / TUNING.dimension.waveDuration);
    waveUniforms.uWaveRadius.value = this.t >= 1 ? 1e6 : this.t * TUNING.dimension.waveRadius;
    if (this.t >= 1) waveUniforms.uFrom.value = waveUniforms.uTo.value;
  }
}

/** Patcht ein Material so, dass seine Grundfarbe zwischen A und B je nach Welle wechselt. */
export function dimMaterial<T extends THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>(mat: T, colorA: number, colorB: number): T {
  const uColA = { value: new THREE.Color(colorA) };
  const uColB = { value: new THREE.Color(colorB) };
  mat.userData.dimColors = { a: uColA.value, b: uColB.value };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, waveUniforms, { uColA, uColB });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDimWorld;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 dimWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          dimWp = instanceMatrix * dimWp;
        #endif
        vDimWorld = (modelMatrix * dimWp).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vDimWorld;
        uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo;
        uniform vec3 uColA; uniform vec3 uColB;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float dimT = distance(vDimWorld, uWaveOrigin) < uWaveRadius ? uTo : uFrom;
        // Leuchtender Saum an der Wellenfront
        float front = 1.0 - smoothstep(0.0, 4.0, abs(distance(vDimWorld, uWaveOrigin) - uWaveRadius));
        diffuseColor.rgb = mix(uColA, uColB, dimT) + front * 0.8;`,
      );
  };
  mat.customProgramCacheKey = () => 'dimMat';
  return mat;
}

/** Durchsichtiger Fresnel-Umriss für Hindernisse der anderen Dimension. */
export function ghostMaterial(color: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0.1 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
        gl_FragColor = vec4(uColor, uOpacity + rim * 0.9);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
