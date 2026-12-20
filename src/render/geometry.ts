// Geometrie-Helfer.
import * as THREE from 'three';

/** Kleines Merge ohne Zusatzmodul (Position, Normal, Index; aTile, wenn alle es haben). */
export function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vCount = 0;
  let iCount = 0;
  for (const g of geos) {
    vCount += g.attributes.position.count;
    iCount += g.index!.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const withTile = geos.every((g) => g.attributes.aTile);
  const tile = withTile ? new Float32Array(vCount * 4) : null;
  // 16-Bit-Indizes, wo es reicht (halber Speicher und Bandbreite)
  const idx = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
  let vo = 0;
  let io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array as Float32Array, vo * 3);
    nor.set(g.attributes.normal.array as Float32Array, vo * 3);
    if (tile) tile.set(g.attributes.aTile.array as Float32Array, vo * 4);
    const gi = g.index!.array;
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    vo += g.attributes.position.count;
    io += gi.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (tile) out.setAttribute('aTile', new THREE.BufferAttribute(tile, 4));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** Zickzack-Linie aus dünnen Quadern zwischen Punkten (x, y, z). */
export function zigzag(points: [number, number, number][], thickness: number, flat = false): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < points.length - 1; i++) {
    a.set(...points[i]);
    b.set(...points[i + 1]);
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(thickness, flat ? 0.01 : thickness, len);
    // Flach auf dem Boden: oben = y; senkrecht an einer Wand: oben = z
    const m = new THREE.Matrix4().lookAt(b, a, flat ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1));
    g.applyMatrix4(m);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    out.push(g);
  }
  return out;
}

/** Reihe von Zacken (Kegel) – Gefahr auch an der Form erkennbar. */
export function spikes(width: number, y: number, count: number, size: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.ConeGeometry(size * 0.5, size, 4);
    g.translate(-width / 2 + (i + 0.5) * (width / count), y + size / 2, 0);
    out.push(g);
  }
  return out;
}
