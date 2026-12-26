import { describe, it, expect } from 'vitest';
import { TUNING } from '../src/config/tuning';
import { collides, isFree, type ObstacleData } from '../src/world/Collision';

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
  it('Zahnrad: trifft auf jeder Höhe, aber nie in der offenen Spur', () => {
    const gear = o('gear', 7 & ~(1 << 2), 0, 0.7);
    expect(collides({ lane: 0, y: 3.5 }, gear, 'A')).toBe(true);
    expect(collides({ lane: 1, y: 0 }, gear, 'B')).toBe(true);
    expect(collides({ lane: 2, y: 0 }, gear, 'A')).toBe(false);
  });
  it('Flummi: trifft nur in seiner Landespur, auch im Sprung', () => {
    const ball = o('marble', 1 << 0, 0, 1.0);
    expect(collides({ lane: 0, y: 2.5 }, ball, 'A')).toBe(true);
    expect(collides({ lane: 0, y: 0 }, ball, 'B')).toBe(true);
    expect(collides({ lane: 1, y: 0 }, ball, 'A')).toBe(false);
  });
  it('Wippe: Mitte immer zu, tiefes Ende überspringbar, hohes Ende frei', () => {
    const ss = o('seesaw', (1 << 0) | 2, 0, 1.3);
    expect(collides({ lane: 1, y: 2.5 }, ss, 'A')).toBe(true);
    expect(collides({ lane: 0, y: 0 }, ss, 'B')).toBe(true);
    expect(collides({ lane: 0, y: 1.0 }, ss, 'A')).toBe(false);
    expect(collides({ lane: 2, y: 0 }, ss, 'A')).toBe(false);
  });
  it('Stachelfalle: Sprung-Spur überspringbar, die anderen mannshoch', () => {
    const t: ObstacleData = { ...o('trap', 7, 0, 0.9), gearLane: 1 };
    expect(collides({ lane: 1, y: 0 }, t, 'A')).toBe(true);
    expect(collides({ lane: 1, y: 1 }, t, 'B')).toBe(false);
    expect(collides({ lane: 0, y: 1.5 }, t, 'A')).toBe(true);
    expect(collides({ lane: 2, y: 0 }, t, 'B')).toBe(true);
  });
  it('Krallenschlag: genau eine freie Spur in beiden Dimensionen, Springen hilft nicht', () => {
    const c: ObstacleData = { ...o('claw', 7, 0, 0.9), gearLane: 0 };
    for (const y of [0, 1.5]) for (const lane of [0, 1, 2]) {
      expect(collides({ lane, y }, c, 'A')).toBe(lane !== 0);
      expect(collides({ lane, y }, c, 'B')).toBe(lane !== 0);
    }
  });
  it('langes Hindernis, Tänzer und Armschwung', () => {
    const L = TUNING.obstacles.longLength;
    const long = o('long', 1, 0, L);
    expect(collides({ lane: 0, y: 1.5 }, long, 'A')).toBe(true);
    expect(collides({ lane: 1, y: 0 }, long, 'A')).toBe(false);
    expect(collides({ lane: 0, y: 0 }, { ...long, z: L / 2 + TUNING.player.halfLength + 0.1 }, 'A')).toBe(false);
    expect(collides({ lane: 2, y: 1.5 }, o('dancer', 4, 0, 0.9), 'B')).toBe(true);
    const sweep = o('sweep', 7, 0, 1);
    for (const lane of [0, 1, 2]) {
      expect(collides({ lane, y: 0 }, sweep, 'A')).toBe(true);
      expect(collides({ lane, y: 1 }, sweep, 'A')).toBe(false);
    }
  });
  it('Hindernis trifft nur in seiner Dimension', () => {
    const rift = o('riftwall', 7, 0, 0.8, 'A');
    expect(collides({ lane: 1, y: 2 }, rift, 'A')).toBe(true);
    expect(collides({ lane: 1, y: 0 }, rift, 'B')).toBe(false);
    expect(isFree({ lane: 1, y: 0 }, [rift], 'B')).toBe(true);
  });
});
