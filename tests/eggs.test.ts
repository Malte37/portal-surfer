import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/config/tuning';
import { ALL_CHUNKS } from '../src/world/ChunkLibrary';
import { validateChunk } from '../src/world/Chunk';
import { Ducks } from '../src/world/Ducks';

describe('Schlund', () => {
  it('kommt nur in Phase 3 vor, dort aber in mehreren Abschnitten', () => {
    const with_ = ALL_CHUNKS.filter((c) => c.items.some((i) => i.maw));
    expect(with_.length).toBeGreaterThanOrEqual(4);
    for (const c of with_) expect(c.phase, c.id).toBe(3);
  });
  it('wird außerhalb von Phase 3 abgelehnt', () => {
    const c = ALL_CHUNKS.find((x) => x.id === 'nexus_p3_maw')!;
    expect(validateChunk(c)).toEqual([]);
    expect(validateChunk({ ...c, phase: 2 }).length).toBeGreaterThan(0);
  });
});

describe('Enten', () => {
  const D = TUNING.eggs.duck;
  const ride = (d: Ducks, lane: number): void => {
    d.spawn(1, -5);
    for (let i = 0; i < 60; i++) d.update(0.2, 1 / 60, 0, 0, lane, 0);
  };
  it('schließen sich nur von der Randspur daneben an, höchstens drei', () => {
    const d = new Ducks();
    ride(d, 1);
    expect(d.count).toBe(0);
    for (let i = 0; i < D.max + 2; i++) ride(d, 2);
    expect(d.count).toBe(D.max);
  });
  it('stieben beim Crash davon', () => {
    const d = new Ducks();
    expect(d.scatter()).toBe(false);
    ride(d, 2);
    expect(d.scatter()).toBe(true);
    expect(d.count).toBe(0);
  });
});
