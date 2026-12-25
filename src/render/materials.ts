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

/** Welche Dimension gilt gerade überall (0 = A, 1 = B)? 2 = die Welle läuft noch, beide sind zu sehen. */
export function visibleDim(): 0 | 1 | 2 {
  const { uFrom, uTo } = waveUniforms;
  return uFrom.value !== uTo.value ? 2 : uTo.value > 0.5 ? 1 : 0;
}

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

  /** 0 = A, 1 = B, dazwischen während der Welle. */
  get dimT(): number {
    const { uFrom, uTo } = waveUniforms;
    return uFrom.value + (uTo.value - uFrom.value) * this.t;
  }

  update(dt: number): void {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / TUNING.dimension.waveDuration);
    waveUniforms.uWaveRadius.value = this.t >= 1 ? 1e6 : this.t * TUNING.dimension.waveRadius;
    if (this.t >= 1) waveUniforms.uFrom.value = waveUniforms.uTo.value;
  }
}

/** Patcht ein Material so, dass seine Grundfarbe zwischen A und B je nach Welle wechselt. */
export function dimMaterial<T extends THREE.MeshLambertMaterial | THREE.MeshBasicMaterial>(mat: T, colorA: number, colorB: number): T {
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

/** Grind-Rail: Streifen in Weltfarben (Spirale wie Zuckerstange oder Pixel-Blöcke), wechselt mit der Welle. */
export const railUniforms = {
  uRailA1: { value: new THREE.Color() },
  uRailA2: { value: new THREE.Color() },
  uRailB1: { value: new THREE.Color() },
  uRailB2: { value: new THREE.Color() },
  uRailStyle: { value: 0 },
  uRailPulse: { value: 1 },
};

export function railMaterial(axisY: number): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, waveUniforms, railUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRl; varying vec3 vRw;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRl = transformed; vRw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRl; varying vec3 vRw;
        uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo;
        uniform vec3 uRailA1; uniform vec3 uRailA2; uniform vec3 uRailB1; uniform vec3 uRailB2;
        uniform float uRailStyle; uniform float uRailPulse;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float dimT = distance(vRw, uWaveOrigin) < uWaveRadius ? uTo : uFrom;
        float ang = atan(vRl.y - ${axisY.toFixed(3)}, vRl.x) / 6.2832;
        float x = abs(uRailStyle - 1.0) > 0.5 ? vRw.z * 1.4 + ang : vRw.z * 1.1;
        float f = fract(x);
        float w = max(fwidth(x), 1e-3);
        float s = smoothstep(0.5 - w, 0.5 + w, f) - smoothstep(1.0 - w, 1.0, f);
        vec3 c = mix(mix(uRailA1, uRailB1, dimT), mix(uRailA2, uRailB2, dimT), s);
        // Pixel: dunkle Fugen zwischen den Blöcken
        float seam = abs(uRailStyle - 1.0) > 0.5 ? 0.0 : smoothstep(w * 2.0, 0.0, min(f, 1.0 - f));
        diffuseColor.rgb = c * (1.0 - seam * 0.6) * uRailPulse;`,
      );
  };
  mat.customProgramCacheKey = () => 'railMat';
  return mat;
}

/** Rail-Farben der Welt setzen. */
export function setRailColors(A: [number, number], B: [number, number], style: number): void {
  railUniforms.uRailA1.value.setHex(A[0]);
  railUniforms.uRailA2.value.setHex(A[1]);
  railUniforms.uRailB1.value.setHex(B[0]);
  railUniforms.uRailB2.value.setHex(B[1]);
  railUniforms.uRailStyle.value = style;
}

/** Seitenwand-Stil der Welt (0 = Kürbis: Friedhofsmauer / Waffel, 1 = Pixel: Blöcke / Neon-Gitter, 2 = Uhrwerk: Messing / Rost). */
export const wallUniforms = {
  uWallStyle: { value: 0 },
  uWallEdgeA: { value: new THREE.Color() },
  uWallEdgeB: { value: new THREE.Color() },
  uWallArrow: { value: new THREE.Color() },
  uWallPulse: { value: 1 },
};

/** Material der Seitenwand: Muster in Weltkoordinaten (streckt sich nicht), Leuchtpfeile auf Fahrhöhe. */
export function wallMaterial(height: number, rideY: number): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, waveUniforms, wallUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWl; varying vec3 vWw;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWl = transformed; vWw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWl; varying vec3 vWw;
        uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo;
        uniform float uWallStyle; uniform vec3 uWallEdgeA; uniform vec3 uWallEdgeB; uniform vec3 uWallArrow; uniform float uWallPulse;
        float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float dimT = distance(vWw, uWaveOrigin) < uWaveRadius ? uTo : uFrom;
        float y = vWl.y;
        vec2 uv = vec2(vWw.z, y);
        vec3 a; vec3 b;
        if (uWallStyle < 0.5) {
          // A: Friedhofsmauer – versetzte Steinquader, Moos unten
          vec2 q = uv * vec2(1.1, 2.0);
          q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
          vec2 f = fract(q);
          float h = wHash(floor(q));
          float mortar = clamp(step(f.x, 0.05) + step(f.y, 0.08), 0.0, 1.0);
          a = mix(vec3(0.2, 0.16, 0.28), vec3(0.34, 0.28, 0.42), h) * (1.0 - mortar * 0.65);
          a = mix(a, vec3(0.12, 0.3, 0.14), smoothstep(0.9, 0.0, y) * (0.3 + 0.4 * h));
          // B: Waffel – Rautengitter
          vec2 w = uv * 2.4;
          vec2 d = abs(fract(vec2(w.x + w.y, w.x - w.y) * 0.5) - 0.5);
          float ridge = smoothstep(0.1, 0.0, min(d.x, d.y));
          b = mix(vec3(0.82, 0.52, 0.24), vec3(1.0, 0.82, 0.5), ridge);
        } else if (uWallStyle > 5.5) {
          // A: Kristallwand mit Lichtadern, B: Basalt, durch den Glut bricht
          vec2 q = uv * vec2(0.8, 1.1) + vec2(sin(y * 1.9), sin(uv.x * 1.1)) * 0.22;
          q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
          vec2 f = min(fract(q), 1.0 - fract(q));
          float h = wHash(floor(q));
          float vein = smoothstep(0.05, 0.0, min(f.x, f.y));
          float facet = step(fract(q.x) , fract(q.y));
          a = mix(vec3(0.2, 0.15, 0.48), vec3(0.34, 0.26, 0.7), h * 0.6 + facet * 0.4);
          a = mix(a, vec3(0.45, 0.95, 1.0), vein);
          b = mix(vec3(0.12, 0.08, 0.09), vec3(0.24, 0.16, 0.15), h * 0.6 + facet * 0.4);
          b = mix(b, vec3(1.0, 0.72, 0.25), vein);
        } else if (uWallStyle > 4.5) {
          // A: Tempelmauer aus Quadern mit Moos und hängenden Ranken, B: dunkelrote Wand mit Goldfries und Edelsteinen
          vec2 q = uv * vec2(0.7, 1.4);
          q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
          vec2 f = fract(q);
          float h = wHash(floor(q));
          float gap = clamp(step(f.x, 0.04) + step(f.y, 0.07), 0.0, 1.0);
          a = mix(vec3(0.6, 0.56, 0.4), vec3(0.78, 0.7, 0.5), h) * (1.0 - gap * 0.5);
          a = mix(a, vec3(0.25, 0.5, 0.2), smoothstep(1.1, 0.1, y + h * 0.6) * 0.85);
          float vine = wHash(vec2(floor(uv.x * 2.0), 4.0));
          a = mix(a, vec3(0.16, 0.45, 0.2), step(abs(fract(uv.x * 2.0) - 0.5 + sin(y * 5.0) * 0.12), 0.14) * step(0.45, vine) * step(${height.toFixed(2)} - y, vine * 2.2));
          b = mix(vec3(0.42, 0.07, 0.12), vec3(0.52, 0.1, 0.15), h) * (1.0 - gap * 0.4);
          vec2 g = abs(fract(uv * vec2(1.0, 1.0)) - 0.5);
          float fries = step(abs(y - ${(height * 0.82).toFixed(2)}), 0.2);
          float ro = g.x + abs(y - ${(height * 0.82).toFixed(2)}) * 1.6;
          b = mix(b, vec3(0.95, 0.72, 0.2), fries);
          b = mix(b, wHash(vec2(floor(uv.x), 2.0)) < 0.5 ? vec3(0.1, 0.8, 0.5) : vec3(0.9, 0.12, 0.25), step(ro, 0.22) * fries);
          b = mix(b, vec3(0.9, 0.66, 0.18), step(g.x, 0.05) * step(y, ${(height * 0.72).toFixed(2)}));
        } else if (uWallStyle > 3.5) {
          // A: geschichteter Sandstein mit Rillen, B: derselbe Stein unter Wasser, mit Korallen und Seepocken
          float sy = y + sin(uv.x * 0.7) * 0.15;
          float sl = floor(sy * 2.5);
          float h = wHash(vec2(sl, floor(uv.x * 0.25)));
          a = mix(vec3(0.86, 0.48, 0.24), vec3(0.98, 0.7, 0.42), h);
          a = mix(a, vec3(0.9, 0.34, 0.52), step(0.85, wHash(vec2(sl, 3.0))) * 0.55);
          a *= 1.0 - smoothstep(0.05, 0.0, fract(sy * 2.5)) * 0.3;
          b = mix(vec3(0.12, 0.26, 0.42), vec3(0.18, 0.36, 0.5), h);
          vec2 cq = uv * 2.2;
          float coral = step(0.7, wHash(floor(cq))) * smoothstep(0.45, 0.2, length(fract(cq) - 0.5));
          vec3 cc = wHash(floor(cq) + 1.3) < 0.5 ? vec3(0.95, 0.4, 0.55) : vec3(0.25, 0.9, 0.8);
          b = mix(b, cc, coral * smoothstep(1.6, 0.0, y));
        } else if (uWallStyle > 2.5) {
          // A: gestapelte bunte Holzklötze mit Fase, B: dunkle Schrankwand mit Krallenspuren, Schleim tropft von oben
          vec2 q = uv * vec2(0.9, 1.3);
          q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
          vec2 cell = floor(q);
          vec2 f = abs(fract(q) - 0.5);
          float h = wHash(cell);
          float bev = smoothstep(0.38, 0.5, max(f.x, f.y));
          vec3 toy = h < 0.33 ? vec3(0.91, 0.25, 0.24) : h < 0.66 ? vec3(1.0, 0.79, 0.24) : vec3(0.18, 0.49, 0.88);
          a = toy * (1.0 - bev * 0.35) + vec3(0.15) * step(0.43, max(f.x, f.y)) * step(max(f.x, f.y), 0.46);
          float plank = fract(uv.x * 0.6);
          b = vec3(0.1, 0.09, 0.2) * (0.85 + 0.3 * wHash(vec2(floor(uv.x * 0.6), 1.0))) * (1.0 - smoothstep(0.03, 0.0, min(plank, 1.0 - plank)) * 0.5);
          float claw = smoothstep(0.04, 0.0, abs(fract(uv.x * 1.6 + y * 0.35) - 0.5) - 0.44) * step(0.65, wHash(vec2(floor(uv.x * 0.4), 7.0))) * step(abs(y - 1.4), 0.6);
          b += vec3(0.35, 0.3, 0.5) * claw;
          float drip = wHash(vec2(floor(uv.x * 3.0), 2.0));
          b = mix(b, vec3(0.35, 0.95, 0.25), step(${height.toFixed(2)} - y, 0.25 + drip * drip * 1.2) * step(0.3, drip));
        } else if (uWallStyle > 1.5) {
          // A: genietete Messingplatten mit Zahnrad-Fries, B: Rostplatten, Moos wächst von unten
          vec2 q = uv * vec2(0.8, 1.2);
          vec2 cell = floor(q);
          vec2 f = fract(q);
          float h = wHash(cell);
          float seam = clamp(step(f.x, 0.04) + step(f.y, 0.06), 0.0, 1.0);
          float rivet = smoothstep(0.07, 0.03, length((abs(f - 0.5) - vec2(0.4, 0.38)) * vec2(1.25, 0.83)));
          a = mix(vec3(0.62, 0.44, 0.16), vec3(0.8, 0.6, 0.24), h) * (1.0 - seam * 0.55) + vec3(0.35, 0.28, 0.12) * rivet;
          float fr = step(abs(y - ${(height * 0.82).toFixed(2)}), 0.14);
          a = mix(a, vec3(0.14, 0.18, 0.3), fr * step(0.5, fract(uv.x * 2.5)));
          float rn = wHash(floor(uv * 3.0)) * wHash(floor(uv * 0.9 + 3.1));
          b = mix(vec3(0.42, 0.18, 0.07), vec3(0.64, 0.3, 0.12), rn + 0.2 * h) * (1.0 - seam * 0.5);
          b = mix(b, vec3(0.28, 0.44, 0.18), smoothstep(1.2, 0.2, y + wHash(vec2(floor(uv.x * 4.0), 1.0)) * 0.8));
        } else {
          // A: Erd- und Grasblöcke, B: schwarze Glitch-Fläche mit Neon-Gitter
          vec2 q = uv * 1.8;
          vec2 cell = floor(q);
          vec2 f = abs(fract(q) - 0.5);
          float edge = smoothstep(0.42, 0.5, max(f.x, f.y));
          vec3 dirt = y > ${(height - 0.56).toFixed(2)} ? vec3(0.23, 0.72, 0.32) : (cell.y < 1.0 ? vec3(0.4, 0.4, 0.48) : vec3(0.45, 0.3, 0.18));
          a = dirt * (0.8 + 0.3 * wHash(cell)) * (1.0 - edge * 0.45);
          b = vec3(0.03, 0.0, 0.06) + uWallEdgeB * edge * 0.8;
        }
        // Muster-Farben sind sRGB-Werte: in den linearen Farbraum (wie die Uniform-Farben)
        vec3 col = pow(mix(a, b, dimT), vec3(2.2));
        // Leuchtpfeile auf Fahrhöhe: zeigen nach vorn, „hier entlang“
        float dy = abs(y - ${rideY.toFixed(2)});
        float v = fract(vWw.z * 0.32 + dy * 0.42);
        float arrow = smoothstep(0.09, 0.0, abs(v - 0.5)) * step(dy, 0.75);
        col = mix(col, uWallArrow * 1.4, arrow * 0.85 * uWallPulse);
        // Leuchtende Oberkante in Weltfarbe
        col += mix(uWallEdgeA, uWallEdgeB, dimT) * smoothstep(${(height - 0.18).toFixed(2)}, ${height.toFixed(2)}, y) * 1.2;
        diffuseColor.rgb = col;`,
      );
  };
  mat.customProgramCacheKey = () => 'wallMat';
  return mat;
}

export function setWallStyle(style: number, edgeA: number, edgeB: number, arrow: number): void {
  wallUniforms.uWallStyle.value = style;
  wallUniforms.uWallEdgeA.value.setHex(edgeA);
  wallUniforms.uWallEdgeB.value.setHex(edgeB);
  wallUniforms.uWallArrow.value.setHex(arrow);
}
