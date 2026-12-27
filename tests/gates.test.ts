import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { WORLDS } from '../src/world/worlds';
import { buildGate } from '../src/world/worlds/gates';

describe('Takt-Tore', () => {
  it('lassen in jeder Welt die ganze Fahrbahn und jeden Sprung frei', () => {
    for (const w of WORLDS) {
      const p = buildGate(w.id).attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        expect(Math.abs(v.x) > 3.6 || v.y > 4.6, `${w.id} ${v.x.toFixed(1)}/${v.y.toFixed(1)}`).toBe(true);
      }
    }
  });
});
