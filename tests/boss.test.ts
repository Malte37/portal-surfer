import { describe, expect, it } from 'vitest';
import { Boss } from '../src/world/Boss';
import { FINALE_SLOT, isFinale, roundStartBeat } from '../src/world/RunPlan';
import { TUNING } from '../src/config/tuning';
import { ALL_CHUNKS } from '../src/world/ChunkLibrary';

describe('Endgegner', () => {
  it('Treffer leeren die Leiste, der letzte besiegt ihn genau einmal', () => {
    const b = new Boss();
    expect(b.damage(1)).toBe('none');
    expect(b.enter(true)).toBe(true);
    expect(b.damage(0.4)).toBe('hit');
    expect(b.damage(0.7)).toBe('dead');
    expect(b.damage(0.7)).toBe('none');
    expect(b.hp).toBe(0);
  });
  it('lebt er noch, geht der Kampf in der nächsten Runde weiter – besiegt erwacht er zäher', () => {
    const b = new Boss();
    b.enter(true);
    b.damage(0.5);
    expect(b.enter(true)).toBe(false);
    expect(b.hp).toBeCloseTo(0.5);
    b.damage(1);
    expect(b.enter(true)).toBe(true);
    expect(b.hp).toBe(1);
    b.damage(0.5);
    expect(b.hp).toBeGreaterThan(0.5);
  });
  it('heilt bei einem Crash, aber nie über voll', () => {
    const b = new Boss();
    b.enter(true);
    b.heal();
    expect(b.hp).toBe(1);
    b.damage(0.5);
    b.heal();
    expect(b.hp).toBeCloseTo(0.5 + TUNING.boss.healOnCrash);
  });
  it('stirbt bei sauberer Fahrt im Finale, auch ohne Perfects; mit halb so vielen Treffern fehlt nicht viel', () => {
    const own = ALL_CHUNKS.filter((c) => c.world === 'nexus' && !c.id.endsWith('_breather'));
    const per = (d: number): number => {
      const cs = own.filter((c) => c.difficulty === d);
      const n = (t: 'claw' | 'sweep' | 'long'): number => cs.reduce((k, c) => k + c.items.filter((i) => i.type === t).length, 0) / cs.length;
      return n('claw') * TUNING.boss.claw + n('sweep') * TUNING.boss.sweep + n('long') * TUNING.boss.long;
    };
    for (const rows of TUNING.spawner.rounds) {
      const fight = (skill: number): number => {
        const b = new Boss();
        b.enter(true);
        rows.forEach(([lo, hi], slot) => {
          b.exposed = slot >= FINALE_SLOT;
          b.strike(((per(lo) + per(hi)) / 2) * skill);
        });
        return b.hp;
      };
      expect(fight(1)).toBe(0);
      expect(fight(0.5)).toBeLessThan(0.62);
    }
  });
  it('vor dem Finale hält der Panzer, im Finale zählen Treffer ein Mehrfaches', () => {
    const b = new Boss();
    b.enter(true);
    b.strike(0.1);
    const armored = 1 - b.hp;
    b.exposed = true;
    b.strike(0.1);
    expect(1 - armored - b.hp).toBeGreaterThan(armored * 4);
    expect(isFinale(roundStartBeat(1) + FINALE_SLOT * 16)).toBe(true);
    expect(isFinale(roundStartBeat(1) + FINALE_SLOT * 16 - 1)).toBe(false);
    expect(isFinale(roundStartBeat(2) - 1)).toBe(false);
  });
});
