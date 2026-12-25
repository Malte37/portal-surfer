import { describe, expect, it } from 'vitest';
import { Boss } from '../src/world/Boss';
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
  it('ist mit den eigenen Abschnitten in einer sauberen Runde allein durch Krallenschläge fast oder ganz besiegbar', () => {
    const own = ALL_CHUNKS.filter((c) => c.world === 'nexus' && !c.id.endsWith('_breather'));
    const claws = own.reduce((n, c) => n + c.items.filter((i) => i.type === 'claw').length, 0) / own.length;
    expect(claws * 7 * TUNING.boss.claw).toBeGreaterThan(1);
  });
});
