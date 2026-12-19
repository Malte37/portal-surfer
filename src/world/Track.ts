// Endlose Fahrbahn aus recycelten 20-m-Segmenten, 3 Spuren.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';

const ROAD_W = 7.8;

function buildSegmentGeometry(): { road: THREE.BufferGeometry; lines: THREE.BufferGeometry; edges: THREE.BufferGeometry } {
  const L = TUNING.world.segmentLength;
  const road = new THREE.PlaneGeometry(ROAD_W, L);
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
    const g = new THREE.BoxGeometry(0.18, 0.12, L);
    g.translate(x, 0.06, 0);
    e.push(g);
    // Pfosten alle 10 m – geben Tempogefühl
    for (let z = -L / 2; z < L / 2; z += 10) {
      const post = new THREE.BoxGeometry(0.14, 1.6, 0.14);
      post.translate(x * 1.08, 0.8, z);
      e.push(post);
    }
  }
  return { road, lines, edges: mergeSimple(e) };
}

/** Kleines Merge ohne Zusatzmodul (nur Position, Normal, Index). */
function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vCount = 0;
  let iCount = 0;
  for (const g of geos) {
    vCount += g.attributes.position.count;
    iCount += g.index!.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const idx = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array as Float32Array, vo * 3);
    nor.set(g.attributes.normal.array as Float32Array, vo * 3);
    const gi = g.index!.array;
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    vo += g.attributes.position.count;
    io += gi.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

export class Track {
  readonly root = new THREE.Group();
  private readonly segments: THREE.Group[] = [];
  private readonly edgeMat: THREE.MeshBasicMaterial;

  constructor() {
    const L = TUNING.world.segmentLength;
    const { road, lines, edges } = buildSegmentGeometry();
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x24202f, roughness: 0.35, metalness: 0.4 });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x9a90b8 });
    this.edgeMat = new THREE.MeshBasicMaterial({ color: 0x8a3cff });
    const count = Math.ceil(TUNING.world.viewDistance / L) + 2;
    for (let i = 0; i < count; i++) {
      const seg = new THREE.Group();
      seg.add(new THREE.Mesh(road, roadMat), new THREE.Mesh(lines, lineMat), new THREE.Mesh(edges, this.edgeMat));
      seg.position.z = L - i * L;
      this.root.add(seg);
      this.segments.push(seg);
    }
  }

  setEdgeColor(hex: number): void {
    this.edgeMat.color.setHex(hex);
  }

  /** Welt bewegt sich um dz auf den Spieler zu. */
  advance(dz: number): void {
    const L = TUNING.world.segmentLength;
    const total = this.segments.length * L;
    for (const seg of this.segments) {
      seg.position.z += dz;
      if (seg.position.z > L * 1.5) seg.position.z -= total;
    }
  }
}
