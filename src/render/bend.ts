// Kurven und Hügel als reine Optik: Vertices werden mit dem Abstand nach vorn quadratisch
// verschoben (Curved-World). Spurlogik und Kollision bleiben gerade; am Board ist der Versatz ~0.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { DEBUG } from '../debug/Debug';

/** Geteilte Uniforms: Biegung (x = seitlich, y = Hügel) und Zeit (für Wackel-Deko). */
export const bendUniforms = {
  uBend: { value: new THREE.Vector2() },
  uTime: { value: 0 },
  /** Schrauben-Rollen (Kipp-Wüste): x = Stärke (rad), y = Phase am Board, z = Wellenzahl (rad/m). */
  uRoll: { value: new THREE.Vector3() },
};

/** Roll-Winkel in d Metern vor dem Board (gleiche Formel wie im Shader). */
export function rollAt(d: number): number {
  const r = bendUniforms.uRoll.value;
  return r.x * (Math.sin(r.y + Math.min(d, TUNING.bend.maxDist) * r.z) - Math.sin(r.y));
}

/** Weltpunkt auf der CPU biegen (gleiche Formel wie im Shader, z. B. für die Lage der Sonne im Bild). */
export function bendPoint(v: THREE.Vector3): THREE.Vector3 {
  const d = Math.min(Math.max(-v.z, 0), TUNING.bend.maxDist);
  const a = rollAt(d);
  const ry = v.y - TUNING.roll.axisY;
  const x = v.x * Math.cos(a) - ry * Math.sin(a);
  const y = v.x * Math.sin(a) + ry * Math.cos(a) + TUNING.roll.axisY;
  const b = bendUniforms.uBend.value;
  return v.set(x + b.x * d * d, y + b.y * d * d, v.z);
}

/** GLSL: Weltposition biegen (erwartet vec4 w in Weltkoordinaten). */
export const BEND_GLSL = /* glsl */ `
  uniform vec2 uBend;
  uniform float uTime;
  uniform vec3 uRoll;
  vec4 bendWorld(vec4 w) {
    // Ab maxDist starr weiter (Kulisse am Horizont folgt dem Streckenende, fliegt nicht weg)
    float d = clamp(-w.z, 0.0, ${TUNING.bend.maxDist.toFixed(1)});
    // Schraube: alles vor dem Board dreht sich um die Fahrtachse, am Board 0 (Spurlogik bleibt gerade)
    if (uRoll.x != 0.0) {
      float ra = uRoll.x * (sin(uRoll.y + d * uRoll.z) - sin(uRoll.y));
      float cr = cos(ra); float sr = sin(ra);
      float ry = w.y - ${TUNING.roll.axisY.toFixed(2)};
      w.xy = vec2(w.x * cr - ry * sr, w.x * sr + ry * cr + ${TUNING.roll.axisY.toFixed(2)});
    }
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

/** Streckenabschnitte: gerade, Linkskurve, Rechtskurve, Bergauf, kleine Senke. */
type Episode = 'straight' | 'left' | 'right' | 'up' | 'dip' | 'leftUp' | 'rightUp';
const EPISODES: Episode[] = ['left', 'right', 'up', 'straight', 'leftUp', 'rightUp', 'dip', 'left', 'right', 'up'];

/**
 * Kurven und Hügel in klaren Abschnitten (statt Dauer-Wabern): jeder Abschnitt hat ein Ziel
 * (seitlich/Höhe), die Biegung gleitet weich hin. Nach unten nur wenig, damit Hindernisse sichtbar bleiben.
 */
export class BendDriver {
  private x = 0;
  private y = 0;
  private tx = 0;
  private ty = 0;
  private left = 0;
  private idx = 0;
  /** −1..1: aktuelle Kurvenstärke (für Kamera-Neigung). */
  curve = 0;
  /** −1..1: aktuelle Steigung. */
  hill = 0;

  update(dt: number, round: number, speed: number): void {
    const B = TUNING.bend;
    // Abschnitte laufen nach Strecke ab (schneller = Kurven kommen öfter)
    this.left -= dt * Math.max(8, speed);
    if (this.left <= 0) this.next(round);
    const k = 1 - Math.exp(-B.ease * dt);
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;
    this.curve = this.x;
    this.hill = this.y;
    const s = Math.min(B.maxScale, 1 + round * B.perRound);
    if (!DEBUG.bend) bendUniforms.uBend.value.set(0, 0);
    else bendUniforms.uBend.value.set(this.x * B.side * s, (this.y > 0 ? this.y * B.hill : this.y * B.dip) * s - B.horizonDrop);
  }

  private next(round: number): void {
    const B = TUNING.bend;
    const e = EPISODES[this.idx++ % EPISODES.length];
    // leichte Zufälligkeit in Stärke und Länge
    const amt = 0.65 + Math.random() * 0.35;
    this.tx = e === 'left' || e === 'leftUp' ? -amt : e === 'right' || e === 'rightUp' ? amt : 0;
    this.ty = e === 'up' ? amt : e === 'leftUp' || e === 'rightUp' ? amt * 0.7 : e === 'dip' ? -1 : 0;
    const len = e === 'straight' ? B.straightLength : B.episodeLength;
    this.left = len * (0.8 + Math.random() * 0.5) * (round === 0 && this.idx === 1 ? 0.5 : 1);
  }

  reset(): void {
    this.x = this.y = this.tx = this.ty = 0;
    this.left = TUNING.bend.straightLength * 0.6;
    this.idx = Math.floor(Math.random() * 3);
    this.curve = this.hill = 0;
    bendUniforms.uBend.value.set(0, -TUNING.bend.horizonDrop);
  }
}
