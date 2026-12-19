import { describe, it, expect } from 'vitest';
import { collides, type ObstacleData } from '../src/world/Collision';
import { TestSpawner } from '../src/world/TestSpawner';

const o = (type: ObstacleData['type'], lanes: number, z: number, length: number): ObstacleData => ({ type, lanes, z, length });

describe('collides', () => {
  it('Wand trifft nur in ihrer Spur', () => {
    expect(collides({ lane: 1, y: 0 }, o('wall', 2, 0, 0.6))).toBe(true);
    expect(collides({ lane: 0, y: 0 }, o('wall', 2, 0, 0.6))).toBe(false);
  });
  it('Wand weit weg trifft nicht', () => {
    expect(collides({ lane: 1, y: 0 }, o('wall', 2, -5, 0.6))).toBe(false);
  });
  it('niedrige Barriere wird übersprungen', () => {
    expect(collides({ lane: 1, y: 0 }, o('low', 7, 0, 0.5))).toBe(true);
    expect(collides({ lane: 1, y: 1 }, o('low', 7, 0, 0.5))).toBe(false);
  });
  it('Lücke: am Boden Sturz, in der Luft sicher, Rand verziehen', () => {
    expect(collides({ lane: 1, y: 0 }, o('gap', 7, 0, 8))).toBe(true);
    expect(collides({ lane: 1, y: 0.5 }, o('gap', 7, 0, 8))).toBe(false);
    expect(collides({ lane: 1, y: 0 }, o('gap', 7, 3.8, 8))).toBe(false);
  });
});

describe('TestSpawner', () => {
  it('lässt in jedem Muster einen Ausweg', () => {
    for (let seed = 0; seed < 500; seed++) {
      let s = seed + 1;
      const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
      const spawned: { type: string; lanes: number }[] = [];
      new TestSpawner((type, lanes) => spawned.push({ type, lanes }), rnd).spawnPattern(30);
      // Spur frei, wenn keine Wand/Lücke drin ist, oder nur springbares Hindernis
      const free = [0, 1, 2].some((l) => {
        const here = spawned.filter((x) => x.lanes & (1 << l));
        return here.every((x) => x.type === 'low' || (x.type === 'gap' && x.lanes === 7));
      });
      expect(free).toBe(true);
    }
  });
});
