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
  /** Endgegner (Nexus): 1 = lebt, 0 = besiegt (Auge schließt sich, Kiefer fällt). */
  uBoss: { value: 1 },
  /** Luftperspektive: Horizontfarbe (= Nebelfarbe), Stärke. */
  uHaze: { value: new THREE.Color() },
  /** Tinte in den Schatten je Dimension: das Licht der ANDEREN Dimension schimmert durch. */
  uInkA: { value: new THREE.Color() },
  uInkB: { value: new THREE.Color() },
};

export function setSkinRim(a: number, b: number): void {
  skinUniforms.uRimA.value.setHex(a);
  skinUniforms.uRimB.value.setHex(b);
}

/** Schatten-Tinte der Welt (Farbe der jeweils anderen Dimension, Stärke aus tuning). */
export function setSkinInk(a: number, b: number): void {
  const k = TUNING.render.ink;
  skinUniforms.uInkA.value.setHex(a).multiplyScalar(k);
  skinUniforms.uInkB.value.setHex(b).multiplyScalar(k);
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
  /** 1 = dunkle Kontur (bekommt die Tinte der anderen Dimension). */
  private line: number[] = [];
  private sway: number[] = [];
  /** Mitte des Teils: ganzes Teil wechselt auf einmal die Dimension (kein discard nötig). */
  private cen: number[] = [];
  private idx: number[] = [];
  /** Index-Abschnitte je Teil (Dimension, reine Kontur?) – daraus entstehen die Ansichten. */
  private readonly spans: SkinSpan[] = [];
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
      this.line.push(flip && !glow ? 1 : 0);
      this.sway.push(sway);
      this.cen.push(cx, cy, cz);
    }
    const start = this.idx.length;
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
    // Leuchtende Konturen (Neon) gehören zum Motiv und bleiben auch in der Ferne
    this.spans.push({ dim, outline: flip && !part.glow, start, count: this.idx.length - start });
  }

  /**
   * Kompaktes Format (32 statt 60 Byte pro Ecke): Normale 8 Bit, Farbe 8 Bit (Wurzel-kodiert, der Shader
   * quadriert), aPack = [Leuchten × 100, Dimension, Kontur], aCenter = [Teil-Mitte, Wackeln] in halber Genauigkeit.
   */
  build(): THREE.BufferGeometry {
    const n = this.vertexCount;
    const nor = new Int8Array(n * 4);
    const col = new Uint8Array(n * 4);
    const pack = new Uint8Array(n * 4);
    const cen = new Uint16Array(n * 4);
    const half = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        nor[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, this.nor[i * 3 + k])) * 127);
        col[i * 4 + k] = Math.round(Math.sqrt(Math.max(0, Math.min(1, this.col[i * 3 + k]))) * 255);
        cen[i * 4 + k] = half(this.cen[i * 3 + k]);
      }
      col[i * 4 + 3] = 255;
      pack[i * 4] = Math.round(Math.min(2.5, this.glow[i]) * 100);
      pack[i * 4 + 1] = this.dim[i];
      pack[i * 4 + 2] = this.line[i];
      cen[i * 4 + 3] = half(this.sway[i]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('aPack', new THREE.BufferAttribute(pack, 4));
    g.setAttribute('aCenter', new THREE.Float16BufferAttribute(cen, 4));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    g.userData.skin = { spans: this.spans, views: [] } satisfies SkinViews;
    return g;
  }
}

interface SkinSpan {
  dim: SkinDim;
  outline: boolean;
  start: number;
  count: number;
}

interface SkinViews {
  spans: SkinSpan[];
  views: (THREE.BufferGeometry | undefined)[];
}

/** Welche Teile gezeichnet werden: nur Dimension A, nur B oder beide (während die Welle läuft). */
export type SkinSel = 0 | 1 | 2;

/**
 * Ansicht einer Skin-Geometrie: teilt sich die Eckpunkte mit dem Original, zeichnet aber nur, was sichtbar ist –
 * die Teile einer Dimension, in der Ferne (lite) ohne dunkle Kontur (dort dünner als ein Pixel, flimmert nur).
 */
export function skinView(g: THREE.BufferGeometry, sel: SkinSel, lite: boolean): THREE.BufferGeometry {
  const sk = g.userData.skin as SkinViews | undefined;
  if (!sk || !g.index || (sel === 2 && !lite)) return g;
  const slot = sel + (lite ? 3 : 0);
  const have = sk.views[slot];
  if (have) return have;
  const src = g.index.array as Uint16Array | Uint32Array;
  const use = (p: SkinSpan): boolean => (sel === 2 || p.dim === 2 || p.dim === sel) && !(lite && p.outline);
  let n = 0;
  for (const p of sk.spans) if (use(p)) n += p.count;
  const idx = src instanceof Uint32Array ? new Uint32Array(n) : new Uint16Array(n);
  n = 0;
  for (const p of sk.spans) {
    if (!use(p)) continue;
    idx.set(src.subarray(p.start, p.start + p.count), n);
    n += p.count;
  }
  const v = new THREE.BufferGeometry();
  for (const k in g.attributes) v.setAttribute(k, g.attributes[k]);
  v.setIndex(new THREE.BufferAttribute(idx, 1));
  v.boundingSphere = g.boundingSphere;
  v.boundingBox = g.boundingBox;
  sk.views[slot] = v;
  return v;
}

/** Alle Ansichten vorab bauen (Startbildschirm statt mitten im Spiel). */
export function skinViews(g: THREE.BufferGeometry): THREE.BufferGeometry[] {
  if (!g.userData.skin) return [g];
  const out: THREE.BufferGeometry[] = [];
  for (const sel of [0, 1, 2] as const) out.push(skinView(g, sel, false), skinView(g, sel, true));
  return out;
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
export function skinMaterial(mode: SkinMode, opts: { fog?: boolean; calm?: boolean; far?: boolean; hero?: boolean } = {}): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient(), fog: opts.fog ?? true });
  const modeVal = mode === 'wave' ? -1 : mode === 'A' ? 0 : 1;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, waveUniforms, bendUniforms, skinUniforms, { uMode: { value: modeVal } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        ${BEND_GLSL}
        uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo; uniform float uMode; uniform float uSkinStyle; uniform float uBeat; uniform float uBoss;
        attribute vec4 aPack; attribute vec4 aCenter;
        #define aGlow (aPack.x * 0.01)
        #define aDim aPack.y
        #define aSway aCenter.w
        varying float vGlow; varying float vDimT; varying vec3 vSkinWorld;`,
      )
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb; // Wurzel-Kodierung zurück')
      .replace(
        '#include <project_vertex>',
        `vec3 tp = transformed;
        // Uhrwerk (Stil 2): |aSway| 2/3/4 = Teil tickt im Beat um seine Mitte (Achse z/x/y);
        // 5.x/6.x = Pendel um z/x, Drehpunkt x × 16 m über der Teil-Mitte;
        // Nexus: 7.x schwebt, 8.x Kiefer schnappt im Beat, 9.x pulsiert im Beat (x × 16 m bzw. Anteil)
        float swayS = aSway;
        if (uSkinStyle > 1.5 && abs(aSway) > 1.5) {
          float ax = abs(aSway);
          vec3 piv = aCenter.xyz;
          float ang;
          if (ax > 6.9) {
            float k = fract(ax);
            float hit = exp(-3.5 * fract(uBeat));
            if (ax < 8.0) tp.y += sin(uBeat * 0.7854 + step(0.0, -aSway) * 2.4) * k * 16.0;
            else if (ax < 9.0) tp.y -= sign(aSway) * k * 16.0 * mix(1.0, 0.25 + 0.75 * hit, uBoss);
            else tp = piv + (tp - piv) * (1.0 + k * hit) * max(0.02, uBoss);
            piv = tp;
            ang = 0.0;
            ax = 2.0;
          } else if (ax < 4.5) {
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
        #ifdef HERO
          // Figur: Zipfel flattern entlang ihrer eigenen Länge (+z), an der Wurzel fest
          float fl = max(0.0, tp.z) * swayS;
          tp.x += sin(uTime * 13.0 - tp.z * 7.0) * fl * 0.09;
          tp.y += sin(uTime * 10.0 - tp.z * 6.0 + 1.3) * fl * 0.11;
          swayS = 0.0;
        #endif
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
          bw.x += swayS * gj * 0.35;
          bw.y += swayS * step(0.96, fract(sin(gs * 0.7) * 311.7)) * 0.25;
        }
        vSkinWorld = bw.xyz;
        bw = bendWorld(bw);
        vec4 mvPosition = viewMatrix * bw;
        gl_Position = projectionMatrix * mvPosition;
        vGlow = aGlow - aPack.z * 0.002; // knapp unter 0 = dunkle Kontur
        // Dimension pro Teil (an seiner Mitte entschieden): Teile der anderen Dimension
        // fallen zu einem Punkt zusammen – kein discard, Hidden-Surface-Removal bleibt aktiv.
        vec4 cw = vec4(aCenter.xyz, 1.0);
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
        uniform vec3 uHaze; uniform vec3 uInkA; uniform vec3 uInkB;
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
        diffuseColor.rgb *= mix(1.0, mix(uAo, 1.0, smoothstep(0.0, 1.1, vSkinWorld.y)), solidPart);
        // Verlauf nach oben: große Flächen wirken gemalt statt einfarbig
        diffuseColor.rgb *= 1.0 + (smoothstep(0.0, RISE_H, vSkinWorld.y) - 0.35) * RISE * solidPart;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `// Randlicht in der Farbe der Dimension (nicht auf Outline und Leuchtteilen)
        {
          float notOutline = step(0.03, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
          float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          // Nur gewölbte Flächen bekommen Randlicht und Glanzpunkt – auf ebenen Flächen gäbe es große graue Flecken
          float curved = smoothstep(0.03, 0.18, length(fwidth(normal)) / max(length(fwidth(vViewPosition)), 1e-5));
          float upness = 0.45 + 0.55 * clamp(inverseTransformDirection(normal, viewMatrix).y + 0.4, 0.0, 1.0);
          float rim = smoothstep(0.55, 0.85, 1.0 - ndv) * curved * upness;
          outgoingLight += mix(uRimA, uRimB, dimT) * rim * notOutline * solidPart * uRim;
          #ifdef HERO
          // Figur: Gegenlicht von oben in der Farbe der Dimension + Aufhellung – hebt sie in jeder Welt vom Boden ab
          float back = smoothstep(0.35, 0.75, 1.0 - ndv) * upness;
          outgoingLight = outgoingLight * 1.25 + mix(uRimA, uRimB, dimT) * back * notOutline * solidPart * 0.55;
          #endif
          #if NUM_DIR_LIGHTS > 0
          // Schatten-Tinte: im Schatten schimmert die andere Dimension durch (statt ins Schwarz zu kippen)
          float lit = step(0.3333, dot(normal, directionalLights[0].direction) * 0.5 + 0.5) * 0.6 + step(0.6667, dot(normal, directionalLights[0].direction) * 0.5 + 0.5) * 0.4;
          float body = 0.35 + 0.65 * sqrt(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
          outgoingLight += mix(uInkA, uInkB, dimT) * (1.0 - lit) * body * notOutline * solidPart;
          #endif
          // Konturen: statt schwarz ein tiefer Ton der anderen Dimension (wie zweifarbig gedruckt)
          outgoingLight += mix(uInkA, uInkB, dimT) * step(vGlow, -0.001) * OUTLINE_INK;
          // Comic-Glanzpunkt (harte Kante) von einem festen Licht oben links
          vec3 hv = normalize(normalize(vec3(-0.35, 0.8, 0.5)) + normalize(vViewPosition));
          float spec = smoothstep(0.93, 0.95, dot(normal, hv)) * curved;
          outgoingLight += vec3(1.0) * spec * mix(uSpecA, uSpecB, dimT) * notOutline * solidPart;
          #ifdef CALM
          float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
          float keep = 1.0 - solidPart * 0.8; // Leuchtteile bleiben fast so kräftig
          outgoingLight = mix(mix(vec3(lum), outgoingLight, uCalmSat) * uCalmDim, outgoingLight, keep);
          #endif
          // Luftperspektive: Fernes verschmilzt mit dem Horizont (Kulisse stark, Hindernisse kaum – sie müssen lesbar bleiben)
          float dist = length(vViewPosition);
          float haze = (1.0 - exp(-max(0.0, dist - HAZE_FROM) / HAZE_LEN)) * HAZE_MAX * mix(1.0, HAZE_HIGH, smoothstep(HAZE_TOP - 26.0, HAZE_TOP, vSkinWorld.y));
          outgoingLight = mix(outgoingLight, uHaze, haze * mix(0.45, 1.0, solidPart));
        }
        #include <opaque_fragment>`,
      );
  };
  const R = TUNING.render;
  const hazeMax = opts.far ? R.hazeSkyline : opts.calm ? R.hazeScenery : R.hazeObstacles;
  mat.defines = { RISE: R.rise.toFixed(3), RISE_H: R.riseHeight.toFixed(1), OUTLINE_INK: (R.outlineInk / R.ink).toFixed(3), HAZE_FROM: R.hazeFrom.toFixed(1), HAZE_LEN: R.hazeLength.toFixed(1), HAZE_MAX: hazeMax.toFixed(3), HAZE_HIGH: opts.far ? '0.0' : '0.7', HAZE_TOP: opts.far ? '38.0' : '26.0', ...(opts.calm ? { CALM: '' } : {}), ...(opts.hero ? { HERO: '' } : {}) };
  mat.customProgramCacheKey = () => 'skin' + mode + (opts.fog === false ? 'nf' : '') + (opts.calm ? 'calm' : '') + (opts.far ? 'far' : '') + (opts.hero ? 'hero' : '');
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
      attribute vec4 aPack; uniform float uDimSel;
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 w = bendWorld(modelMatrix * vec4(position, 1.0));
        vec4 mv = viewMatrix * w;
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
                gl_Position = projectionMatrix * mv;
        // Teile der anderen Dimension zusammenfallen lassen (statt discard)
        if (uDimSel > -0.5 && aPack.y < 1.5 && abs(aPack.y - uDimSel) > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uRimK; uniform float uDimSel;
      varying vec3 vN; varying vec3 vV;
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
