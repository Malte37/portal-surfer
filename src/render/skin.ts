// Comic-Skins: viele Primitive mit Farbe, Leuchten und Dimension pro Vertex in EINE Geometrie
// (1 Draw Call), Toon-Licht in 3 Stufen, Outline als „Inverted Hull“ in derselben Geometrie.
// Dimension pro Vertex: 0 = nur A, 1 = nur B, 2 = beide. Das Material blendet je nach Welle aus.
import * as THREE from 'three';
import { waveUniforms } from './materials';
import { bendUniforms, BEND_GLSL, markBent } from './bend';
import { TUNING } from '../config/tuning';

/** Geteilt: Randlicht-Farbe je Dimension (Welt setzt sie), Stärke und Boden-Abdunklung. */
export const skinUniforms = {
  uRimA: { value: new THREE.Color(0xff9a3c) },
  uRimB: { value: new THREE.Color(0x7fe8ff) },
  uRim: { value: TUNING.render.rim },
  uAo: { value: TUNING.render.groundAo },
  uSpecA: { value: TUNING.render.specA },
  uSpecB: { value: TUNING.render.specB },
  uCalmSat: { value: TUNING.render.scenerySat as number },
  uCalmDim: { value: TUNING.render.sceneryDim as number },
  /** Welt-Stil: 1 = Pixel-Reich (Wackeln wird zu Glitch-Zucken), 2 = Uhrwerk (Zahnräder ticken). */
  uSkinStyle: { value: 0 },
  /** Beat der Musik (Uhrwerk: Zahnräder ticken und Pendel schwingen im Takt). */
  uBeat: { value: 0 },
};

export function setSkinRim(a: number, b: number): void {
  skinUniforms.uRimA.value.setHex(a);
  skinUniforms.uRimB.value.setHex(b);
}

export type SkinDim = 0 | 1 | 2;

export interface SkinPart {
  color: number;
  /** 0..1: leuchtet (ignoriert Licht, Bloom greift). */
  glow?: number;
  dim?: SkinDim;
  /** Dicke der schwarzen Outline (m), 0 = keine. */
  outline?: number;
  /** 0..1: wackelt im Wind (Tentakel, Fahnen) – Stärke nach Höhe. */
  sway?: number;
  /** Farbe der Outline (Standard: fast schwarz) und ob sie leuchtet (Neon-Kante). */
  outlineColor?: number;
  outlineGlow?: number;
}

const OUTLINE_COLOR = 0x120818;

/** Sammelt Teile und baut eine gemeinsame Geometrie. */
export class SkinBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private glow: number[] = [];
  private dim: number[] = [];
  private sway: number[] = [];
  /** Mitte des Teils: ganzes Teil wechselt auf einmal die Dimension (kein discard nötig). */
  private cen: number[] = [];
  private idx: number[] = [];
  private readonly c = new THREE.Color();
  private readonly v = new THREE.Vector3();
  private readonly n = new THREE.Vector3();

  get vertexCount(): number {
    return this.pos.length / 3;
  }

  get triangleCount(): number {
    return this.idx.length / 3;
  }

  /** Geometrie (wird verbraucht) mit optionaler Transformation hinzufügen. */
  add(geo: THREE.BufferGeometry, part: SkinPart, m?: THREE.Matrix4): this {
    if (m) geo.applyMatrix4(m);
    const g = geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    this.push(g, part, 0, false);
    if (part.outline) this.push(g, { ...part, color: part.outlineColor ?? OUTLINE_COLOR, glow: part.outlineGlow ?? 0 }, part.outline, true);
    geo.dispose();
    return this;
  }

  private push(g: THREE.BufferGeometry, part: SkinPart, grow: number, flip: boolean): void {
    const p = g.attributes.position;
    const nr = g.attributes.normal;
    const base = this.vertexCount;
    this.c.setHex(part.color).convertSRGBToLinear();
    const glow = part.glow ?? 0;
    const dim = part.dim ?? 2;
    const sway = part.sway ?? 0;
    // Outline: um die Mitte aufblasen (geschlossene Hülle auch bei harten Kanten)
    g.computeBoundingBox();
    const b = g.boundingBox!;
    const cx = (b.min.x + b.max.x) / 2;
    const cy = (b.min.y + b.max.y) / 2;
    const cz = (b.min.z + b.max.z) / 2;
    let kx = 1, ky = 1, kz = 1;
    if (grow) {
      const hx = Math.max(1e-3, (b.max.x - b.min.x) / 2);
      const hy = Math.max(1e-3, (b.max.y - b.min.y) / 2);
      const hz = Math.max(1e-3, (b.max.z - b.min.z) / 2);
      kx = (hx + grow) / hx;
      ky = (hy + grow) / hy;
      kz = (hz + grow) / hz;
    }
    for (let i = 0; i < p.count; i++) {
      this.v.fromBufferAttribute(p, i);
      this.n.fromBufferAttribute(nr, i);
      if (grow) this.v.set(cx + (this.v.x - cx) * kx, cy + (this.v.y - cy) * ky, cz + (this.v.z - cz) * kz);
      this.pos.push(this.v.x, this.v.y, this.v.z);
      // Outline: Normale umgedreht, damit sie nicht beleuchtet wirkt
      if (flip) this.nor.push(-this.n.x, -this.n.y, -this.n.z);
      else this.nor.push(this.n.x, this.n.y, this.n.z);
      this.col.push(this.c.r, this.c.g, this.c.b);
      this.glow.push(glow);
      this.dim.push(dim);
      this.sway.push(sway);
      this.cen.push(cx, cy, cz);
    }
    if (g.index) {
      const ia = g.index.array;
      for (let i = 0; i < ia.length; i += 3) {
        if (flip) this.idx.push(base + ia[i], base + ia[i + 2], base + ia[i + 1]);
        else this.idx.push(base + ia[i], base + ia[i + 1], base + ia[i + 2]);
      }
    } else {
      for (let i = 0; i < p.count; i += 3) {
        if (flip) this.idx.push(base + i, base + i + 2, base + i + 1);
        else this.idx.push(base + i, base + i + 1, base + i + 2);
      }
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.setAttribute('aDim', new THREE.Float32BufferAttribute(this.dim, 1));
    g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.sway, 1));
    g.setAttribute('aCenter', new THREE.Float32BufferAttribute(this.cen, 3));
    const n = this.vertexCount;
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Stufen-Verlauf fürs Toon-Licht (3 Stufen). */
let gradient: THREE.DataTexture | null = null;
function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

/**
 * Modus: 'wave' = Teile folgen der Dimensionswelle (Deko, Hindernisse in beiden Dimensionen),
 * 'A'/'B' = nur die Teile dieser Dimension (Hindernis nur in A bzw. B).
 */
export type SkinMode = 'wave' | 'A' | 'B';

/** calm: Kulisse – entsättigt und etwas dunkler, damit Strecke und Hindernisse hervorstechen. */
export function skinMaterial(mode: SkinMode, opts: { fog?: boolean; calm?: boolean } = {}): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient(), fog: opts.fog ?? true });
  const modeVal = mode === 'wave' ? -1 : mode === 'A' ? 0 : 1;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, waveUniforms, bendUniforms, skinUniforms, { uMode: { value: modeVal } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${BEND_GLSL}
        uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo; uniform float uMode; uniform float uSkinStyle; uniform float uBeat;
        attribute float aGlow; attribute float aDim; attribute float aSway; attribute vec3 aCenter;
        varying float vGlow; varying float vDimT; varying vec3 vSkinWorld;`,
      )
      .replace(
        '#include <project_vertex>',
        `vec3 tp = transformed;
        // Uhrwerk (Stil 2): |aSway| 2/3/4 = Teil tickt im Beat um seine Mitte (Achse z/x/y);
        // 5.x/6.x = Pendel um z/x, Drehpunkt x × 16 m über der Teil-Mitte
        float swayS = aSway;
        if (uSkinStyle > 1.5 && abs(aSway) > 1.5) {
          float ax = abs(aSway);
          vec3 piv = aCenter;
          float ang;
          if (ax < 4.5) {
            ang = sign(aSway) * (floor(uBeat) + smoothstep(0.0, 0.25, fract(uBeat))) * 0.2618;
          } else {
            piv.y += fract(ax) * 16.0;
            ang = sign(aSway) * 0.45 * sin(uBeat * 1.5708);
            ax = ax < 5.5 ? 2.0 : 3.0;
          }
          float cs = cos(ang); float sn = sin(ang);
          vec3 q = tp - piv;
          if (ax < 2.5) q.xy = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
          else if (ax < 3.5) q.yz = vec2(cs * q.y - sn * q.z, sn * q.y + cs * q.z);
          else q.xz = vec2(cs * q.x - sn * q.z, sn * q.x + cs * q.z);
          tp = piv + q;
          swayS = 0.0;
        }
        vec4 bw = vec4(tp, 1.0);
        #ifdef USE_INSTANCING
          bw = instanceMatrix * bw;
        #endif
        bw = modelMatrix * bw;
        // Wackeln: Stärke wächst mit der Höhe im Modell
        if (abs(uSkinStyle - 1.0) > 0.5) {
          bw.x += swayS * sin(uTime * 2.3 + bw.z * 0.15) * transformed.y * 0.12;
          bw.z += swayS * cos(uTime * 1.7 + bw.x * 0.2) * transformed.y * 0.06;
        } else {
          // Glitch: ganze Teile springen kurz in Stufen zur Seite
          float gs = floor(uTime * 9.0) + aCenter.x * 3.1 + aCenter.z * 1.7 + aCenter.y;
          float gj = step(0.9, fract(sin(gs) * 4375.5)) * (floor(fract(sin(gs * 1.3) * 917.1) * 3.0) - 1.0);
          bw.x += aSway * gj * 0.35;
          bw.y += aSway * step(0.96, fract(sin(gs * 0.7) * 311.7)) * 0.25;
        }
        vSkinWorld = bw.xyz;
        bw = bendWorld(bw);
        vec4 mvPosition = viewMatrix * bw;
        gl_Position = projectionMatrix * mvPosition;
        vGlow = aGlow;
        // Dimension pro Teil (an seiner Mitte entschieden): Teile der anderen Dimension
        // fallen zu einem Punkt zusammen – kein discard, Hidden-Surface-Removal bleibt aktiv.
        vec4 cw = vec4(aCenter, 1.0);
        #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
        #endif
        cw = modelMatrix * cw;
        vDimT = uMode < -0.5 ? (distance(cw.xyz, uWaveOrigin) < uWaveRadius ? uTo : uFrom) : uMode;
        if (aDim < 1.5 && abs(aDim - vDimT) > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo; uniform float uMode;
        uniform vec3 uRimA; uniform vec3 uRimB; uniform float uRim; uniform float uAo; uniform float uSpecA; uniform float uSpecB; uniform float uCalmSat; uniform float uCalmDim;
        varying float vGlow; varying float vDimT; varying vec3 vSkinWorld;`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float wd = distance(vSkinWorld, uWaveOrigin);
        float dimT = vDimT;
        float front = uMode < -0.5 ? 1.0 - smoothstep(0.0, 3.0, abs(wd - uWaveRadius)) : 0.0;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vGlow * 1.6 + vec3(1.0, 0.9, 1.0) * front * 0.9;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Boden-Abdunklung: Teile nah am Boden wirken geerdet (unechte Umgebungsverdeckung)
        float solidPart = 1.0 - min(1.0, vGlow * 2.0);
        diffuseColor.rgb *= mix(1.0, mix(uAo, 1.0, smoothstep(0.0, 1.1, vSkinWorld.y)), solidPart);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `// Randlicht in der Farbe der Dimension (nicht auf Outline und Leuchtteilen)
        {
          float notOutline = step(0.03, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
          float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          float rim = smoothstep(0.5, 0.85, 1.0 - ndv);
          outgoingLight += mix(uRimA, uRimB, dimT) * rim * notOutline * solidPart * uRim;
          // Comic-Glanzpunkt (harte Kante) von einem festen Licht oben links
          vec3 hv = normalize(normalize(vec3(-0.35, 0.8, 0.5)) + normalize(vViewPosition));
          float spec = smoothstep(0.9, 0.94, dot(normal, hv));
          outgoingLight += vec3(1.0) * spec * mix(uSpecA, uSpecB, dimT) * notOutline * solidPart;
          #ifdef CALM
          float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
          float keep = 1.0 - solidPart * 0.8; // Leuchtteile bleiben fast so kräftig
          outgoingLight = mix(mix(vec3(lum), outgoingLight, uCalmSat) * uCalmDim, outgoingLight, keep);
          #endif
        }
        #include <opaque_fragment>`,
      );
  };
  if (opts.calm) mat.defines = { CALM: '' };
  mat.customProgramCacheKey = () => 'skin' + mode + (opts.fog === false ? 'nf' : '') + (opts.calm ? 'calm' : '');
  markBent(mat);
  return mat;
}

/** Geist-Umriss für Skins (zeigt nur die Teile einer Dimension). */
/** dim 'any': für Geometrien ohne Dimensions-Attribut (zeigt alles). */
export function skinGhostMaterial(color: number, dim: 'A' | 'B' | 'any'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0.08 }, uRimK: { value: 0.8 }, uDimSel: { value: dim === 'A' ? 0 : dim === 'B' ? 1 : -1 }, ...bendUniforms },
    vertexShader: `
      ${BEND_GLSL}
      attribute float aDim; uniform float uDimSel;
      varying vec3 vN; varying vec3 vV; varying float vKeep;
      void main() {
        vec4 w = bendWorld(modelMatrix * vec4(position, 1.0));
        vec4 mv = viewMatrix * w;
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vKeep = aDim;
        gl_Position = projectionMatrix * mv;
        // Teile der anderen Dimension zusammenfallen lassen (statt discard)
        if (uDimSel > -0.5 && aDim < 1.5 && abs(aDim - uDimSel) > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uRimK; uniform float uDimSel;
      varying vec3 vN; varying vec3 vV; varying float vKeep;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
        gl_FragColor = vec4(uColor, uOpacity + rim * uRimK);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// ---------- Kleine Form-Helfer ----------

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const S = new THREE.Vector3();
const P = new THREE.Vector3();

/** Transformationsmatrix aus Position, Drehung (Euler) und Skalierung. */
export function tf(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  E.set(rx, ry, rz);
  Q.setFromEuler(E);
  P.set(x, y, z);
  S.set(sx, sy, sz);
  return M.clone().compose(P, Q, S);
}

/** Kleiner deterministischer Zufall (für reproduzierbare Deko). */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}
