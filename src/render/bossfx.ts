// Licht der Boss-Attacken auf der Straße: Zielspur, Brandspur, Feuerlinie, Schockwelle. Shader rechnen die Bewegung, die Netze sind klein.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BEND_GLSL, bendUniforms } from './bend';

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

/** vP = Lage im Netz (x quer −1..1, y Höhe 0..1), vW = Weltlage, aKind 0 = am Boden, 1 = aufrecht. */
function fx(frag: string): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...bendUniforms },
    vertexShader: `${BEND_GLSL}
      attribute vec3 aP; varying vec3 vP; varying vec3 vL;
      void main() {
        vP = aP;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vL = w.xyz - modelMatrix[3].xyz;
        gl_Position = projectionMatrix * viewMatrix * bendWorld(w);
      }`,
    fragmentShader: `uniform float uTime; varying vec3 vP; varying vec3 vL; ${NOISE}
      void main() { ${frag}
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  // Deckt ab und leuchtet zugleich – sonst verschwindet Feuer vor hellem Himmel
  m.premultipliedAlpha = true;
  return m;
}

/** Zielspur: rote Pfeile laufen auf den Spieler zu – hier brennt es gleich. */
export const laserWarnMaterial = (): THREE.ShaderMaterial => fx(`
  float e = smoothstep(0.78, 0.92, abs(vP.x)) * (1.0 - smoothstep(0.97, 1.0, abs(vP.x)));
  float a = fract((vL.z - abs(vP.x) * 1.1) * 0.28 - uTime * 2.6);
  float chev = smoothstep(0.0, 0.08, a) * smoothstep(0.42, 0.34, a) * (1.0 - smoothstep(0.62, 0.72, abs(vP.x)));
  float k = 0.16 + e * 0.9 + chev * 0.75;
  k *= 0.75 + 0.25 * sin(uTime * 22.0);
  gl_FragColor = vec4(vec3(1.0, 0.06, 0.2) * k, k * 0.75);`);

/** Brandspur: weißglühender Kern, Glut am Rand, aufrecht züngelnde Flammen. */
export const fireMaterial = (): THREE.ShaderMaterial => fx(`
  float t = uTime;
  if (vP.z < 0.5) {
    float n = noise(vec2(vL.x * 2.2, vL.z * 0.9 + t * 9.0)) * 0.6 + noise(vec2(vL.x * 5.0, vL.z * 2.0 + t * 14.0)) * 0.4;
    float a = abs(vP.x);
    float body = smoothstep(1.0, 0.72, a + (n - 0.5) * 0.35);
    float hot = smoothstep(0.62, 0.1, a + (0.5 - n) * 0.6);
    vec3 c = mix(vec3(0.75, 0.02, 0.1), vec3(1.0, 0.34, 0.06), n) * body * 1.25 + vec3(1.0, 0.85, 0.6) * hot * 1.1;
    gl_FragColor = vec4(c, body);
  } else {
    float s = vL.x + vL.z;
    float n = noise(vec2(s * 1.7, vP.y * 2.2 - t * 7.0)) * 0.65 + noise(vec2(s * 4.1, vP.y * 4.5 - t * 11.0)) * 0.35;
    float f = smoothstep(vP.y - 0.12, vP.y + 0.3, n * 1.25 - 0.08) * smoothstep(0.0, 0.05, vP.y + 0.05);
    vec3 c = mix(vec3(1.0, 0.8, 0.45), vec3(1.0, 0.1, 0.16), smoothstep(0.05, 0.75, vP.y));
    gl_FragColor = vec4(c * f * 1.25, f * 0.85);
  }`);

/** Schockwelle: brechender Kamm aus Glut und Sternenlicht mit gleißender Kante. */
export const waveMaterialFx = (): THREE.ShaderMaterial => fx(`
  float t = uTime;
  if (vP.z < 0.5) {
    float k = pow(max(0.0, 1.0 - abs(vP.y)), 1.6);
    gl_FragColor = vec4(vec3(1.0, 0.12, 0.3) * k * 0.9, k * 0.5);
  } else {
    float n = noise(vec2(vL.x * 1.6 + t * 1.5, vP.y * 3.0 - t * 6.0));
    float n2 = noise(vec2(vL.x * 4.2 - t * 2.0, vP.y * 6.0 - t * 9.0));
    float top = 0.82 + 0.16 * n;
    float body = smoothstep(top + 0.06, top - 0.06, vP.y);
    float edge = smoothstep(0.2, 0.0, abs(vP.y - top)) ;
    vec3 c = mix(vec3(0.42, 0.04, 0.4), vec3(1.0, 0.1, 0.28), clamp(n * 0.7 + vP.y * 0.5, 0.0, 1.0)) + vec3(1.0, 0.55, 0.25) * smoothstep(0.62, 0.8, n2) * 0.8;
    c += vec3(1.0, 0.85, 0.7) * edge * 1.2;
    float a = max(body, edge);
    gl_FragColor = vec4(c * a, a * 0.96);
  }`);

type V = readonly [number, number, number];

/** Viereck aus vier Ecken mit aP (quer, Höhe, aufrecht?). */
function quad(c: readonly [V, V, V, V], p: readonly [V, V, V, V]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const o = [0, 1, 2, 0, 2, 3];
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.flatMap((i) => [...c[i]]), 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(o.flatMap((i) => [...p[i]]), 3));
  return g;
}

/** Band in Fahrtrichtung in Streifen (z −0,5..0,5), damit es sich mit der Straße biegt; walls = Flammen an beiden Rändern. */
export function stripGeo(width: number, wallH: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const h = width / 2;
  const N = 8;
  for (let i = 0; i < N; i++) {
    const a = i / N - 0.5;
    const b = (i + 1) / N - 0.5;
    parts.push(quad([[-h, 0.05, a], [h, 0.05, a], [h, 0.05, b], [-h, 0.05, b]], [[-1, 0, 0], [1, 0, 0], [1, 0, 0], [-1, 0, 0]]));
    if (wallH > 0) for (const x of [-h * 0.82, 0, h * 0.82]) parts.push(quad([[x, 0, a], [x, 0, b], [x, wallH, b], [x, wallH, a]], [[0, 0, 1], [0, 0, 1], [0, 1, 1], [0, 1, 1]]));
  }
  return mergeGeometries(parts)!;
}

/** Feuerlinie quer über die Straße: Glut am Boden, drei Flammenreihen. */
export function lineGeo(width: number, height: number, depth: number): THREE.BufferGeometry {
  const h = width / 2;
  const parts = [quad([[-h, 0.05, -depth], [h, 0.05, -depth], [h, 0.05, depth], [-h, 0.05, depth]], [[0, -1, 0], [0, -1, 0], [0, 1, 0], [0, 1, 0]])];
  // Boden: aP.x läuft hier längs, damit der Rand vorn/hinten ausfranst
  const p = parts[0].attributes.aP;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getY(i), 0, 0);
  for (const z of [-depth * 0.5, 0, depth * 0.5]) parts.push(quad([[-h, 0, z], [h, 0, z], [h, height, z], [-h, height, z]], [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]));
  return mergeGeometries(parts)!;
}

/** Wellenkamm: flacher Bogen über die Straße, oben nach vorn überhängend. */
export function crestGeo(width: number, height: number, bow: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const N = 14;
  const at = (i: number): [number, number] => {
    const u = i / N * 2 - 1;
    return [(u * width) / 2, -bow * u * u];
  };
  for (let i = 0; i < N; i++) {
    const [x0, z0] = at(i);
    const [x1, z1] = at(i + 1);
    const hang = 0.55;
    parts.push(quad([[x0, 0, z0], [x1, 0, z1], [x1, height, z1 + hang], [x0, height, z0 + hang]], [[0, 0, 1], [0, 0, 1], [0, 1, 1], [0, 1, 1]]));
    parts.push(quad([[x0, 0.05, z0 - 5], [x1, 0.05, z1 - 5], [x1, 0.05, z1 + 0.3], [x0, 0.05, z0 + 0.3]], [[0, 1, 0], [0, 1, 0], [0, 0, 0], [0, 0, 0]]));
  }
  return mergeGeometries(parts)!;
}
