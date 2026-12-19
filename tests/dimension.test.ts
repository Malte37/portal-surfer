import { describe, it, expect } from 'vitest';
import { DimensionSystem, forcingThreat, isPerfectTime } from '../src/dimension/DimensionSystem';
import { TUNING } from '../src/config/tuning';
import type { ObstacleData } from '../src/world/Collision';

const D = TUNING.dimension;
const hl = TUNING.player.halfLength;

/** Riss-Wand, deren Vorderkante den Spieler in t Sekunden bei Tempo v erreicht. */
function riftAt(t: number, v: number, dim: 'A' | 'B'): ObstacleData {
  const len = TUNING.obstacles.riftDepth;
  return { type: 'riftwall', lanes: 7, dim, length: len, z: -(t * v + hl) - len / 2 };
}

describe('DimensionSystem', () => {
  it('wechselt sofort und hat einen Cooldown von 0,25 s', () => {
    const d = new DimensionSystem();
    expect(d.shift()).toBe(true);
    expect(d.active).toBe('B');
    expect(d.shift()).toBe(false);
    d.update(D.cooldown - 0.01, D.cooldown - 0.01);
    expect(d.shift()).toBe(false);
    d.update(0.02, 0.02);
    expect(d.shift()).toBe(true);
    expect(d.active).toBe('A');
  });

  it('Rettung: Tippen im Fenster und andere Dimension frei → gerettet, auch im Cooldown', () => {
    const d = new DimensionSystem();
    d.shift(); // Cooldown aktiv
    d.startRescue();
    expect(d.tryRescue(true)).toBe(true);
    expect(d.active).toBe('A');
    expect(d.rescuing).toBe(false);
  });

  it('Rettung scheitert, wenn die andere Dimension blockiert ist', () => {
    const d = new DimensionSystem();
    d.startRescue();
    expect(d.tryRescue(false)).toBe(false);
    expect(d.active).toBe('A');
  });

  it('Rettungsfenster läuft nach 0,1 s Echtzeit ab', () => {
    const d = new DimensionSystem();
    d.startRescue();
    expect(d.update(0.01, 0.05)).toBe(false);
    expect(d.update(0.01, 0.06)).toBe(true);
    expect(d.tryRescue(true)).toBe(false);
  });
});

describe('Perfect-Fenster', () => {
  it('Grenzen 0,05–0,40 s', () => {
    expect(isPerfectTime(0.04)).toBe(false);
    expect(isPerfectTime(0.05)).toBe(true);
    expect(isPerfectTime(0.4)).toBe(true);
    expect(isPerfectTime(0.41)).toBe(false);
    expect(isPerfectTime(null)).toBe(false);
  });

  it('erkennt die Zeit bis zur erzwingenden Riss-Wand', () => {
    const t = forcingThreat([riftAt(0.2, 30, 'A')], 1, 'A', 30);
    expect(t).toBeCloseTo(0.2, 5);
    expect(isPerfectTime(t)).toBe(true);
  });

  it('Hindernis der anderen Dimension erzwingt nichts', () => {
    expect(forcingThreat([riftAt(0.2, 30, 'B')], 1, 'A', 30)).toBeNull();
  });

  it('kein Zwang, wenn die andere Dimension an der Stelle auch blockiert ist', () => {
    const a = riftAt(0.2, 30, 'A');
    const b: ObstacleData = { ...a, dim: 'B' };
    expect(forcingThreat([a, b], 1, 'A', 30)).toBeNull();
  });

  it('nimmt das nächste Hindernis', () => {
    const t = forcingThreat([riftAt(1, 30, 'A'), riftAt(0.3, 30, 'A')], 1, 'A', 30);
    expect(t).toBeCloseTo(0.3, 5);
  });
});
