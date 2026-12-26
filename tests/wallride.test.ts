import { describe, it, expect } from 'vitest';
import { checkFairness, validateChunk, type ChunkDef } from '../src/world/Chunk';
import { interact, type Pickup, type PickupResult } from '../src/world/PickupField';
import { Player } from '../src/player/Player';
import { TUNING } from '../src/config/tuning';

const base = (items: ChunkDef['items']): ChunkDef => ({ id: 'test_wall', world: 'test', difficulty: 1, beats: 16, items });

describe('Seitenwand – Format und Fairness', () => {
  it('nur links/rechts, Länge 2–8', () => {
    expect(validateChunk(base([{ beat: 4, type: 'wallride', dim: 'both', lanes: [1], length: 4 }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'wallride', dim: 'both', lanes: [0], length: 12 }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'wallride', dim: 'both', lanes: [2], length: 6 }]))).toEqual([]);
  });

  it('Straße ganz zu: nur über die Wand lösbar', () => {
    const gap = { beat: 6, type: 'gap' as const, dim: 'both' as const, lanes: [0, 1, 2], length: 2 };
    expect(checkFairness(base([gap])).some((e) => e.includes('nicht lösbar'))).toBe(true);
    expect(checkFairness(base([{ beat: 3, type: 'wallride', dim: 'both', lanes: [0], length: 6 }, gap]))).toEqual([]);
  });

  it('Riss-Wand reicht bis an die Wand', () => {
    const items: ChunkDef['items'] = [
      { beat: 3, type: 'wallride', dim: 'both', lanes: [0], length: 6 },
      { beat: 6, type: 'gap', dim: 'both', lanes: [0, 1, 2], length: 2 },
      { beat: 7, type: 'riftwall', dim: 'A' },
      { beat: 7, type: 'riftwall', dim: 'B' },
    ];
    expect(checkFairness(base(items)).some((e) => e.includes('nicht lösbar'))).toBe(true);
  });
});

describe('Seitenwand – Logik', () => {
  const mk = (type: Pickup['type'], lane: number, z: number, length: number, wallRing = false): Pickup =>
    ({ type, lane, dim: 'both', z, length, high: false, onRail: false, spacing: 1, lastPost: -1, used: false, riding: false, ramp: false, deck: false, wallRing, power: 0, pop: 0, mesh: null as never }) as Pickup;
  const out = (): PickupResult => ({ groundY: 0, launch: false, grinding: false, clack: false, rings: 0, railHit: false, wagonHit: false, onDeck: false, power: -1, ringX: 0, ringY: 0, wallL: false, wallR: false });
  const probe = { lane: 0, y: 0, airborne: false, prevY: 0, vy: 0, lift: false, wall: 0 };

  it('meldet die Wand neben dem Board', () => {
    const r = interact([mk('wall', 0, -5, 20)], probe, 'A', out());
    expect(r.wallL).toBe(true);
    expect(r.wallR).toBe(false);
    expect(interact([mk('wall', 2, -30, 20)], probe, 'A', out()).wallR).toBe(false);
  });

  it('Wand-Ringe nur an der Wand', () => {
    const ring = mk('ring', 0, 0, 0.3, true);
    expect(interact([ring], probe, 'A', out()).rings).toBe(0);
    expect(interact([ring], { ...probe, wall: -1 }, 'A', out()).rings).toBe(1);
  });

  it('Spieler schwingt an die Wand und hüpft zurück in die Randspur', () => {
    const p = new Player();
    p.move(-1);
    for (let i = 0; i < 60; i++) p.update(1 / 60);
    p.attachWall(-1);
    for (let i = 0; i < 60; i++) p.update(1 / 60);
    expect(p.x).toBeCloseTo(-TUNING.wallride.rideX, 3);
    expect(p.y).toBeCloseTo(TUNING.wallride.rideY, 3);
    p.leaveWall();
    expect(p.airborne).toBe(true);
    for (let i = 0; i < 240; i++) p.update(1 / 60);
    expect(p.airborne).toBe(false);
    expect(p.x).toBeCloseTo(TUNING.lanes.x[0], 3);
    expect(p.wallT).toBe(0);
  });
});
