// Endlose Fahrbahn aus recycelten 20-m-Segmenten, 3 Spuren.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { dimMaterial } from '../render/materials';
import { mergeSimple } from '../render/geometry';
import type { DimColors, WorldConfig } from './worlds/WorldConfig';
import { bendUniforms } from '../render/bend';

const ROAD_W = 7.8;

/**
 * Nasse Fahrbahn (gefakt): verschwommene Spiegelstreifen der leuchtenden Ränder und Spurlinien,
 * leicht flimmernd wie Pfützen. Läuft im Shader, kostet keine zusätzlichen Draw Calls.
 */
/** Phase der Pfosten (z des ersten Segments), damit die Lichtkegel mitlaufen. */
const roadPhase = { value: 0 };

function wetRoad(mat: THREE.MeshStandardMaterial, A: DimColors, B: DimColors): THREE.MeshStandardMaterial {
  const prev = mat.onBeforeCompile.bind(mat);
  const uEdgeA = { value: new THREE.Color(A.edge) };
  const uEdgeB = { value: new THREE.Color(B.edge) };
  const uLineA = { value: new THREE.Color(A.line) };
  const uLineB = { value: new THREE.Color(B.line) };
  const uPoolA = { value: new THREE.Color(0xffa64a) };
  const uPoolB = { value: new THREE.Color(0xfff0f8) };
  mat.onBeforeCompile = (shader, r) => {
    prev(shader, r);
    Object.assign(shader.uniforms, { uEdgeA, uEdgeB, uLineA, uLineB, uPoolA, uPoolB, uWetTime: bendUniforms.uTime, uRoadPhase: roadPhase, uRoadLight: { value: TUNING.render.roadLight } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uEdgeA; uniform vec3 uEdgeB; uniform vec3 uLineA; uniform vec3 uLineB; uniform float uWetTime; uniform vec3 uPoolA; uniform vec3 uPoolB; uniform float uRoadPhase; uniform float uRoadLight;')
      .replace(
        '#include <alphamap_fragment>',
        `#include <alphamap_fragment>
        // Pflaster: versetzte Steine mit Fugen, leicht unterschiedliche Helligkeit
        vec2 tc = vec2(vDimWorld.x * 1.25, vDimWorld.z * 0.8);
        tc.x += step(1.0, mod(floor(tc.y), 2.0)) * 0.5;
        vec2 tf = abs(fract(tc) - 0.5);
        float seam = smoothstep(0.41, 0.48, max(tf.x, tf.y));
        float stoneH = fract(sin(dot(floor(tc), vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb *= (0.82 + 0.3 * stoneH) * (1.0 - seam * 0.6);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Fugen matt, Steine nass glänzend
        roughnessFactor = mix(roughnessFactor * (0.7 + 0.5 * stoneH), 0.95, seam);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float ax = abs(vDimWorld.x);
          float puddle = 0.55 + 0.45 * sin(vDimWorld.z * 0.37 + sin(vDimWorld.x * 1.7) * 2.0) * sin(vDimWorld.z * 0.11 - uWetTime * 0.4);
          float edge = exp(-pow((ax - 3.55) / 0.45, 2.0));
          float line = exp(-pow((ax - 1.1) / 0.22, 2.0)) * (0.5 + 0.5 * sin(vDimWorld.z * 1.256));
          vec3 ec = mix(uEdgeA, uEdgeB, dimT);
          vec3 lc = mix(uLineA, uLineB, dimT);
          totalEmissiveRadiance += (ec * edge * 0.55 + lc * line * 0.18) * puddle * (1.0 - seam * 0.7);
          // Lichtkegel der Laternenpfosten (alle 10 m an beiden Rändern)
          float pz = mod(vDimWorld.z - uRoadPhase + 5.0, 10.0) - 5.0;
          float pool = exp(-pz * pz / 5.0) * exp(-pow(ax - 3.0, 2.0) / 1.6);
          totalEmissiveRadiance += mix(uPoolA, uPoolB, dimT) * pool * uRoadLight * (0.75 + 0.25 * puddle);
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'wetRoad';
  return mat;
}

function buildSegmentGeometry(): { road: THREE.BufferGeometry; lines: THREE.BufferGeometry; edges: THREE.BufferGeometry } {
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

export class Track {
  readonly root = new THREE.Group();
  private readonly segments: THREE.Group[] = [];
  constructor(world: WorldConfig) {
    const L = TUNING.world.segmentLength;
    const { road, lines, edges } = buildSegmentGeometry();
    const { A, B } = world;
    const roadMat = wetRoad(dimMaterial(new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.2 }), A.road, B.road), A, B);
    const lineMat = dimMaterial(new THREE.MeshBasicMaterial(), A.line, B.line);
    const edgeMat = dimMaterial(new THREE.MeshBasicMaterial(), A.edge, B.edge);
    const count = Math.ceil(TUNING.world.viewDistance / L) + 2;
    for (let i = 0; i < count; i++) {
      const seg = new THREE.Group();
      seg.add(new THREE.Mesh(road, roadMat), new THREE.Mesh(lines, lineMat), new THREE.Mesh(edges, edgeMat));
      seg.position.z = L - i * L;
      this.root.add(seg);
      this.segments.push(seg);
    }
  }

  /** Welt bewegt sich um dz auf den Spieler zu. */
  advance(dz: number): void {
    const L = TUNING.world.segmentLength;
    const total = this.segments.length * L;
    for (const seg of this.segments) {
      seg.position.z += dz;
      if (seg.position.z > L * 1.5) seg.position.z -= total;
    }
    roadPhase.value = this.segments[0].position.z;
  }
}
