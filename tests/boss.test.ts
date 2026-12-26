import { describe, expect, it } from 'vitest';
import { Boss, BOSS_PHASES } from '../src/world/Boss';
import { FINALE_SLOT, isFinale, roundStartBeat } from '../src/world/RunPlan';
import { TUNING } from '../src/config/tuning';
import { ALL_CHUNKS } from '../src/world/ChunkLibrary';
import { Spawner } from '../src/world/Spawner';
import { ChunkLibrary } from '../src/world/ChunkLibrary';
import { WorldPlan } from '../src/world/worlds';
import { Save, parseSave } from '../src/save/Save';

const B = TUNING.boss;

/** Kampf durchrechnen: rate = Anteil der getroffenen Konter-Tore. Ergebnis: Boss und Sekunden bis zum Sieg. */
function fight(rate: number, rounds: number): { boss: Boss; wonAt: number } {
  const lib = new ChunkLibrary('nexus');
  let x = 0;
  const sp = new Spawner(lib, () => {}, () => 20, () => ((x += 0.37) % 1));
  sp.bossRound = (r) => r;
  const b = new Boss();
  let acc = 0;
  for (let r = 0; r < rounds; r++) {
    b.enter(r);
    for (let slot = 0; slot < 8; slot++) {
      b.finale = b.frenzy > 0 || (b.phase === BOSS_PHASES - 1 && slot >= FINALE_SLOT);
      b.pace = b.frenzy > 0 ? 1 : slot / 8;
      const c = sp.pick(r * 9 + slot);
      for (const it of c.items) {
        if (it.type !== 'strike') continue;
        acc += rate;
        if (acc < 1) {
          b.miss();
          continue;
        }
        acc -= 1;
        b.counter();
        if (b.damage(b.spear, true) === 'dead') return { boss: b, wonAt: (r * 9 + slot) * 6.4 };
      }
    }
  }
  return { boss: b, wonAt: Infinity };
}

describe('Endgegner', () => {
  it('jede Phase hat ihr Drittel: Panzer bricht einmal, danach geht kaum noch etwas durch', () => {
    const b = new Boss();
    expect(b.damage(1)).toBe('none');
    expect(b.enter(0)).toBe(true);
    expect(b.damage(0.2)).toBe('hit');
    expect(b.broken).toBe(0);
    expect(b.damage(0.2)).toBe('break');
    expect(b.broken).toBe(1);
    for (let i = 0; i < 50; i++) expect(b.damage(0.2)).toBe('hit');
    expect(b.hp).toBeCloseTo(2 / 3 - B.spillMax);
    expect(b.enter(1)).toBe(false);
    expect(b.damage(0.4)).toBe('break');
    expect(b.broken).toBe(2);
  });
  it('fällt nur durch einen Konter im Finale – vorher bleibt ein Rest', () => {
    const b = new Boss();
    b.enter(0);
    b.enter(2);
    expect(b.damage(5, true)).toBe('brink');
    expect(b.onBrink).toBe(true);
    b.finale = true;
    expect(b.damage(5)).toBe('hit');
    expect(b.alive).toBe(true);
    expect(b.damage(0.036, true)).toBe('dead');
    expect(b.damage(1, true)).toBe('none');
    expect(b.wins).toBe(1);
  });
  it('erholt sich bei einem Crash, aber nie über seine Phase hinaus', () => {
    const b = new Boss();
    b.enter(0);
    b.crash();
    expect(b.hp).toBe(1);
    b.damage(0.2);
    b.crash();
    expect(b.hp).toBeCloseTo(0.8 + B.healOnCrash);
    expect(b.crashes).toBe(2);
    expect(b.streak).toBe(0);
  });
  it('gute Fahrt siegt in der dritten Phase (≈ 3 Minuten), schwächere erst in der Raserei; ohne Konter gar nicht', () => {
    for (const rate of [1, 0.8, 0.7]) {
      const f = fight(rate, 3);
      expect(f.wonAt, `Quote ${rate}`).toBeLessThan(180);
      expect(f.wonAt).toBeGreaterThan(150);
    }
    expect(fight(0.4, 3).wonAt).toBe(Infinity);
    expect(fight(0.4, 6).wonAt).toBeLessThan(6 * 58);
    expect(fight(0, 6).boss.hp).toBe(1);
  });
  it('Wut steigt mit Phase und Schaden', () => {
    const b = new Boss();
    const settle = (): number => {
      for (let i = 0; i < 900; i++) b.update(1 / 60);
      return b.fury;
    };
    b.enter(0);
    const a = settle();
    b.enter(1);
    b.damage(0.4);
    const c = settle();
    b.enter(2);
    b.damage(0.4);
    const d = settle();
    expect(a).toBeLessThan(0.05);
    expect(c).toBeGreaterThan(a + 0.25);
    expect(d).toBeGreaterThan(c + 0.25);
  });
  it('Note: viele Konter und wenig Crashes', () => {
    const b = new Boss();
    b.enter(0);
    for (let i = 0; i < 20; i++) b.counter();
    expect(b.grade).toBe('S');
    for (let i = 0; i < 3; i++) b.crash();
    expect(b.grade).toBe('A');
    for (let i = 0; i < 40; i++) b.miss();
    expect(b.grade).toBe('C');
  });
  it('Finale = die letzten zwei Abschnitte vor dem Rundenende', () => {
    expect(isFinale(roundStartBeat(1) + FINALE_SLOT * 16)).toBe(true);
    expect(isFinale(roundStartBeat(1) + FINALE_SLOT * 16 - 1)).toBe(false);
    expect(isFinale(roundStartBeat(2) - 1)).toBe(false);
  });
});

describe('Kampf am Stück', () => {
  it('jede Phase spielt nur ihre eigenen Abschnitte, nach dem Sieg kommt die Siegesrunde', () => {
    const lib = new ChunkLibrary('nexus');
    let boss = 0;
    const sp = new Spawner(lib, () => {}, () => 20);
    sp.bossRound = () => boss;
    for (boss = 0; boss < 5; boss++) for (let slot = 1; slot < 8; slot++) expect(sp.pick(slot).phase).toBe(Math.min(3, boss + 1));
    boss = -2;
    expect(sp.pick(4).id).toBe('nexus_victory');
  });
  it('freies Spiel: Boss-Welt drei Runden am Stück, verlängert sich, solange er lebt', () => {
    const p = new WorldPlan('free', 'pixel', () => 0.4);
    const first = Array.from({ length: 12 }, (_, i) => i).find((r) => p.at(r).boss)!;
    expect([0, 1, 2, 3].map((i) => p.bossRound(first + i))).toEqual([0, 1, 2, -1]);
    p.prolong(first + 2);
    expect(p.bossRound(first + 3)).toBe(3);
    expect(p.visit(first + 3)).toBe(2);
    p.shorten(first + 2);
    expect(p.at(first + 3).boss).toBeUndefined();
  });
  it('neue Attacken und Konter-Tore kommen in jeder Phase vor, die Schwierigkeit steigt', () => {
    const of = (ph: number): string[] => ALL_CHUNKS.filter((c) => c.phase === ph).flatMap((c) => c.items.map((i) => i.type));
    for (const ph of [1, 2, 3]) {
      for (const t of ['laser', 'meteor', 'strike', 'claw']) expect(of(ph).filter((q) => q === t).length, `${t} Phase ${ph}`).toBeGreaterThanOrEqual(3);
      const cs = ALL_CHUNKS.filter((c) => c.phase === ph);
      expect(cs.length).toBeGreaterThanOrEqual(7);
      for (const c of cs) expect(c.items.filter((i) => i.type === 'strike').length, c.id).toBeGreaterThanOrEqual(2);
    }
    for (const ph of [2, 3]) for (const t of ['wave', 'cut']) expect(of(ph)).toContain(t);
  });
});

describe('Boss-Level speichert Zeit statt Punkte', () => {
  it('alter Punkte-Rekord des Nexus fällt weg, Bestzeit und Note bleiben', () => {
    const d = parseSave(JSON.stringify({ version: 1, bestByWorld: { nexus: 120000, pixel: 900 } }));
    expect(d.bestByWorld).toEqual({ pixel: 900 });
    const s = new Save({ getItem: () => null, setItem: () => {} });
    expect(s.submitBoss(170, 'B')).toBe(true);
    expect(s.submitBoss(180, 'S')).toBe(false);
    expect(s.data.bossBest).toEqual({ time: 170, grade: 'S' });
    expect(s.submitBoss(160, 'C')).toBe(true);
    expect(s.data.bossBest).toEqual({ time: 160, grade: 'S' });
  });
});
