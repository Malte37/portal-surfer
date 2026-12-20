import { describe, it, expect } from 'vitest';
import { Spawner, difficultyRange } from '../src/world/Spawner';
import { ChunkLibrary } from '../src/world/ChunkLibrary';
import { BeatClock } from '../src/audio/BeatClock';
import type { ChunkItem } from '../src/world/Chunk';

const lib = new ChunkLibrary('pumpkin');

function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

describe('Spawner', () => {
  it('Kurve: Rundenanfang leicht, Portal am Ende, spätere Runden schwerer', () => {
    expect(difficultyRange(0)).toEqual([1, 1]);
    expect(difficultyRange(1)).toEqual([1, 1]);
    expect(difficultyRange(7)).toEqual([2, 3]);
    expect(difficultyRange(8)).toEqual([0, 0]);
    expect(difficultyRange(9)[0]).toBeGreaterThan(difficultyRange(0)[0]);
    expect(difficultyRange(9 + 7)[1]).toBe(4);
    expect(difficultyRange(27 + 7)).toEqual(difficultyRange(36 + 7));
    expect(difficultyRange(27 + 7)[1]).toBe(5);
  });

  it('früh in jeder Runde kommt ein Waggon-Abschnitt', () => {
    for (let seed = 1; seed < 6; seed++) {
      const sp = new Spawner(lib, () => {}, () => 20, seeded(seed));
      for (const idx of [2, 11, 20]) expect(sp.pick(idx).items.some((it) => it.type === 'wagon')).toBe(true);
    }
  });

  it('Portal-Abschnitt an jedem Rundenende', () => {
    const sp = new Spawner(lib, () => {}, () => 20, seeded(2));
    expect(sp.pick(8).id).toBe('any_portal');
    expect(sp.pick(17).id).toBe('any_portal');
  });

  it('nach jedem Portal kommt die Atempause', () => {
    const sp = new Spawner(lib, () => {}, () => 20, seeded(3));
    expect(sp.pick(9).id).toBe('pumpkin_breather');
    expect(sp.pick(18).id).toBe('pumpkin_breather');
    for (let i = 1; i < 9; i++) expect(sp.pick(i).id).not.toBe('pumpkin_breather');
  });
  it('startet mit dem Intro und hält die Kurve ein, nie zwei sehr schwere hintereinander', () => {
    for (let seed = 1; seed < 40; seed++) {
      const sp = new Spawner(lib, () => {}, () => 20, seeded(seed));
      sp.update(0, 16 * 40);
      const chunks = sp.scheduled; // nur die letzten 4 bleiben → eigene Liste aufbauen
      expect(chunks.length).toBeGreaterThan(0);
      const sp2 = new Spawner(lib, () => {}, () => 20, seeded(seed));
      const ids: { d: number; i: number }[] = [];
      for (let i = 0; i < 40; i++) {
        const c = sp2.pick(i);
        (sp2 as unknown as { recent: string[] }).recent.push(c.id);
        ids.push({ d: c.difficulty, i });
      }
      expect(sp2.pick(0).id).toBe('pumpkin_d1_intro');
      for (const { d, i } of ids) {
        if (i === 0 || i % 9 === 8 || i % 9 === 0) continue; // Intro, Portal, Atempause
        const [min, max] = difficultyRange(i);
        expect(d).toBeGreaterThanOrEqual(min);
        expect(d).toBeLessThanOrEqual(max);
      }
      for (let i = 1; i < ids.length; i++) {
        const hard = i < 9 ? 4 : 5;
        expect(ids[i - 1].d >= hard && ids[i].d >= hard).toBe(false);
      }
    }
  });

  it('setzt Hindernisse rechtzeitig im Takt (Beats bis zum Aufprall)', () => {
    const got: { item: ChunkItem; ahead: number }[] = [];
    const sp = new Spawner(lib, (item, ahead) => got.push({ item, ahead }), () => 20, seeded(3));
    for (let b = 0; b < 40; b += 0.25) sp.update(b, 8);
    expect(got.length).toBeGreaterThan(3);
    for (const g of got) {
      expect(g.ahead).toBeLessThanOrEqual(8);
      expect(g.ahead).toBeGreaterThan(7.5);
    }
  });

  it('Debug: fester Chunk in Schleife', () => {
    const sp = new Spawner(lib, () => {}, () => 20, seeded(1), 'pumpkin_d3_double');
    sp.update(0, 16 * 5);
    expect(sp.scheduled.every((s) => s.def.id === 'pumpkin_d3_double')).toBe(true);
  });
});

describe('BeatClock', () => {
  it('läuft allein mit der Zeit und folgt der Musik sanft bzw. springt bei großer Abweichung', () => {
    const c = new BeatClock();
    c.update(0.4);
    expect(c.beat).toBeCloseTo(1);
    let audio = 0.5;
    c.setSource(() => audio);
    c.update(0);
    expect(c.time).toBeCloseTo(0.41);
    audio = 3;
    c.update(0);
    expect(c.time).toBe(3);
    c.setSource(() => null);
    c.update(0.1);
    expect(c.time).toBeCloseTo(3.1);
  });
});
