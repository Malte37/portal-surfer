// Splitter: kleine Kristalle aus der anderen Dimension, die als Spur den sicheren Weg zeigen.
// Ein Draw Call für alle: Lage steht in einem Instanz-Puffer, Drehen/Schweben/Einsammeln rechnet der Shader.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { bendUniforms, BEND_GLSL } from '../render/bend';
import { waveUniforms } from '../render/materials';
import { skinUniforms } from '../render/skin';
import type { WorldConfig } from './worlds/WorldConfig';

const S = TUNING.shards;

/** Kristall mit harten Flächen; dahinter dieselbe Form etwas größer als dunkle Kontur (aHull = 1). */
function crystal(): THREE.InstancedBufferGeometry {
  const src = new THREE.OctahedronGeometry(1).toNonIndexed();
  src.computeVertexNormals();
  const p = src.attributes.position;
  const n = src.attributes.normal;
  const pos: number[] = [];
  const nor: number[] = [];
  for (const hull of [0, 1]) {
    for (let i = 0; i < p.count; i += 3) {
      for (const j of hull ? [0, 2, 1] : [0, 1, 2]) {
        pos.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j), hull);
        nor.push(n.getX(i), n.getY(i), n.getZ(i));
      }
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 4));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  src.dispose();
  return g;
}

export class ShardField {
  readonly mesh: THREE.Mesh;
  /** Je Platz: x, y, z (im mitlaufenden System) und Zeitpunkt des Einsammelns (−1 = noch da, −2 = leer). */
  private readonly data = new Float32Array(S.max * 4);
  private readonly attr = new THREE.InstancedBufferAttribute(this.data, 4);
  private readonly uniforms: Record<string, THREE.IUniform>;
  private next = 0;
  private scroll = 0;
  private time = 0;
  private dirty = false;

  constructor(world: WorldConfig) {
    const geo = crystal();
    this.attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aShard', this.attr);
    geo.instanceCount = S.max;
    this.uniforms = {
      ...waveUniforms, ...bendUniforms,
      uBeat: skinUniforms.uBeat,
      uScroll: { value: 0 }, uNow: { value: 0 },
      uColA: { value: new THREE.Color() }, uColB: { value: new THREE.Color() },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        ${BEND_GLSL}
        uniform float uScroll; uniform float uNow; uniform float uBeat;
        uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo;
        attribute vec4 position4; attribute vec4 aShard;
        varying vec3 vN; varying float vHull; varying float vDimT; varying float vPop;
        void main() {
          vec4 src = position4;
          // Eingesammelte bleiben beim Board stehen und zerplatzen dort
          float z = aShard.w >= 0.0 ? aShard.z : aShard.z + uScroll;
          float taken = aShard.w >= 0.0 ? clamp((uNow - aShard.w) / ${S.popTime.toFixed(2)}, 0.0, 1.0) : 0.0;
          // Von weitem wachsen sie heran, hinter dem Board schrumpfen sie weg
          float s = smoothstep(-${S.showFrom.toFixed(1)}, -${(S.showFrom - 25).toFixed(1)}, z) * (1.0 - smoothstep(0.5, 2.5, z)) * step(-1.5, aShard.w);
          s *= (1.0 + 0.9 * sin(taken * 2.4)) * (1.0 - taken * taken) * (1.0 + 0.14 * exp(-4.0 * fract(uBeat)));
          float a = uNow * 2.6 + aShard.z * 0.35 + taken * 9.0;
          float cs = cos(a); float sn = sin(a);
          vec3 r = vec3(${S.radius.toFixed(3)}, ${(S.height / 2).toFixed(3)}, ${S.radius.toFixed(3)}) + src.w * ${S.outline.toFixed(3)} * vec3(1.0, 1.35, 1.0);
          vec3 p = src.xyz * r * s;
          p.xz = vec2(cs * p.x - sn * p.z, sn * p.x + cs * p.z);
          vN = vec3(cs * normal.x - sn * normal.z, normal.y, sn * normal.x + cs * normal.z);
          vec4 w = vec4(p + vec3(aShard.x, aShard.y + 0.07 * sin(uNow * 3.0 + aShard.z * 0.5) + taken * 1.4, z), 1.0);
          vDimT = distance(w.xyz, uWaveOrigin) < uWaveRadius ? uTo : uFrom;
          vHull = src.w; vPop = taken;
          gl_Position = projectionMatrix * viewMatrix * bendWorld(w);
          if (s < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColA; uniform vec3 uColB;
        varying vec3 vN; varying float vHull; varying float vDimT; varying float vPop;
        void main() {
          vec3 col = mix(uColA, uColB, vDimT);
          // Harte Comic-Stufen: eine Fläche blitzt weiß, eine trägt die Farbe, eine liegt im Schatten
          float l = dot(normalize(vN), normalize(vec3(-0.45, 0.65, 0.6)));
          vec3 c = l > 0.62 ? mix(col, vec3(1.0), 0.75) : l > 0.05 ? col : col * 0.42;
          c = mix(c, vec3(0.012, 0.004, 0.02), vHull * (1.0 - vPop));
          gl_FragColor = vec4(c + vPop * 0.6, 1.0);
        }`,
    });
    geo.setAttribute('position4', geo.attributes.position);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.setWorld(world);
    this.clear();
  }

  /** Farbe: immer das Leuchten der ANDEREN Dimension – die Splitter stammen von dort. */
  setWorld(w: WorldConfig): void {
    (this.uniforms.uColA.value as THREE.Color).setHex(w.shard?.[0] ?? w.B.jet);
    (this.uniforms.uColB.value as THREE.Color).setHex(w.shard?.[1] ?? w.A.jet);
  }

  spawn(x: number, y: number, z: number): void {
    const i = this.next * 4;
    this.next = (this.next + 1) % S.max;
    this.data[i] = x;
    this.data[i + 1] = y;
    this.data[i + 2] = z - this.scroll;
    this.data[i + 3] = -1;
    this.dirty = true;
  }

  /** Weiterrollen und einsammeln, was das Board berührt. Rückgabe: Anzahl. */
  advance(dz: number, dt: number, px: number, py: number, active: boolean): number {
    const from = this.scroll;
    this.scroll += dz;
    this.time += dt;
    let n = 0;
    const d = this.data;
    if (active) {
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] !== -1) continue;
        // Im letzten Bild am Board vorbeigekommen (Strecke statt Punkt: auch bei Rucklern lückenlos)
        const z = d[i + 2] + this.scroll;
        if (z < -S.reach || d[i + 2] + from > S.reach) continue;
        if (Math.abs(d[i] - px) > S.pickX || Math.abs(d[i + 1] - py - S.y) > S.pickY) continue;
        d[i + 2] = Math.min(0, z);
        d[i + 3] = this.time;
        this.dirty = true;
        n++;
      }
    }
    // Werte klein halten (Genauigkeit im Shader)
    if (this.scroll > 2000) {
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 0) d[i + 2] += this.scroll;
      this.scroll = 0;
      this.dirty = true;
    }
    this.uniforms.uScroll.value = this.scroll;
    this.uniforms.uNow.value = this.time;
    if (this.dirty) {
      this.attr.needsUpdate = true;
      this.dirty = false;
    }
    return n;
  }

  clear(): void {
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i + 2] = 99;
      this.data[i + 3] = -2;
    }
    this.next = 0;
    this.scroll = 0;
    this.time = 0;
    this.uniforms.uScroll.value = 0;
    this.attr.needsUpdate = true;
  }
}
