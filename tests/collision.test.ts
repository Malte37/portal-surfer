import { describe, it, expect } from 'vitest';
import { collides, isFree, type ObstacleData } from '../src/world/Collision';
import { TestSpawner } from '../src/world/TestSpawner';

const o = (type: ObstacleData['type'], lanes: number, z: number, length: number, dim: ObstacleData['dim'] = 'both'): ObstacleData => ({
  type, lanes, z, length, dim,
});

describe('collides', () => {
  it('Wand trifft nur in ihrer Spur', () => {
    expect(collides({ lane: 1, y: 0 }, o('wall', 2, 0, 0.6), 'A')).toBe(true);
    expect(collides({ lane: 0, y: 0 }, o('wall', 2, 0, 0.6), 'A')).toBe(false);
  });
  it('Wand weit weg trifft nicht', () => {
    expect(collides({ lane: 1, y: 0 }, o('wall', 2, -5, 0.6), 'A')).toBe(false);
  });
  it('niedrige Barriere wird übersprungen', () => {
    expect(collides({ lane: 1, y: 0 }, o('low', 7, 0, 0.5), 'A')).toBe(true);
    expect(collides({ lane: 1, y: 1 }, o('low', 7, 0, 0.5), 'A')).toBe(false);
  });
  it('Lücke: am Boden Sturz, in der Luft sicher, Rand verziehen', () => {
    expect(collides({ lane: 1, y: 0 }, o('gap', 7, 0, 8), 'A')).toBe(true);
    expect(collides({ lane: 1, y: 0.5 }, o('gap', 7, 0, 8), 'A')).toBe(false);
    expect(collides({ lane: 1, y: 0 }, o('gap', 7, 3.8, 8), 'A')).toBe(false);
  });
  it('Hindernis trifft nur in seiner Dimension', () => {
    const rift = o('riftwall', 7, 0, 0.8, 'A');
    expect(collides({ lane: 1, y: 2 }, rift, 'A')).toBe(true);
    expect(collides({ lane: 1, y: 0 }, rift, 'B')).toBe(false);
    expect(isFree({ lane: 1, y: 0 }, [rift], 'B')).toBe(true);
  });
});

describe('TestSpawner', () => {
  it('lässt in jedem Muster an jeder Stelle einen Ausweg (Spur + Dimension)', () => {
    for (let pattern = 0; pattern <= 10; pattern++) {
      for (let seed = 0; seed < 60; seed++) {
        let s = seed + 1;
        const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
        const spawned: { type: string; lanes: number; dim: string; off: number }[] = [];
        new TestSpawner((type, lanes, dim, _len, off) => spawned.push({ type, lanes, dim, off }), rnd).spawnPattern(30, pattern);
        for (const off of new Set(spawned.map((x) => x.off))) {
          const here = spawned.filter((x) => x.off === off || x.type === 'gap');
          const free = ['A', 'B'].some((d) =>
            [0, 1, 2].some((l) =>
              here
                .filter((x) => (x.dim === 'both' || x.dim === d) && (x.type === 'riftwall' || x.lanes & (1 << l)))
                .every((x) => x.type === 'low' || (x.type === 'gap' && x.lanes === 7 && x.dim === 'both')),
            ),
          );
          expect(free, `Muster ${pattern}, Beat ${off}`).toBe(true);
        }
      }
    }
  });
});
