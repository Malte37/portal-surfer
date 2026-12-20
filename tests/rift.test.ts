import { describe, it, expect } from 'vitest';
import { checkRiftClearance, type ChunkDef } from '../src/world/Chunk';

const mk = (difficulty: number, items: ChunkDef['items']): ChunkDef => ({ id: 't', world: 't', difficulty, beats: 16, items });

describe('Luft nach der Riss-Wand', () => {
  it('Hindernis der neuen Dimension direkt dahinter ist unfair', () => {
    expect(checkRiftClearance(mk(2, [{ beat: 6, type: 'riftwall', dim: 'A' }, { beat: 7, type: 'low', dim: 'both', lanes: [1] }])).length).toBe(1);
    expect(checkRiftClearance(mk(2, [{ beat: 6, type: 'riftwall', dim: 'A' }, { beat: 7, type: 'low', dim: 'B', lanes: [1] }])).length).toBe(1);
  });

  it('Hindernis der alten Dimension (nur noch Geist) und genug Abstand sind ok', () => {
    expect(checkRiftClearance(mk(2, [{ beat: 6, type: 'riftwall', dim: 'A' }, { beat: 7, type: 'low', dim: 'A', lanes: [1] }]))).toEqual([]);
    expect(checkRiftClearance(mk(2, [{ beat: 6, type: 'riftwall', dim: 'A' }, { beat: 8, type: 'wall', dim: 'both', lanes: [1] }]))).toEqual([]);
  });

  it('gleichzeitig mit der Riss-Wand erst ab Stufe 4', () => {
    const items: ChunkDef['items'] = [{ beat: 6, type: 'riftwall', dim: 'A' }, { beat: 6, type: 'low', dim: 'both', lanes: [0] }];
    expect(checkRiftClearance(mk(3, items)).length).toBe(1);
    expect(checkRiftClearance(mk(4, items))).toEqual([]);
  });
});
