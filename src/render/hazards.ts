// Gefahren mit Tiefe, ohne extra Geometrie:
// - Loch: flache Fläche, der Shader rechnet den Blick in eine echte Grube (Interior Mapping):
//   Kürbis-Nacht = Felsschichten mit Glühadern, unten wirbelt die Leere; Bonbon-Welt = Tortenschichten, unten blubbert Karamell.
// - Riss-Wand-Membran: wabernde Energie, in der Mitte schimmert die andere Dimension durch, Rand in Gefahrenfarbe.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { waveUniforms } from './materials';
import { bendUniforms, BEND_GLSL } from './bend';

const GAP_DEPTH = 5.0;

/** Stil der Welt (0 = Kürbis-Nacht, 1 = Pixel-Reich), für alle Gruben geteilt. */
export const hazardStyle = { value: 0 };
/** Pixel-Reich: Abstand (m), ab dem die Kacheln über einer Grube wegbrechen (Spiel setzt ihn je nach Tempo). */
export const hazardCrumble = { value: 40 };

/** mode: 'wave' = folgt der Dimensionswelle, 'A'/'B' = feste Optik. */
export function gapMaterial(mode: 'wave' | 'A' | 'B'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...waveUniforms,
      ...bendUniforms,
      uMode: { value: mode === 'wave' ? -1 : mode === 'A' ? 0 : 1 },
      uDanger: { value: new THREE.Color(PALETTE.danger) },
      uStyle: hazardStyle,
      uCrumble: hazardCrumble,
    },
    vertexShader: /* glsl */ `
      ${BEND_GLSL}
      varying vec3 vLocal; varying vec3 vCam; varying vec2 vSize; varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec3 origin = modelMatrix[3].xyz;
        vLocal = w.xyz - origin;
        vCam = cameraPosition - origin;
        vSize = vec2(length(modelMatrix[0].xyz), length(modelMatrix[2].xyz));
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * bendWorld(w);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo;
      uniform float uMode; uniform float uTime; uniform vec3 uDanger; uniform float uStyle; uniform float uCrumble;
      varying vec3 vLocal; varying vec3 vCam; varying vec2 vSize; varying vec3 vWorld;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float dimT = uMode < -0.5 ? (distance(vWorld, uWaveOrigin) < uWaveRadius ? uTo : uFrom) : uMode;
        vec3 o = vec3(vLocal.x, 0.0, vLocal.z);
        vec3 d = normalize(o - vCam);
        float hx = vSize.x * 0.5; float hz = vSize.y * 0.5;
        // Strahl in die Grube: nächste Wand oder Boden
        float tb = -${GAP_DEPTH.toFixed(1)} / min(d.y, -1e-3);
        float tx = d.x > 0.0 ? (hx - o.x) / max(d.x, 1e-4) : (-hx - o.x) / min(d.x, -1e-4);
        float tz = d.z > 0.0 ? (hz - o.z) / max(d.z, 1e-4) : (-hz - o.z) / min(d.z, -1e-4);
        float t = min(tb, min(tx, tz));
        vec3 h = o + d * t;
        float depth = clamp(-h.y / ${GAP_DEPTH.toFixed(1)}, 0.0, 1.0);
        bool bottom = tb <= min(tx, tz);
        // Koordinate entlang der Wand (für Muster)
        float along = (tx < tz) ? h.z : h.x;
        // Pixelgröße auf der Straße (m): feine Raster in der Ferne weich ausblenden, sonst flimmern sie
        float px = max(fwidth(vWorld.x), fwidth(vWorld.z));
        float fine = 1.0 - smoothstep(0.08, 0.35, px);
        vec3 colA; vec3 colB;
        if (bottom) {
          // A: wirbelnde Leere mit Sternen, B: blubberndes Karamell
          vec2 q = h.xz * 0.6;
          float ang = atan(q.y, q.x) + uTime * 0.6 + length(q) * 1.5;
          float sw = 0.5 + 0.5 * sin(ang * 3.0 + noise(q * 2.0 + uTime * 0.3) * 4.0);
          float star = step(0.97, hash(floor(h.xz * 6.0))) * (0.5 + 0.5 * sin(uTime * 4.0 + hash(floor(h.xz * 6.0)) * 30.0));
          colA = mix(vec3(0.05, 0.0, 0.12), vec3(0.45, 0.1, 0.8), sw * 0.7) + vec3(0.5, 0.9, 1.0) * star;
          float bub = smoothstep(0.75, 0.95, noise(h.xz * 2.5 + vec2(0.0, uTime * 0.8)));
          colB = mix(vec3(0.75, 0.32, 0.08), vec3(1.0, 0.62, 0.25), sw) + vec3(1.0, 0.85, 0.6) * bub * 0.6;
        } else {
          // Wände: A Felsschichten mit pink-roten Glühadern, B Tortenschichten
          float y = -h.y + noise(vec2(along * 1.3, 0.0)) * 0.25;
          float band = fract(y * 1.4);
          float layer = floor(y * 1.4);
          vec3 rock = mix(vec3(0.16, 0.11, 0.24), vec3(0.28, 0.2, 0.38), hash(vec2(layer, 3.0)));
          rock *= 0.75 + 0.35 * noise(vec2(along * 3.0, y * 6.0));
          float vein = smoothstep(0.035, 0.0, abs(noise(vec2(along * 0.8, y * 0.9)) - 0.5)) * (0.6 + 0.4 * sin(uTime * 3.0 + y * 2.0));
          colA = rock + uDanger * vein * 0.9;
          float cl = mod(layer, 3.0);
          vec3 cake = cl < 0.5 ? vec3(0.95, 0.72, 0.38) : cl < 1.5 ? vec3(1.0, 0.97, 0.92) : vec3(0.92, 0.25, 0.45);
          cake *= 0.85 + 0.15 * smoothstep(0.0, 0.15, band) * smoothstep(1.0, 0.85, band);
          colB = cake + vec3(0.25, 0.1, 0.0) * step(0.9, hash(floor(vec2(along, y) * 9.0)));
        }
        if (abs(uStyle - 1.0) < 0.5) {
          // Pixel-Reich: A = Erd- und Steinblöcke, unten tiefe Leere mit fallenden Pixeln;
          // B = schwarzer Schacht mit magenta Gitter (Drahtgitter-Glitch)
          vec2 wc = bottom ? h.xz : vec2(along, -h.y);
          vec2 cell = floor(wc * 2.2);
          vec2 f = abs(fract(wc * 2.2) - 0.5);
          float edge = mix(0.16, smoothstep(0.42 - px * 1.1, 0.5 + px * 0.5, max(f.x, f.y)), fine);
          float lay = floor(-h.y * 2.2);
          vec3 dirt = lay < 1.0 ? vec3(0.23, 0.72, 0.32) : lay < 3.0 ? vec3(0.45, 0.3, 0.18) : vec3(0.32, 0.32, 0.4);
          dirt *= (0.8 + 0.3 * hash(cell)) * (1.0 - edge * 0.45);
          float fall = step(0.93, hash(vec2(cell.x, floor(wc.y * 2.2 + uTime * 6.0))));
          colA = bottom ? vec3(0.02, 0.03, 0.1) + vec3(0.3, 0.6, 1.0) * fall * 0.5 : dirt;
          float scan = 0.6 + 0.4 * sin(-h.y * 6.0 + uTime * 5.0);
          colB = vec3(0.02, 0.0, 0.04) + vec3(0.9, 0.2, 1.0) * edge * scan;
        }
        if (uStyle > 1.5) {
          // Uhrwerk: A = Eisenplatten mit Nieten, unten drehen sich Messing-Zahnräder vor Glut;
          // B = Rostplatten mit Moos, unten stehendes grünes Wasser
          vec2 wc = bottom ? h.xz : vec2(along, -h.y);
          vec2 pq = wc * vec2(0.8, 1.2);
          vec2 pc = floor(pq);
          vec2 pf = fract(pq);
          float pseam = smoothstep(0.05, 0.0, min(min(pf.x, 1.0 - pf.x), min(pf.y, 1.0 - pf.y)) - 0.01);
          vec2 rv = abs(pf - 0.5);
          float rivet = smoothstep(0.06, 0.03, length(rv - vec2(0.4, 0.38)));
          float ph = hash(pc);
          vec3 iron = mix(vec3(0.14, 0.18, 0.3), vec3(0.2, 0.25, 0.4), ph) * (1.0 - pseam * 0.6) + vec3(0.85, 0.62, 0.25) * rivet;
          float band = step(fract(-h.y * 0.5), 0.12);
          iron = mix(iron, vec3(0.75, 0.55, 0.22), band * 0.8);
          vec2 gq = fract(h.xz * 0.45) - 0.5;
          vec2 gi = floor(h.xz * 0.45);
          float gdir = mod(gi.x + gi.y, 2.0) * 2.0 - 1.0;
          float gr = length(gq);
          float gang = atan(gq.y, gq.x) + gdir * (floor(uTime * 2.5) + smoothstep(0.0, 0.3, fract(uTime * 2.5))) * 0.2618;
          float tooth = step(0.5, fract(gang * 1.9099));
          float gear = step(gr, 0.36 + 0.07 * tooth) * step(0.12, gr) * (1.0 - step(0.2, gr) * step(gr, 0.27) * step(0.5, fract(gang * 0.6366 + 0.25)));
          vec3 glowc = vec3(0.9, 0.35, 0.08) * (0.5 + 0.5 * noise(h.xz + uTime * 0.5));
          colA = bottom ? mix(glowc * 0.5, vec3(0.85, 0.6, 0.22), gear) : iron;
          float rustN = noise(wc * 2.5);
          vec3 rustc = mix(vec3(0.42, 0.18, 0.07), vec3(0.62, 0.3, 0.12), rustN) * (1.0 - pseam * 0.5);
          rustc = mix(rustc, vec3(0.28, 0.42, 0.18), smoothstep(0.55, 0.75, noise(wc * 1.3 + 7.0)) * smoothstep(1.6, 0.0, -h.y));
          float rip = 0.5 + 0.5 * sin(length(h.xz) * 6.0 - uTime * 2.0);
          colB = bottom ? vec3(0.08, 0.16, 0.08) + vec3(0.18, 0.3, 0.12) * rip * 0.4 : rustc;
        }
        if (abs(uStyle - 3.0) < 0.5) {
          // Spielzeug: A = Holzplatte (Schichtholz), unten bunter Teppich mit Bauklötzen;
          // B = dunkles Holz mit Krallenspuren, unten blubbert leuchtender Schleim
          vec2 wc = bottom ? h.xz : vec2(along, -h.y);
          float ply = fract(-h.y * 3.0);
          vec3 wood = mix(vec3(0.86, 0.62, 0.36), vec3(0.95, 0.75, 0.48), mix(0.5, step(0.5, ply), fine)) * (0.9 + 0.1 * noise(vec2(along * 4.0, -h.y * 30.0)));
          vec2 cp = floor(h.xz * 0.7);
          float ck = mod(cp.x + cp.y, 2.0);
          float ring = smoothstep(0.08, 0.0, abs(fract(length(h.xz) * 0.25) - 0.5) - 0.42);
          vec3 rug = mix(vec3(0.18, 0.45, 0.85), vec3(0.95, 0.78, 0.25), ck) * 0.8 + vec3(0.9, 0.25, 0.2) * ring * 0.5;
          colA = bottom ? rug : wood;
          float claw = smoothstep(0.06, 0.0, abs(fract(along * 0.6 - h.y * 0.25) - 0.5) - 0.45) * step(0.5, noise(vec2(floor(along * 0.6), 3.0)));
          vec3 dark = vec3(0.12, 0.1, 0.2) * (0.8 + 0.3 * step(0.5, ply)) + vec3(0.25, 0.9, 0.3) * claw * 0.25;
          float blob = noise(h.xz * 1.5 + vec2(0.0, uTime * 0.6));
          vec3 slime = vec3(0.12, 0.55, 0.1) + vec3(0.4, 1.0, 0.3) * smoothstep(0.55, 0.8, blob) * (0.6 + 0.4 * sin(uTime * 3.0 + blob * 9.0));
          colB = bottom ? slime : dark;
        }
        if (abs(uStyle - 4.0) < 0.5) {
          // Wüste: A = Sandsteinschichten, unten rieselt Sand in die Tiefe;
          // B = blaue Tiefsee-Schlucht, Luftblasen steigen auf
          vec2 wc = bottom ? h.xz : vec2(along, -h.y);
          float sy = -h.y + noise(vec2(along * 0.7, 0.0)) * 0.4;
          float sl = floor(sy * 2.2);
          vec3 sand = mix(vec3(0.85, 0.45, 0.22), vec3(0.98, 0.66, 0.36), hash(vec2(sl, 5.0)));
          sand = mix(sand, vec3(0.88, 0.3, 0.5), step(0.82, hash(vec2(sl, 9.0))) * 0.6);
          sand *= 0.85 + 0.2 * noise(vec2(along * 2.0, sy * 9.0));
          float fall = noise(vec2(h.x * 3.0, h.z * 3.0 + uTime * 2.5));
          vec3 pit = mix(vec3(0.45, 0.18, 0.12), vec3(1.0, 0.7, 0.35), smoothstep(0.4, 0.8, fall));
          colA = bottom ? pit : sand;
          float bubble = step(0.92, hash(floor(vec2(along * 3.0, -h.y * 3.0 - uTime * 3.0))));
          vec3 deep = mix(vec3(0.03, 0.12, 0.3), vec3(0.08, 0.3, 0.5), noise(wc * 1.5 + uTime * 0.2));
          float caus = pow(1.0 - abs(sin(h.x * 2.0 + sin(h.z * 1.7 + uTime) * 1.4)), 8.0);
          colB = (bottom ? vec3(0.02, 0.06, 0.18) + vec3(0.2, 0.9, 0.85) * caus * 0.25 : deep) + vec3(0.6, 1.0, 1.0) * bubble * 0.7;
        }
        if (uStyle > 5.5) {
          // Nexus: A = Riss ins All (Sternwirbel), B = Schlund aus geschmolzenem Licht
          vec2 wc = bottom ? h.xz : vec2(along, -h.y);
          float n = noise(wc * 1.6);
          float cr = smoothstep(0.07, 0.0, abs(noise(wc * 1.1 + 3.0) - 0.5));
          float ang = atan(h.z, h.x) * 3.0 + length(h.xz) * 1.6 - uTime * 2.0;
          float sw = 0.5 + 0.5 * sin(ang + n * 2.0);
          float star = step(0.95, hash(floor(wc * 5.0)));
          colA = bottom ? mix(vec3(0.02, 0.01, 0.1), vec3(0.3, 0.2, 0.95), sw * sw) + vec3(0.8, 0.95, 1.0) * star
                        : mix(vec3(0.08, 0.06, 0.24), vec3(0.18, 0.13, 0.42), n) + vec3(0.25, 0.85, 1.0) * cr * 0.8;
          colB = bottom ? mix(vec3(0.95, 0.35, 0.05), vec3(1.0, 0.92, 0.6), sw)
                        : mix(vec3(0.08, 0.05, 0.05), vec3(0.2, 0.12, 0.1), n) + vec3(1.0, 0.6, 0.15) * cr * 0.9;
        } else if (uStyle > 4.5) {
          // Dschungel: A = bemooste Quader mit Wurzeln, unten grünes Wasser; B = goldene Quader, unten kocht flüssiges Gold
          vec2 wc = bottom ? h.xz : vec2(along, -h.y);
          vec2 q = wc * vec2(0.8, 1.5);
          q.x += step(1.0, mod(floor(q.y), 2.0)) * 0.5;
          vec2 qf = fract(q);
          float gap = smoothstep(0.06, 0.0, min(min(qf.x, 1.0 - qf.x), min(qf.y, 1.0 - qf.y)) - 0.01);
          float qh = hash(floor(q));
          float n = noise(wc * 2.0);
          vec3 st = mix(vec3(0.4, 0.38, 0.26), vec3(0.56, 0.5, 0.34), qh) * (1.0 - gap * 0.6);
          st = mix(st, vec3(0.14, 0.4, 0.14), smoothstep(0.45, 0.7, n) * smoothstep(2.4, 0.0, -h.y));
          float rip = 0.5 + 0.5 * sin(length(h.xz) * 5.0 - uTime * 2.2 + n * 3.0);
          colA = bottom ? vec3(0.03, 0.2, 0.16) + vec3(0.15, 0.5, 0.35) * rip * 0.35 : st;
          vec3 gd = mix(vec3(0.62, 0.4, 0.1), vec3(0.85, 0.6, 0.18), qh) * (1.0 - gap * 0.55);
          float m1 = noise(h.xz * 1.4 + vec2(uTime * 0.5, uTime * 0.3));
          colB = bottom ? mix(vec3(0.75, 0.25, 0.03), vec3(1.0, 0.85, 0.3), smoothstep(0.35, 0.75, m1)) : gd;
        }
        vec3 col = mix(colA, colB, dimT);
        // Tiefe: Wände werden nach unten dunkler, Boden glüht etwas
        if (!bottom) col *= mix(1.0, 0.18, pow(depth, 0.8));
        else col *= 0.9;
        // Glühender Rand oben (Gefahr)
        float rim = smoothstep(0.12, 0.0, depth) * (bottom ? 0.0 : 1.0);
        col += uDanger * rim * 0.8;
        if (abs(uStyle - 1.0) < 0.5) {
          // Bröckel-Kacheln: bis kurz vorher intakt mit pulsierenden Rissen, dann bricht Kachel für Kachel weg
          vec2 tc = (o.xz + vec2(hx, hz)) / vec2(1.1143, 1.25);
          vec2 cell = floor(tc);
          float dist = -vWorld.z;
          if (dist > uCrumble - hash(cell + 3.7) * 7.0) {
            vec2 f = abs(fract(tc) - 0.5);
            float seam = smoothstep(0.42, 0.48, max(f.x, f.y));
            float crack = smoothstep(0.12, 0.0, abs(fract(tc.x * 1.7 + tc.y * 1.3 + hash(cell)) - 0.5));
            float pulse = 0.5 + 0.5 * sin(uTime * 10.0 + hash(cell) * 6.0);
            vec3 tA = vec3(0.16, 0.25, 0.52) * (0.85 + 0.2 * hash(cell));
            vec3 tB = vec3(0.03, 0.02, 0.05) + vec3(0.9, 0.2, 1.0) * seam * 0.6;
            col = mix(tA, tB, dimT) * (1.0 - seam * 0.4) + uDanger * (crack * 0.9 + seam * 0.45) * (0.45 + 0.55 * pulse);
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** Membran der Riss-Wand: other = Farbe der anderen Dimension (dorthin muss man springen). */
export function riftMembraneMaterial(other: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...bendUniforms,
      uOther: { value: new THREE.Color(other) },
      uDanger: { value: new THREE.Color(PALETTE.danger) },
      uPulse: { value: 0 },
    },
    vertexShader: /* glsl */ `
      ${BEND_GLSL}
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0));
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uOther; uniform vec3 uDanger; uniform float uPulse; uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec2 p = (vUv - 0.5) * vec2(7.6, 4.2);
        float r = length(p * vec2(0.55, 1.0));
        // Wirbel in der Mitte: Blick in die andere Dimension
        float ang = atan(p.y, p.x);
        float swirl = noise(vec2(ang * 2.0 + uTime * 0.8 - r * 2.0, r * 3.0 - uTime * 1.2));
        float core = smoothstep(2.4, 0.2, r);
        // Ringe pulsieren im Beat nach außen
        float ring = smoothstep(0.08, 0.0, abs(fract(r * 0.5 - uTime * 0.4) - 0.5) - 0.38) * (0.4 + uPulse * 0.6);
        // Elektrische Risslinien
        float n = noise(p * 2.2 + vec2(0.0, uTime * 2.0));
        float bolt = smoothstep(0.03, 0.0, abs(n - 0.5)) * (0.5 + 0.5 * step(0.5, fract(uTime * 3.0 + hash(floor(p)))));
        // Rand: Gefahrenfarbe, flimmernd
        vec2 e = abs(vUv - 0.5) * 2.0;
        float edge = smoothstep(0.75, 1.0, max(e.x, e.y));
        float scan = 0.85 + 0.15 * sin(vUv.y * 120.0 - uTime * 8.0) * (1.0 - smoothstep(0.006, 0.02, fwidth(vUv.y)));
        vec3 col = mix(uDanger, uOther, core * (0.6 + 0.4 * swirl)) * scan;
        col += uOther * ring * core + vec3(1.0) * bolt * 0.7 + uDanger * edge * 1.2;
        float a = clamp(0.32 + core * 0.35 * swirl + edge * 0.5 + bolt * 0.5 + ring * 0.3, 0.0, 0.92);
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
