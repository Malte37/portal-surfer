// Boost-Ring: gepanzerter Turbinenring mit Lime-Kern (dreht sich) und davor stehendem Energiefeld mit Blitz.
// Blitz + Lime = Boost, in jeder Welt gleich. Zwei Draw Calls je Ring.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { bendUniforms, BEND_GLSL } from '../render/bend';
import { SkinBuilder, skinUniforms, tf } from '../render/skin';

const ARMOR = 0x43348f;
const ARMOR_D = 0x241a55;

/** Der drehende Kranz: drei Panzerbögen, dazwischen Turbinenschaufeln, innen ein Leuchtrohr. */
export function buildBoostRing(): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const R = TUNING.ring.radius;
  const lime = PALETTE.boost;
  b.add(new THREE.TorusGeometry(R * 0.88, 0.05, 6, 36), { color: lime, glow: 1.15 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const arc = 1.42;
    const at = (x: number, y: number, z: number, rz = 0): THREE.Matrix4 => tf(0, 0, 0, 0, 0, a).multiply(tf(x, y, z, 0, 0, rz));
    b.add(new THREE.TorusGeometry(R * 1.07, 0.15, 5, 9, arc), { color: ARMOR, outline: 0.035 }, at(0, 0, 0, -arc / 2));
    b.add(new THREE.TorusGeometry(R * 1.1, 0.045, 4, 9, arc * 0.72), { color: lime, glow: 1 }, at(0, 0, 0.13, -arc * 0.36));
    // Endkappen
    for (const s of [-1, 1]) {
      const e = (s * arc) / 2;
      b.add(new THREE.BoxGeometry(0.4, 0.1, 0.34), { color: ARMOR_D, outline: 0.03 }, at(Math.cos(e) * R * 1.07, Math.sin(e) * R * 1.07, 0, e));
    }
    // Schaufel in der Lücke: zeigt in Drehrichtung
    const g = Math.PI / 3;
    b.add(new THREE.ConeGeometry(0.17, 0.46, 3).scale(1, 1, 0.5), { color: lime, glow: 0.95, outline: 0.035 }, at(Math.cos(g) * R * 1.14, Math.sin(g) * R * 1.14, 0, g + Math.PI));
  }
  return b.build();
}

/** Energiefeld: Wirbel am Rand, Blitz in der Mitte (dunkel umrandet – auch vor hellem Himmel klar). */
export function boostDisc(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...bendUniforms, uBeat: skinUniforms.uBeat, uCol: { value: new THREE.Color(PALETTE.boost) } },
    vertexShader: /* glsl */ `
      ${BEND_GLSL}
      varying vec2 vP;
      void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0)); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uBeat; uniform vec3 uCol; varying vec2 vP;
      float side(vec2 p, vec2 a, vec2 b) { vec2 e = normalize(b - a); return dot(p - a, vec2(e.y, -e.x)); }
      // Eine Hälfte des Blitzes (konvex), die andere ist um 180° gedreht
      float halfBolt(vec2 p) {
        float d = side(p, vec2(0.16, 0.62), vec2(-0.27, -0.07));
        d = max(d, side(p, vec2(-0.27, -0.07), vec2(0.0, -0.07)));
        d = max(d, side(p, vec2(0.0, -0.07), vec2(0.16, 0.62)));
        return d;
      }
      void main() {
        float r = length(vP);
        float a = atan(vP.y, vP.x);
        float hit = exp(-4.0 * fract(uBeat));
        float swirl = 0.5 + 0.5 * sin(a * 3.0 + r * 7.0 - uTime * 7.0);
        float rim = smoothstep(0.45, 1.0, r);
        float al = rim * rim * (0.25 + 0.55 * step(0.55, swirl)) + 0.05;
        vec3 col = uCol;
        float s = 1.0 + 0.12 * hit;
        float d = min(halfBolt(vP / s), halfBolt(-vP / s));
        float w = fwidth(d) + 0.004;
        float edge = 1.0 - smoothstep(0.075 - w, 0.075 + w, d);
        float inner = 1.0 - smoothstep(-w, w, d);
        col = mix(col, vec3(0.03, 0.015, 0.08), edge);
        col = mix(col, uCol * 1.3 + hit * 0.25, inner);
        al = max(al, edge);
        gl_FragColor = vec4(col, al);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
