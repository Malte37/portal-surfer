// Endlose Fahrbahn aus recycelten 20-m-Segmenten, 3 Spuren. Zwei Bauarten je nach Welt:
// Stil 0 = nasses Pflaster (Kürbis-Nacht), Stil 1 = Voxel-Kacheln, die vor dir aus der Tiefe
// aufsteigen und hinter dir zerfallen (Pixel-Reich), Stil 2 = genietete Metallplatten (Uhrwerk).
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { dimMaterial, waveUniforms } from '../render/materials';
import { mergeSimple } from '../render/geometry';
import type { WorldConfig } from './worlds/WorldConfig';
import { bendMaterial, bendUniforms } from '../render/bend';
import { skinUniforms } from '../render/skin';

const ROAD_W = 7.8;
/** Voxel-Kachel: 7 Spalten (Spuren liegen mittig auf Kacheln), 16 Reihen pro Segment. */
const TILE_W = ROAD_W / 7;
const TILE_L = 1.25;

/** Geteilte Uniforms der Fahrbahn (alle drei Materialien). */
const roadUni = {
  /** Phase der Pfosten (z des ersten Segments), damit Muster und Lichtkegel mitlaufen. */
  uRoadPhase: { value: 0 },
  uStyle: { value: 0 },
  uBuildFar: { value: TUNING.pixel.buildFar },
  uBuildLen: { value: TUNING.pixel.buildLength },
  uBuildDrop: { value: TUNING.pixel.buildDrop },
  /** Schein des Boards: x, z, Stärke. */
  uBoard: { value: new THREE.Vector3(0, 0, 0) },
  uBoardCol: { value: new THREE.Color() },
  uRunBeat: skinUniforms.uBeat,
};

/** Kacheln steigen auf (Stil 1): Vertex-Patch für alle Fahrbahn-Materialien. */
function buildPatch(shader: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(shader.uniforms, roadUni, waveUniforms, { uTime: bendUniforms.uTime });
  // uTime deklariert der Biege-Patch (BEND_GLSL) – hier nur nutzen
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute vec4 aTile;
      uniform float uStyle; uniform float uBuildFar; uniform float uBuildLen; uniform float uBuildDrop;
      uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo;
      varying vec3 vTileLocal; varying float vTileRnd;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vTileLocal = vec3(0.0); vTileRnd = 0.0;
      if (abs(uStyle - 1.0) < 0.5) {
        vec3 c = vec3(aTile.x, 0.0, aTile.y);
        vTileLocal = transformed - c;
        vTileRnd = aTile.z;
        vec4 tw = modelMatrix * vec4(c, 1.0);
        float d = -tw.z;
        // vorn: Kachel steigt aus der Tiefe (jede mit eigenem Zeitversatz), hinten: zerfällt
        float far = uBuildFar - aTile.z * uBuildLen * 0.8;
        float k = 1.0 - smoothstep(far - uBuildLen, far, d);
        k *= smoothstep(-9.0 - aTile.z * 6.0, -3.0 - aTile.z * 4.0, d);
        float e = k * k * (3.0 - 2.0 * k);
        transformed = c + vTileLocal * mix(0.35, 1.0, e);
        transformed.y -= (1.0 - e) * uBuildDrop * (0.6 + aTile.z * 0.8);
        // Glitch-Dimension: Randkacheln zucken in kleinen Stufen
        float dimT = distance(tw.xyz, uWaveOrigin) < uWaveRadius ? uTo : uFrom;
        float g = step(0.86, fract(sin(aTile.z * 91.7 + floor(uTime * 7.0)) * 437.5)) * step(2.9, abs(aTile.x));
        transformed.y += dimT * g * (aTile.w - 0.5) * 0.5;
      }`,
    );
}

/** Lichtpuls, der im Beat den Straßenrand entlang nach vorn läuft (mit Schweif). */
const EDGE_RUN = `uniform float uRunBeat;
float edgeRun(float z) { float p = fract(uRunBeat * 0.5 + z / ${TUNING.render.edgeRunGap.toFixed(1)}); return exp(-p * 5.0) * smoothstep(0.0, 0.04, p) + 0.0; }`;

function patched<T extends THREE.Material>(mat: T, key: string, frag?: (shader: THREE.WebGLProgramParametersWithUniforms) => void): T {
  const prev = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (shader, r) => {
    prev(shader, r);
    buildPatch(shader);
    frag?.(shader);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** Bausteine der Fahrbahn: Platte mit runden Ecken und Zufall pro Platte. */
const PLATES = /* glsl */ `
        // Abstand (m) von der Plattenkante nach innen; Ecken mit Radius r
        float plateD(vec2 p, vec2 size, float r) { vec2 q = abs(p) - size * 0.5 + r; return r - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0); }
        // Platte mit abgeschrägten Ecken (c)
        float cutD(vec2 p, vec2 size, float c) { vec2 q = size * 0.5 - abs(p); return min(min(q.x, q.y), (q.x + q.y - c) * 0.7071); }
        float rnd2(vec2 i) { return fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); }
        // Drei klare Helligkeiten statt Rauschen
        float tone3(float h) { return floor(h * 2.999) * 0.5; }`;

/**
 * Fahrbahn-Shader: Stil 0 = Pflaster mit gefakten nassen Spiegelstreifen und Lichtkegeln,
 * Stil 1 = Voxel-Kacheln mit Kanten-Glanz, in der Glitch-Dimension leuchtet das Raster.
 * Muster laufen in Fahrbahn-Koordinaten (z minus Phase) mit der Strecke mit.
 */
function roadUniforms(): Record<string, { value: THREE.Color }> {
  const c = (): { value: THREE.Color } => ({ value: new THREE.Color() });
  return { uEdgeA: c(), uEdgeB: c(), uLineA: c(), uLineB: c(), uPoolA: c(), uPoolB: c() };
}

/** Ein Material pro Stil: der Stil ist im Shader eine Konstante, es wird nur das eigene Muster gerechnet (halbes Bild!). */
function roadMaterial(style: number, uni: Record<string, { value: THREE.Color }>): THREE.MeshLambertMaterial {
  const mat = dimMaterial(new THREE.MeshLambertMaterial(), 0xffffff, 0xffffff);
  patched(mat, 'road' + style, (shader) => {
    Object.assign(shader.uniforms, uni, { uWetTime: bendUniforms.uTime, uRoadLight: { value: TUNING.render.roadLight } });
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uEdgeA; uniform vec3 uEdgeB; uniform vec3 uLineA; uniform vec3 uLineB; uniform float uWetTime; uniform vec3 uPoolA; uniform vec3 uPoolB;
        uniform float uRoadPhase; uniform float uRoadLight; uniform vec3 uBoard; uniform vec3 uBoardCol; ${EDGE_RUN}
        const float uStyle = ${style.toFixed(1)};
        varying vec3 vTileLocal; varying float vTileRnd;
        ${PLATES}`,
      )
      .replace(
        '#include <alphamap_fragment>',
        `#include <alphamap_fragment>
        float rz = vDimWorld.z - uRoadPhase;
        float seam; float stoneH; float nexGlow = 0.0;
        // Größe eines Pixels auf der Straße (m): Muster feiner als das werden weich ausgeblendet, sonst flimmern sie beim Fahren
        float pxZ = fwidth(vDimWorld.z); float pxX = fwidth(vDimWorld.x);
        float fine = 1.0 - smoothstep(0.12, 0.5, pxZ);
        float mid = 1.0 - smoothstep(0.35, 1.3, pxZ);
        // Aufbau überall gleich: drei Spuren aus Platten, außen ein Randstein (kerb)
        float ax0 = abs(vDimWorld.x);
        float laneI = clamp(floor(vDimWorld.x / 2.2 + 0.5), -1.0, 1.0);
        float lx = vDimWorld.x - laneI * 2.2;
        float kerb = step(3.3, ax0);
        vec3 base = diffuseColor.rgb;
        if (uStyle < 0.5) {
          // Kürbis-Nacht: rundes Kopfsteinpflaster ↔ Zuckerwelt: glasierte Fliesen, zweifarbig gelegt
          vec2 sz = mix(vec2(0.733, 0.82), vec2(1.1, 1.1), dimT);
          vec2 tc = vec2(vDimWorld.x, rz) / sz + vec2(0.5, 0.0);
          tc.x += step(1.0, mod(floor(tc.y), 2.0)) * 0.5 * (1.0 - dimT);
          vec2 ti = floor(tc);
          vec2 tp = (fract(tc) - 0.5) * sz;
          float d = plateD(tp, sz, mix(0.24, 0.2, dimT));
          float w = min(fwidth(d), 0.4);
          seam = (1.0 - smoothstep(0.035 - w, 0.035 + w, d)) * mid + 0.16 * (1.0 - mid);
          stoneH = mix(0.5, tone3(rnd2(ti)), mid);
          float chk = mod(ti.x + ti.y, 2.0);
          float lip = (1.0 - smoothstep(0.1, 0.1 + w + 0.02, d)) * fine;
          vec3 cob = base * (0.86 + 0.26 * stoneH) * (1.0 + lip * (tp.y < 0.0 ? 0.22 : -0.2));
          vec3 can = base * mix(0.9, 1.1, mix(0.5, chk, mid)) * (1.0 + lip * (tp.y < 0.0 ? 0.12 : -0.1));
          diffuseColor.rgb = mix(cob, can, dimT) * (1.0 - seam * mix(0.62, 0.3, dimT));
        } else if (uStyle > 5.5) {
          // Nexus: schwebende Platten mit abgeschrägten Ecken, eine Reihe je Spur; in den Fugen fließt Energie zum Endgegner.
          // A = Sternenglas über der Leere, B = schwarzer Basalt
          float kk = kerb;
          vec2 sz = kk > 0.5 ? vec2(0.6, 4.4) : vec2(2.2, 4.4);
          float off = (1.0 - abs(laneI)) * 0.5 * (1.0 - kk);
          float zc = rz / sz.y + off;
          vec2 tp = vec2(kk > 0.5 ? ax0 - 3.6 : lx, (fract(zc) - 0.5) * sz.y);
          float d = cutD(tp, sz, kk > 0.5 ? 0.0 : 0.62);
          float w = min(fwidth(d), 0.4);
          // Nur die Kante leuchtet; die abgeschrägten Ecken geben den Blick in die Leere frei
          float line = (1.0 - smoothstep(0.03 - w, 0.03 + w, abs(d - 0.04))) * mid;
          float hole = (1.0 - smoothstep(-w, w, d)) * mid;
          stoneH = tone3(rnd2(vec2(laneI + kk * 9.0, floor(zc))));
          // Innerer Rahmen: zweite, dunkle Stufe gibt den Platten Dicke
          float inner = smoothstep(0.17 - w, 0.17 + w, d);
          vec2 sg = vec2(vDimWorld.x, rz) * 2.6;
          float stN = step(0.955, rnd2(floor(sg))) * smoothstep(0.2, 0.04, length(fract(sg) - 0.5)) * fine * inner;
          vec3 glass = base * (0.72 + 0.3 * stoneH) * mix(0.55, 1.0, inner) + vec3(0.6, 0.8, 1.0) * stN * 0.55;
          vec3 basalt = base * (0.6 + 0.34 * stoneH) * mix(1.5, 1.0, inner);
          seam = line;
          nexGlow = line + 0.1 * exp(-max(d, 0.0) * 6.0) * mid;
          diffuseColor.rgb = mix(glass, basalt, dimT) * (1.0 - kk * 0.35) * (1.0 - hole * 0.85);
        } else if (uStyle > 4.5) {
          // Dschungel: Tempelplatten im Verband, Moos in den Fugen und als Polster am Rand
          // ↔ roter Prunkboden: jede Spur ein Läufer mit Goldrahmen und Rauten
          vec2 sz = vec2(2.2, 1.9);
          float zc = rz / sz.y + abs(laneI) * 0.5;
          vec2 tp = vec2(lx, (fract(zc) - 0.5) * sz.y);
          float d = plateD(tp, sz, 0.22);
          float w = min(fwidth(d), 0.4);
          stoneH = tone3(rnd2(vec2(laneI, floor(zc))));
          float mw = 0.06 + 0.05 * sin(rz * 3.1 + lx * 4.0);
          float moss = (1.0 - smoothstep(mw - w, mw + w, d)) * mid;
          float pad = 3.18 + 0.22 * sin(rz * 1.3) + 0.12 * sin(rz * 3.7 + 1.0);
          moss = max(moss, smoothstep(pad - pxX * 1.5, pad + pxX * 1.5, ax0));
          float lip = (1.0 - smoothstep(0.16, 0.16 + w + 0.02, d)) * fine;
          vec3 stone = base * (0.88 + 0.2 * stoneH) * (1.0 + lip * (tp.y < 0.0 ? 0.16 : -0.16));
          vec3 mossC = vec3(0.1, 0.36, 0.05) * (0.85 + 0.35 * step(0.0, sin(rz * 2.3 + vDimWorld.x * 3.0)));
          stone = mix(stone, mossC, moss);
          // B
          float cz = rz / 2.2;
          vec2 gp = vec2(lx, (fract(cz) - 0.5) * 2.2);
          float ex = 1.1 - abs(lx);
          float frame = (1.0 - smoothstep(0.045 - pxX, 0.045 + pxX, abs(ex - 0.2))) * (1.0 - kerb);
          float rd = abs(gp.x) + abs(gp.y);
          float rw = min(fwidth(rd), 0.4);
          float raute = (1.0 - smoothstep(0.045 - rw, 0.045 + rw, abs(rd - 0.55))) * mid * (1.0 - kerb);
          float core = (1.0 - smoothstep(0.2 - rw, 0.2 + rw, rd)) * mid * (1.0 - kerb);
          vec3 royal = base * mix(0.72, 1.08, step(0.2, ex)) * (0.95 + 0.1 * mod(floor(cz), 2.0));
          royal = mix(royal, vec3(0.62, 0.32, 0.05), clamp(frame + raute + core, 0.0, 1.0));
          royal = mix(royal, vec3(0.5, 0.25, 0.04) * mix(0.8, 1.15, step(0.5, fract(rz * 0.45))), kerb);
          seam = mix(moss, 0.0, dimT);
          diffuseColor.rgb = mix(stone, royal, dimT);
        } else if (uStyle > 3.5) {
          // Wüste: behauene Sandsteinplatten, vom Rand weht Sand in klaren Zungen herein ↔ Meeresboden mit Lichtnetz
          vec2 sz = vec2(2.2, 2.6);
          float zc = rz / sz.y + abs(laneI) * 0.5;
          vec2 tp = vec2(lx, (fract(zc) - 0.5) * sz.y);
          float d = plateD(tp, sz, 0.14);
          float w = min(fwidth(d), 0.4);
          float slab = (1.0 - smoothstep(0.04 - w, 0.04 + w, d)) * mid;
          stoneH = tone3(rnd2(vec2(laneI + 3.0, floor(zc))));
          float lip = (1.0 - smoothstep(0.13, 0.13 + w + 0.02, d)) * fine;
          float tongue = 3.05 + 0.4 * sin(rz * 0.7) + 0.2 * sin(rz * 1.9 + 2.0);
          float sand = smoothstep(tongue - pxX * 1.5, tongue + pxX * 1.5, ax0);
          float shade = smoothstep(tongue - 0.16 - pxX, tongue - 0.16 + pxX, ax0) * (1.0 - sand);
          vec3 stone = base * (0.86 + 0.22 * stoneH) * (1.0 - slab * 0.5) * (1.0 + lip * (1.0 - slab) * (tp.y < 0.0 ? 0.15 : -0.15)) * (1.0 - shade * 0.35);
          stone = mix(stone, base * vec3(1.35, 1.22, 0.98) * (0.96 + 0.08 * step(0.0, sin(rz * 5.0 + ax0 * 3.0)) * fine), sand);
          vec2 cq = vec2(vDimWorld.x, rz) * 0.55;
          float c1 = abs(sin(cq.x * 2.1 + sin(cq.y * 1.7 + uWetTime * 1.1) * 1.3 + uWetTime * 0.6));
          float c2 = abs(sin(cq.y * 2.3 + sin(cq.x * 1.5 - uWetTime * 0.9) * 1.4 - uWetTime * 0.5));
          float net = min(c1, c2);
          float caus = mix(0.14, 1.0 - smoothstep(0.08, 0.2, net), mid);
          vec3 sea = base * (0.92 + 0.12 * stoneH) * (1.0 - slab * 0.18) + vec3(0.12, 0.42, 0.4) * caus * 0.5;
          seam = mix(max(slab * (1.0 - sand), sand * 0.5), slab * 0.3, dimT);
          diffuseColor.rgb = mix(stone, sea, dimT);
        } else if (uStyle > 2.5) {
          // Spielzeug: Rennbahn aus Steckteilen, zwei Führungsrillen je Spur, rot-weißer Rand
          // ↔ Nachtbahn mit runden Schleimpfützen
          float pl = rz / 4.0;
          float ny = (fract(pl) - 0.5) * 4.0;
          float w = min(pxZ, 0.4);
          float joint = (1.0 - smoothstep(0.035, 0.035 + w, 2.0 - abs(ny))) * mid * (1.0 - kerb);
          stoneH = mod(floor(pl), 2.0);
          float rib = (1.0 - smoothstep(0.03 - pxX, 0.03 + pxX, abs(abs(lx) - 0.86))) * (1.0 - kerb);
          vec3 plastic = base * mix(0.94, 1.06, stoneH) * (1.0 - joint * 0.45) * (1.0 - rib * 0.22);
          float kz = smoothstep(-0.5, 0.5, (abs(fract(rz * 0.5) - 0.5) - 0.25) * 2.0 / max(pxZ, 0.01));
          plastic = mix(plastic, mix(vec3(0.95, 0.95, 0.92), vec3(0.9, 0.16, 0.14), mix(0.5, kz, mid)), kerb);
          vec2 sc = vec2(laneI, floor(rz / 7.0));
          float sh = rnd2(sc);
          vec2 sq = vec2(lx - (sh - 0.5) * 0.9, (fract(rz / 7.0) - 0.5) * 7.0 - (fract(sh * 9.0) - 0.5) * 3.0);
          float sd = length(sq * vec2(1.0, 0.8)) - (0.42 + 0.3 * fract(sh * 5.0)) - 0.09 * sin(atan(sq.y, sq.x) * 5.0 + sh * 20.0);
          float sw2 = min(fwidth(sd), 0.4);
          float slime = (1.0 - smoothstep(-sw2, sw2, sd)) * step(0.72, sh) * (1.0 - kerb) * mid;
          float hi = (1.0 - smoothstep(-sw2, sw2, sd + 0.16)) * slime;
          vec3 night = base * mix(0.9, 1.12, stoneH) * (1.0 - joint * 0.5) * (1.0 - rib * 0.3);
          night = mix(night, mix(vec3(0.1, 0.4, 0.08), vec3(0.24, 0.8, 0.18), hi), slime);
          night = mix(night, mix(vec3(0.1, 0.09, 0.2), vec3(0.3, 0.12, 0.4), mix(0.5, kz, mid)), kerb);
          seam = joint;
          diffuseColor.rgb = mix(plastic, night, dimT);
        } else if (uStyle > 1.5) {
          // Uhrwerk: je Spur eine Reihe Metallplatten mit Nieten, außen laufen Zahnstangen mit ↔ verrostet, Moos in den Fugen
          vec2 sz = vec2(2.2, 3.3);
          float zc = rz / sz.y + (1.0 - abs(laneI)) * 0.5;
          vec2 tp = vec2(lx, (fract(zc) - 0.5) * sz.y);
          float d = cutD(tp, sz, 0.3);
          float w = min(fwidth(d), 0.4);
          seam = (1.0 - smoothstep(0.04 - w, 0.04 + w, d)) * mid * (1.0 - kerb);
          stoneH = tone3(rnd2(vec2(laneI + 5.0, floor(zc))));
          float rr = length(abs(tp) - vec2(0.82, 1.32));
          float rivet = (1.0 - smoothstep(0.075, 0.075 + pxZ * 0.5 + 0.01, rr)) * fine * (1.0 - kerb);
          float rshade = (1.0 - smoothstep(0.12, 0.12 + pxZ * 0.5 + 0.01, rr)) * fine * (1.0 - rivet) * (1.0 - kerb);
          float lip = (1.0 - smoothstep(0.14, 0.14 + w + 0.02, d)) * fine * (1.0 - kerb);
          float tooth = smoothstep(-0.5, 0.5, (abs(fract(rz * 0.9) - 0.5) - 0.25) * 1.1 / max(pxZ, 0.01));
          float rack = kerb * step(ax0, 3.3 + 0.28 * mix(0.5, tooth, mid) + 0.12);
          vec3 metal = base * (0.84 + 0.24 * stoneH) * (1.0 + lip * (tp.y < 0.0 ? 0.3 : -0.25)) * (1.0 - seam * 0.65) * (1.0 - rshade * 0.4);
          metal = mix(metal, vec3(0.5, 0.34, 0.1), rivet);
          metal = mix(metal, mix(base * 0.4, vec3(0.42, 0.27, 0.07), rack), kerb);
          float patchR = sin(tp.x * 2.2 + stoneH * 7.0) + sin(tp.y * 1.7 + stoneH * 11.0) + sin((tp.x + tp.y) * 2.9);
          float rust = smoothstep(0.75 - pxZ, 0.75 + pxZ, patchR) * mid;
          vec3 rusty = base * (0.8 + 0.22 * stoneH) * (1.0 + lip * (tp.y < 0.0 ? 0.2 : -0.2));
          rusty = mix(rusty, base * vec3(1.45, 0.95, 0.6), rust * 0.6);
          rusty = mix(rusty, vec3(0.14, 0.26, 0.07), (1.0 - smoothstep(0.1 - w, 0.1 + w, d)) * mid * (1.0 - kerb));
          rusty = mix(rusty, vec3(0.1, 0.05, 0.02), rivet);
          rusty = mix(rusty, base * mix(0.45, 0.95, rack), kerb);
          diffuseColor.rgb = mix(metal, rusty, dimT);
        } else {
          // Voxel-Kachel: Kante, Glanz oben links, Schatten unten rechts, leichte Farbstreuung
          vec2 q = vTileLocal.xz / vec2(${(TILE_W / 2).toFixed(4)}, ${(TILE_L / 2).toFixed(4)});
          float side = step(0.02, -vTileLocal.y);
          float m = max(abs(q.x), abs(q.y));
          float sm = pxZ * 0.8;
          seam = max(mix(0.14, smoothstep(0.86 - sm, 0.96 + sm * 0.5, m), mid), side);
          stoneH = vTileRnd;
          float bevel = step(0.74, -q.x) + step(0.74, -q.y) - step(0.74, q.x) - step(0.74, q.y);
          bevel *= fine;
          float lane = step(abs(abs(vDimWorld.x) - ${TILE_W.toFixed(4)}), ${(TILE_W / 2).toFixed(4)});
          diffuseColor.rgb *= (0.86 + 0.18 * stoneH) * (1.0 + bevel * 0.12) * (1.0 - lane * 0.12) * (1.0 - seam * 0.5);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // Glanz des Hauptlichts auf der ebenen Fahrbahn (Fugen matt)
          vec3 rv = normalize(cameraPosition - vDimWorld);
          vec3 rh = normalize(rv + vec3(0.384, 0.768, 0.512));
          float gl = uStyle < 0.5 ? 0.5 : uStyle > 5.5 ? mix(0.7, 0.25, dimT) : uStyle > 4.5 ? mix(0.12, 0.6, dimT) : uStyle > 3.5 ? mix(0.08, 0.3, dimT) : uStyle > 2.5 ? mix(0.5, 0.25, dimT) : uStyle > 1.5 ? mix(0.5, 0.05, dimT) : 0.25;
          totalEmissiveRadiance += mix(uPoolA, uPoolB, dimT) * pow(max(rh.y, 0.0), 24.0) * gl * (1.0 - seam) * (0.6 + 0.4 * stoneH) * 0.35;
          float ax = abs(vDimWorld.x);
          float wet = uStyle < 0.5 ? 1.0 : uStyle > 5.5 ? mix(0.9, 0.6, dimT) : uStyle > 4.5 ? mix(0.25, 0.32, dimT) : uStyle > 3.5 ? mix(0.15, 0.4, dimT) : uStyle > 2.5 ? mix(0.35, 0.6, dimT) : uStyle > 1.5 ? mix(0.7, 0.15, dimT) : 0.35;
          float puddle = 0.55 + 0.45 * sin(rz * 0.349 + sin(vDimWorld.x * 1.7) * 2.0) * sin(rz * 0.1047 - uWetTime * 0.4);
          float edge = exp(-pow((ax - 3.55) / 0.45, 2.0));
          float lnG = exp(-pow((ax - 1.1) / 0.22, 2.0)) * (0.5 + 0.5 * sin(rz * 1.2566));
          vec3 ec = mix(uEdgeA, uEdgeB, dimT);
          vec3 lc = mix(uLineA, uLineB, dimT);
          totalEmissiveRadiance += (ec * edge * (0.5 + edgeRun(vDimWorld.z) * ${TUNING.render.edgeRun.toFixed(2)}) + lc * lnG * 0.18) * puddle * (1.0 - seam * 0.7) * wet;
          // Lichtkegel der Pfosten (alle 10 m an beiden Rändern)
          float pz = mod(rz + 5.0, 10.0) - 5.0;
          float pool = exp(-pz * pz / 5.0) * exp(-pow(ax - 3.0, 2.0) / 1.6);
          totalEmissiveRadiance += mix(uPoolA, uPoolB, dimT) * pool * uRoadLight * (0.75 + 0.25 * puddle);
          // Schein der Düsen unter dem Board: verbindet die Figur mit der Welt
          vec2 bd = vec2(vDimWorld.x - uBoard.x, vDimWorld.z - uBoard.y);
          totalEmissiveRadiance += uBoardCol * exp(-bd.x * bd.x * 1.1 - bd.y * bd.y * 0.28) * uBoard.z * (1.0 - seam * 0.5);
          // Nexus: Energie in den Rissen, im Beat jagt ein Puls auf den Endgegner zu
          if (uStyle > 5.5) {
            float run = exp(-5.0 * fract(uRunBeat * 0.5 + rz / 40.0));
            totalEmissiveRadiance += lc * nexGlow * (0.3 + 0.9 * run);
          }
          // Glitch-Dimension: Raster glimmt, Lauflicht zieht über die Kacheln
          if (abs(uStyle - 1.0) < 0.5) {
            float sweep = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(rz * 0.6981 + uWetTime * 3.0), 6.0);
            totalEmissiveRadiance += lc * seam * (1.0 - step(0.02, -vTileLocal.y)) * dimT * sweep * 0.6;
          }
        }`,
      );
  });
  return bendMaterial(mat);
}

/** Kachel-Attribut: Mitte (x, z), Zufall, zweiter Zufall. */
function withTile(g: THREE.BufferGeometry, cx: number, cz: number, rnd: number, rnd2: number): THREE.BufferGeometry {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([cx, cz, rnd, rnd2], i * 4);
  g.setAttribute('aTile', new THREE.BufferAttribute(a, 4));
  return g;
}

interface SegGeo {
  road: THREE.BufferGeometry;
  lines: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
}

function buildSegmentGeometry(): SegGeo {
  const L = TUNING.world.segmentLength;
  const road = new THREE.PlaneGeometry(ROAD_W, L, 1, 10); // Zwischenschritte für die Biegung
  road.rotateX(-Math.PI / 2);

  // Gestrichelte Spurtrenner (zwischen den Spuren), zusammengeführt
  const parts: THREE.BufferGeometry[] = [];
  const dash = 2.5;
  for (const x of [-1.1, 1.1]) {
    for (let z = -L / 2 + 1; z < L / 2; z += dash * 2) {
      const g = new THREE.PlaneGeometry(0.08, dash);
      g.rotateX(-Math.PI / 2);
      g.translate(x, 0.01, z + dash / 2);
      parts.push(g);
    }
  }
  const lines = mergeSimple(parts);

  // Leuchtende Randstreifen
  const e: THREE.BufferGeometry[] = [];
  for (const x of [-ROAD_W / 2, ROAD_W / 2]) {
    const g = new THREE.BoxGeometry(0.18, 0.12, L, 1, 1, 10);
    g.translate(x, 0.06, 0);
    e.push(g);
    // Pfosten alle 10 m – geben Tempogefühl
    for (let z = -L / 2; z < L / 2; z += 10) {
      const post = new THREE.BoxGeometry(0.14, 1.6, 0.14);
      post.translate(x * 1.08, 0.8, z);
      e.push(post);
      // Lampenkopf, zur Straße geneigt
      const arm = new THREE.BoxGeometry(0.5, 0.08, 0.08);
      arm.translate(x * 1.08 - Math.sign(x) * 0.22, 1.62, z);
      const head = new THREE.BoxGeometry(0.3, 0.14, 0.24);
      head.translate(x * 1.08 - Math.sign(x) * 0.45, 1.56, z);
      e.push(arm, head);
    }
  }
  return { road, lines, edges: mergeSimple(e) };
}

/** Pixel-Reich: jede Kachel ein eigener flacher Block (Deckel + Seiten), Rand aus Leuchtwürfeln. */
function buildPixelSegment(): SegGeo {
  const L = TUNING.world.segmentLength;
  let seed = 917;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const tiles: THREE.BufferGeometry[] = [];
  const lines: THREE.BufferGeometry[] = [];
  const edges: THREE.BufferGeometry[] = [];
  const rows = Math.round(L / TILE_L);
  for (let j = 0; j < rows; j++) {
    const cz = -L / 2 + (j + 0.5) * TILE_L;
    for (let i = -3; i <= 3; i++) {
      const cx = i * TILE_W;
      const r = rnd();
      const r2 = rnd();
      const g = new THREE.BoxGeometry(TILE_W, 0.6, TILE_L);
      // Unterseite weglassen (nie sichtbar): Index-Gruppe 3 ist −y
      const idx = Array.from(g.index!.array);
      idx.splice(3 * 6, 6);
      g.setIndex(idx);
      g.translate(cx, -0.3, cz);
      tiles.push(withTile(g, cx, cz, r, r2));
      // Spurtrenner: kleine Leuchtquadrate auf den Trenn-Kacheln, jede zweite Reihe
      if (Math.abs(i) === 1 && j % 2 === 0) {
        const d = new THREE.PlaneGeometry(0.16, 0.55);
        d.rotateX(-Math.PI / 2);
        d.translate(cx > 0 ? 1.1 : -1.1, 0.012, cz);
        lines.push(withTile(d, cx, cz, r, r2));
      }
    }
    // Rand: Leuchtwürfel-Reihe, alle 10 m ein Fackel-Pfeiler
    for (const sx of [-1, 1]) {
      const r = rnd();
      const ex = sx * (ROAD_W / 2 + 0.12);
      const b = new THREE.BoxGeometry(0.3, 0.26, TILE_L * 0.82);
      b.translate(ex, 0.13, cz);
      edges.push(withTile(b, ex, cz, r, rnd()));
      if (j % 8 === 0) {
        const px = sx * (ROAD_W / 2 + 0.45);
        const p = new THREE.BoxGeometry(0.22, 1.5, 0.22);
        p.translate(px, 0.75, cz);
        const h = new THREE.BoxGeometry(0.42, 0.42, 0.42);
        h.translate(px, 1.7, cz);
        edges.push(withTile(mergeSimple([p, h]), px, cz, r, 0.5));
      }
    }
  }
  return { road: mergeSimple(tiles), lines: mergeSimple(lines), edges: mergeSimple(edges) };
}

export class Track {
  readonly root = new THREE.Group();
  private readonly segments: THREE.Group[] = [];
  private readonly geos: SegGeo[] = [];
  private readonly roadUni = roadUniforms();
  private readonly roads = new Map<number, THREE.MeshLambertMaterial>();
  private readonly lineMat: THREE.MeshBasicMaterial;
  private readonly edgeMat: THREE.MeshBasicMaterial;

  constructor(world: WorldConfig) {
    const L = TUNING.world.segmentLength;
    this.geos[0] = buildSegmentGeometry();
    const { A, B } = world;
    const road = this.roadFor(world.style);
    this.lineMat = patched(dimMaterial(new THREE.MeshBasicMaterial(), A.line, B.line), 'roadLine');
    this.edgeMat = patched(dimMaterial(new THREE.MeshBasicMaterial(), A.edge, B.edge), 'roadEdge', (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${EDGE_RUN}`)
        .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>\ndiffuseColor.rgb *= 0.82 + edgeRun(vDimWorld.z) * ${TUNING.render.edgeRun.toFixed(2)};`);
    });
    const count = Math.ceil(TUNING.world.viewDistance / L) + 2;
    const g = this.geos[0];
    for (let i = 0; i < count; i++) {
      const seg = new THREE.Group();
      seg.add(new THREE.Mesh(g.road, road), new THREE.Mesh(g.lines, this.lineMat), new THREE.Mesh(g.edges, this.edgeMat));
      seg.position.z = L - i * L;
      this.root.add(seg);
      this.segments.push(seg);
    }
    this.setWorld(world);
  }

  /** Farben und Bauart der Welt übernehmen (im Tunnel, nicht sichtbar). */
  setWorld(world: WorldConfig): void {
    const { A, B } = world;
    const u = this.roadUni;
    const road = this.roadFor(world.style);
    u.uEdgeA.value.setHex(A.edge);
    u.uEdgeB.value.setHex(B.edge);
    u.uLineA.value.setHex(A.line);
    u.uLineB.value.setHex(B.line);
    u.uPoolA.value.setHex(A.pool);
    u.uPoolB.value.setHex(B.pool);
    setDimColors(road, A.road, B.road);
    setDimColors(this.lineMat, A.line, B.line);
    setDimColors(this.edgeMat, A.edge, B.edge);
    roadUni.uStyle.value = world.style;
    const gi = world.style === 1 ? 1 : 0;
    this.geos[gi] ??= gi === 1 ? buildPixelSegment() : buildSegmentGeometry();
    const g = this.geos[gi];
    for (const seg of this.segments) {
      const [r, l, e] = seg.children as THREE.Mesh[];
      r.geometry = g.road;
      r.material = road;
      l.geometry = g.lines;
      e.geometry = g.edges;
    }
  }

  /** Fahrbahn-Material eines Stils (einmalig gebaut). */
  roadFor(style: number): THREE.MeshLambertMaterial {
    let m = this.roads.get(style);
    if (!m) this.roads.set(style, (m = roadMaterial(style, this.roadUni)));
    return m;
  }

  /** Geometrie vorab bauen (Ladebildschirm statt Tunnel). */
  prepare(world: WorldConfig): THREE.Mesh {
    if (world.style === 1) this.geos[1] ??= buildPixelSegment();
    return new THREE.Mesh(this.geos[world.style === 1 ? 1 : 0].road, this.roadFor(world.style));
  }

  /** Lichtschein des Boards auf der Straße (Höhe schwächt ihn ab). */
  setBoard(x: number, z: number, height: number, power: number): void {
    roadUni.uBoard.value.set(x, z, (TUNING.render.underglow * (1 + 0.6 * power)) / (1 + height * 1.4));
  }

  setBoardColor(hex: number): void {
    roadUni.uBoardCol.value.setHex(hex);
  }

  /** Welt bewegt sich um dz auf den Spieler zu. */
  advance(dz: number): void {
    const L = TUNING.world.segmentLength;
    const total = this.segments.length * L;
    for (const seg of this.segments) {
      seg.position.z += dz;
      if (seg.position.z > L * 1.5) seg.position.z -= total;
    }
    roadUni.uRoadPhase.value = this.segments[0].position.z;
  }
}

/** Grundfarben eines dimMaterial nachträglich ändern. */
function setDimColors(mat: THREE.Material, a: number, b: number): void {
  const d = mat.userData.dimColors as { a: THREE.Color; b: THREE.Color } | undefined;
  d?.a.setHex(a);
  d?.b.setHex(b);
}
