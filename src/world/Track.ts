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

const RT = TUNING.render.tears;
/**
 * Weltenrisse: gezackte Risse in der Fahrbahn, in denen die andere Dimension zu sehen ist (dort wird einfach deren
 * Boden gezeichnet). Sie atmen im Beat. Flach und schmal – nie mit einer Grube zu verwechseln.
 */
const TEARS = /* glsl */ `
        float tearEdge = 0.0;
        {
          float tq = rz / ${RT.gap.toFixed(1)};
          float ti = floor(tq);
          float th = fract(sin(ti * 12.9898 + 4.1) * 43758.5453);
          float th2 = fract(th * 57.31);
          float tz = (fract(tq) - 0.5) * 2.0;
          // Mitte wandert als Blitzlinie, meist am Rand, selten quer über die Spuren
          float calm = 1.0 - smoothstep(0.25, 0.9, fwidth(vDimWorld.z)); // fern: glatter Strich, sonst flimmern die Zacken
          float saw = mix(0.38, abs(fract(rz * 0.31 + th) - 0.5) + 0.5 * abs(fract(rz * 0.83 + th2) - 0.5), calm);
          float tx = (th2 < 0.5 ? -1.0 : 1.0) * (1.4 + 1.9 * th) + tz * (th - 0.5) * 2.6 + (saw - 0.38) * 1.5;
          float tlen = 0.62 + 0.3 * th2;
          float tw = ${RT.width.toFixed(2)} * (0.6 + 0.8 * th2) * (1.0 - tz * tz / (tlen * tlen)) * (1.0 + ${RT.breath.toFixed(2)} * exp(-4.0 * fract(uRunBeat)));
          float td = abs(vDimWorld.x - tx) - tw;
          float tp = fwidth(vDimWorld.x) * 1.2 + 0.4 * fwidth(vDimWorld.z) * 0.2 + 0.004;
          float has = (0.35 + 0.65 * calm) * step(th, ${RT.chance.toFixed(2)}) * step(0.02, tw);
          float tear = smoothstep(tp, -tp, td) * has;
          tearEdge = smoothstep(0.09 + tp, 0.0, abs(td)) * has;
          if (tear > 0.0) {
            float seen = mix(dimT, 1.0 - dimT, tear);
            diffuseColor.rgb += mix(uColA, uColB, seen) - mix(uColA, uColB, dimT);
            dimT = seen;
          }
        }`;

/** Comic-Druck auf der Fahrbahn: Punktraster als Schatten zum Rand hin, große gemalte Zeichen. */
const INK = /* glsl */ `
        {
          float ax1 = abs(vDimWorld.x);
          // Raster 45° gedreht, Punkte wachsen zum Rand; fern nur noch der Mittelwert (kein Flimmern)
          if (ax1 > 0.8) {
          vec2 hp = vec2(vDimWorld.x + rz, vDimWorld.x - rz) * 2.3;
          float hg = smoothstep(1.5, 4.2, ax1 + 0.8 * sin(rz * 0.11 + vDimWorld.x * 0.4));
          float hr = 0.5 * sqrt(hg) * 0.86;
          float hs = pxZ * 1.6 + 0.02;
          float dots = smoothstep(hr + hs, hr - hs, length(fract(hp) - 0.5));
          dots = mix(hg * 0.55, dots, mid);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * diffuseColor.rgb * 0.8 + mix(uEdgeB, uEdgeA, dimT) * 0.04, dots * ${TUNING.render.dots.toFixed(2)});
          }
          // Gemalte Zeichen: Stern, Doppelring oder Raute, leicht abgefahren
          float mq = rz / ${TUNING.render.muralGap.toFixed(1)};
          float mi = floor(mq);
          float mh = fract(sin(mi * 78.233 + 1.7) * 43758.5453);
          vec2 mp = vec2(vDimWorld.x - (floor(mh * 3.0) - 1.0) * 2.2 * step(0.4, fract(mh * 7.0)), (fract(mq) - 0.5) * ${TUNING.render.muralGap.toFixed(1)}) * vec2(1.0, 0.72);
          float ml = length(mp);
          if (ml < 1.9 && mid > 0.0) {
          float md;
          float kind = fract(mh * 13.7);
          if (kind < 0.4) {
            float ma = atan(mp.x, mp.y);
            float star = abs(fract(ma * 0.7957747) - 0.5) * 2.0;
            md = ml - mix(0.72, 1.75, star * star * 0.55 + star * 0.45);
          } else if (kind < 0.7) md = max(abs(ml - 1.25) - 0.3, 0.55 - ml) * step(0.75, ml) + (ml - 0.45) * step(ml, 0.75);
          else md = abs(abs(mp.x) + abs(mp.y) - 1.15) - 0.3;
          float mpx = 0.7 * (pxX + pxZ * 0.72) + 0.01;
          float worn = 0.72 + 0.28 * sin(vDimWorld.x * 5.3 + sin(rz * 3.1) * 2.0) * sin(rz * 4.7 + vDimWorld.x * 2.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(uLineA, uLineB, dimT) * 0.75, smoothstep(mpx, -mpx, md) * mix(1.0, worn, fine) * mid * (1.0 - 0.7 * seam) * ${TUNING.render.mural.toFixed(2)});
          }
        }`;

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
        varying vec3 vTileLocal; varying float vTileRnd;`,
      )
      .replace(
        '#include <alphamap_fragment>',
        `#include <alphamap_fragment>
        float rz = vDimWorld.z - uRoadPhase;
        ${TEARS}
        float seam; float stoneH; float nexGlow = 0.0;
        // Größe eines Pixels auf der Straße (m): Muster feiner als das werden weich ausgeblendet, sonst flimmern sie beim Fahren
        float pxZ = fwidth(vDimWorld.z); float pxX = fwidth(vDimWorld.x);
        float fine = 1.0 - smoothstep(0.12, 0.5, pxZ);
        float mid = 1.0 - smoothstep(0.35, 1.3, pxZ);
        if (uStyle < 0.5) {
          // Pflaster: versetzte Steine mit Fugen, leicht unterschiedliche Helligkeit
          vec2 tc = vec2(vDimWorld.x * 1.25, rz * 0.8);
          tc.x += step(1.0, mod(floor(tc.y), 2.0)) * 0.5;
          vec2 tf = abs(fract(tc) - 0.5);
          float sw = 0.4 * pxZ;
          seam = smoothstep(0.41 - sw, 0.48 + sw, max(tf.x, tf.y)) * mid + 0.2 * (1.0 - mid);
          stoneH = fract(sin(dot(floor(tc), vec2(12.9898, 78.233))) * 43758.5453);
          stoneH = mix(0.5, stoneH, mid);
          diffuseColor.rgb *= (0.82 + 0.3 * stoneH) * (1.0 - seam * 0.6);
        } else if (uStyle > 5.5) {
          // Nexus: verzogene Schollen. A = Sternenglas über der Leere mit Energie in den Rissen,
          // B = schwarzer Basalt, in den Rissen fließt geschmolzenes Licht
          vec2 np = vec2(vDimWorld.x, rz);
          np += vec2(sin(np.y * 0.9 + sin(np.x * 0.7) * 1.3), sin(np.x * 1.3 + np.y * 0.35)) * 0.42;
          vec2 nc = np / vec2(2.3, 3.4);
          nc.x += step(1.0, mod(floor(nc.y), 2.0)) * 0.5;
          vec2 nf = fract(nc);
          vec2 nd = min(nf, 1.0 - nf) * vec2(2.3, 3.4);
          float ne = min(nd.x, nd.y);
          stoneH = fract(sin(dot(floor(nc), vec2(12.9898, 78.233))) * 43758.5453);
          float crackN = smoothstep(0.05 + pxZ, 0.0, ne) * mid;
          float haloN = exp(-ne * 5.0) * mid;
          vec2 sg = vec2(vDimWorld.x, rz) * 3.2;
          float stN = step(0.95, fract(sin(dot(floor(sg), vec2(41.3, 17.9))) * 9137.1)) * smoothstep(0.28, 0.05, length(fract(sg) - 0.5)) * fine;
          vec3 glass = diffuseColor.rgb * (0.7 + 0.5 * stoneH) * (1.0 + 0.25 * sin(np.x * 0.8 + np.y * 0.5)) + vec3(0.6, 0.8, 1.0) * stN * 0.8;
          float ash = fract(sin(dot(floor(vec2(vDimWorld.x, rz) * 4.0), vec2(7.3, 91.7))) * 4371.7);
          vec3 basalt = diffuseColor.rgb * (0.65 + 0.4 * stoneH + 0.25 * mix(0.5, ash, fine));
          seam = crackN;
          nexGlow = crackN + haloN * 0.2;
          diffuseColor.rgb = mix(glass, basalt, dimT);
        } else if (uStyle > 4.5) {
          // Dschungel: große Tempelplatten, Moos wächst aus den Fugen, Sonnenflecken (A)
          // ↔ roter Prunkboden mit Goldfugen und Gold-Intarsien, Münzen glitzern (B)
          vec2 sc = vec2(vDimWorld.x / 2.2 + 0.5, rz / 2.5);
          float odd = step(1.0, mod(floor(sc.y), 2.0));
          vec2 sa = sc + vec2(odd * 0.5, 0.0);
          vec2 sf = fract(sa);
          vec2 sd = min(sf, 1.0 - sf) * vec2(2.2, 2.5);
          float gapA = smoothstep(0.05 + pxZ, 0.0, min(sd.x, sd.y) - 0.02) * mid;
          stoneH = fract(sin(dot(floor(sa), vec2(12.9898, 78.233))) * 43758.5453);
          float mo = sin(vDimWorld.x * 2.3 + sin(rz * 1.1) * 1.4) * sin(rz * 1.7 + stoneH * 6.0) * 0.5 + 0.5;
          float moss = max(gapA, smoothstep(0.42, 0.0, min(sd.x, sd.y)) * smoothstep(0.35, 0.75, mo) * mix(0.5, 1.0, fine));
          moss = max(moss, smoothstep(2.7, 3.6, abs(vDimWorld.x) + mo * 0.5) * 0.8);
          float leaf = smoothstep(0.25, 0.75, sin(vDimWorld.x * 1.3 + rz * 0.35 + sin(rz * 0.8 + uWetTime * 0.5)) * sin(rz * 0.6 - vDimWorld.x * 0.9) * 0.5 + 0.5);
          vec3 stone = diffuseColor.rgb * (0.82 + 0.26 * stoneH) * mix(0.82, 1.2, leaf);
          stone = mix(stone, vec3(0.12, 0.42, 0.06) * (0.8 + 0.5 * mo), moss * 0.85);
          // B: Quadratplatten mit Goldrahmen, jede zweite mit Raute
          vec2 gf = abs(fract(sc) - 0.5);
          float frame = smoothstep(0.5 - 0.035 - pxZ * 0.2, 0.5 - 0.02, max(gf.x, gf.y)) * mid;
          float ro = gf.x + gf.y;
          float raute = smoothstep(0.05, 0.02, abs(ro - 0.3)) * step(0.5, mod(floor(sc.x) + floor(sc.y), 2.0)) * mix(0.35, 1.0, fine) * mid;
          vec2 gi2 = floor(vec2(vDimWorld.x, rz) * 2.6);
          float coin = step(0.93, fract(sin(dot(gi2, vec2(41.3, 17.9))) * 9137.1)) * smoothstep(0.3, 0.22, length(fract(vec2(vDimWorld.x, rz) * 2.6) - 0.5)) * fine * smoothstep(2.0, 3.0, abs(vDimWorld.x));
          vec3 royal = diffuseColor.rgb * (0.8 + 0.3 * stoneH);
          royal = mix(royal, vec3(0.6, 0.3, 0.05) * (0.9 + 0.25 * sin(rz * 0.8 + vDimWorld.x + uWetTime)), clamp(frame + raute * 0.8 + coin, 0.0, 1.0));
          seam = mix(moss, frame * 0.3, dimT);
          diffuseColor.rgb = mix(stone, royal, dimT);
        } else if (uStyle > 3.5) {
          // Wüste: Sandstein-Platten mit wandernden Sandrippeln (A) ↔ Meeresboden-Sand mit tanzenden Lichtnetzen (B)
          vec2 sc = vec2(vDimWorld.x / 1.95, rz / 3.0);
          sc.x += step(1.0, mod(floor(sc.y), 2.0)) * 0.5;
          vec2 sf = fract(sc);
          vec2 sd = min(sf, 1.0 - sf);
          float slab = smoothstep(0.03 + pxZ, 0.0, min(sd.x * 1.95, sd.y * 3.0) - 0.01) * mid;
          stoneH = fract(sin(dot(floor(sc), vec2(12.9898, 78.233))) * 43758.5453);
          float rip = sin(rz * 4.2 + sin(vDimWorld.x * 0.9 + rz * 0.15) * 2.2 + uWetTime * 0.8) * fine;
          float drift = smoothstep(0.2, 0.8, sin(vDimWorld.x * 0.55 + rz * 0.21 + stoneH * 3.0) * 0.5 + 0.5);
          vec3 stone = diffuseColor.rgb * (0.86 + 0.22 * stoneH) * (1.0 - slab * 0.45);
          stone = mix(stone, diffuseColor.rgb * vec3(1.18, 1.05, 0.85) * (0.95 + 0.07 * rip), drift * 0.75);
          vec2 cq = vec2(vDimWorld.x, rz) * 0.55;
          float c1 = abs(sin(cq.x * 2.1 + sin(cq.y * 1.7 + uWetTime * 1.1) * 1.3 + uWetTime * 0.6));
          float c2 = abs(sin(cq.y * 2.3 + sin(cq.x * 1.5 - uWetTime * 0.9) * 1.4 - uWetTime * 0.5));
          float caus = mix(0.18, pow(1.0 - min(c1, c2), 6.0), fine);
          vec3 sea = diffuseColor.rgb * (0.85 + 0.12 * rip * 0.5 + 0.12 * stoneH) + vec3(0.25, 0.75, 0.7) * caus * 0.4;
          seam = mix(slab * (1.0 - drift), 0.0, dimT);
          diffuseColor.rgb = mix(stone, sea, dimT);
        } else if (uStyle > 2.5) {
          // Spielzeug: Plastik-Rennbahn aus Steckteilen mit Puzzle-Nasen (A) ↔ Nachtbahn mit Kratzern und Schleimpfützen (B)
          float pl = rz / 4.0;
          float pf = fract(pl);
          float nose = smoothstep(0.32, 0.26, length(vec2(mod(vDimWorld.x + 1.1, 2.2) - 1.1, (pf - 0.5) * 4.0 - 1.9)));
          float joint = smoothstep(0.03 + pxZ * 0.25, 0.0, min(pf, 1.0 - pf)) * mid;
          stoneH = fract(sin(floor(pl) * 12.9898) * 43758.5453);
          float gloss = 0.92 + 0.08 * sin(vDimWorld.x * 3.0 + rz * 0.5);
          vec3 plastic = diffuseColor.rgb * gloss * (0.95 + 0.1 * stoneH) * (1.0 - joint * 0.5) * (1.0 - nose * 0.12);
          // Rand-Bordstein rot-weiß
          float ax0 = abs(vDimWorld.x);
          float kerb = step(3.3, ax0);
          float kz = smoothstep(-0.5, 0.5, (abs(fract(rz * 0.5) - 0.5) - 0.25) * 2.0 / max(pxZ, 0.01));
          plastic = mix(plastic, mix(vec3(0.95, 0.95, 0.92), vec3(0.9, 0.16, 0.14), mix(0.5, kz, mid)), kerb);
          // B: Kratzer und Schleim
          float scr = smoothstep(0.015, 0.0, abs(fract(vDimWorld.x * 0.7 + rz * 0.23 + stoneH) - 0.5) - 0.48) * step(0.6, fract(sin(floor(rz * 0.7) * 7.1) * 937.3)) * fine;
          float sl = smoothstep(0.62, 0.7, fract(sin(dot(floor(vec2(vDimWorld.x * 0.45, rz * 0.3)), vec2(12.9, 78.2))) * 4375.8) * (0.7 + 0.3 * sin(vDimWorld.x * 2.0 + rz)));
          vec3 night = diffuseColor.rgb * (0.85 + 0.2 * stoneH) * (1.0 - joint * 0.6) + vec3(0.2) * scr;
          night = mix(night, vec3(0.25, 0.85, 0.2), sl * 0.85);
          seam = joint;
          diffuseColor.rgb = mix(plastic, night, dimT);
        } else if (uStyle > 1.5) {
          // Uhrwerk: genietete Metallplatten (A glänzend) ↔ Rostplatten mit Moos in den Fugen (B)
          vec2 pc = vec2(vDimWorld.x / ${(ROAD_W / 4).toFixed(4)}, rz / 2.5);
          pc.x += step(1.0, mod(floor(pc.y), 2.0)) * 0.5;
          vec2 pf = fract(pc);
          vec2 pd = min(pf, 1.0 - pf);
          seam = smoothstep(0.035 + pxZ, 0.0, min(pd.x * 1.95, pd.y * 2.5) - 0.005) * mid;
          stoneH = fract(sin(dot(floor(pc), vec2(12.9898, 78.233))) * 43758.5453);
          vec2 rv = abs(pf - 0.5) - vec2(0.42, 0.4);
          float rivet = smoothstep(0.05, 0.02, length(rv * vec2(1.95, 2.5))) * fine;
          float brush = 0.94 + 0.06 * sin(vDimWorld.x * 40.0 + stoneH * 9.0) * (1.0 - smoothstep(0.02, 0.07, pxX));
          vec3 metal = diffuseColor.rgb * (0.85 + 0.25 * stoneH) * brush;
          float rn = fract(sin(dot(floor(vec2(vDimWorld.x, rz) * 3.0), vec2(41.3, 17.9))) * 9137.1);
          float rn2 = fract(sin(dot(floor(vec2(vDimWorld.x, rz) * 0.9), vec2(7.3, 91.7))) * 4371.7);
          vec3 rusty = diffuseColor.rgb * (0.75 + 0.35 * mix(0.25, rn * rn2, fine) + 0.2 * stoneH);
          rusty = mix(rusty, vec3(0.16, 0.26, 0.1), seam * 0.9);
          diffuseColor.rgb = mix(metal * (1.0 - seam * 0.6), rusty, dimT);
          diffuseColor.rgb += mix(vec3(0.5, 0.36, 0.12), vec3(0.12, 0.06, 0.02), dimT) * rivet;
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
      .replace('#include <normal_fragment_begin>', `${INK}\n#include <normal_fragment_begin>`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += tearEdge * mix(uEdgeA, uEdgeB, dimT) * ${(0.8).toFixed(1)};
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
          float line = exp(-pow((ax - 1.1) / 0.22, 2.0)) * (0.5 + 0.5 * sin(rz * 1.2566));
          vec3 ec = mix(uEdgeA, uEdgeB, dimT);
          vec3 lc = mix(uLineA, uLineB, dimT);
          totalEmissiveRadiance += (ec * edge * (0.5 + edgeRun(vDimWorld.z) * ${TUNING.render.edgeRun.toFixed(2)}) + lc * line * 0.18) * puddle * (1.0 - seam * 0.7) * wet;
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
            totalEmissiveRadiance += lc * nexGlow * (0.4 + 1.1 * run);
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
