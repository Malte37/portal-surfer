import { describe, expect, it } from 'vitest';
import { BOARDS, CATALOG, DEFAULT_LOOK, type Look, type Slot } from '../src/config/looks';
import { PlayerModel } from '../src/player/PlayerModel';
import { parseSave, Save, SAVE_KEY } from '../src/save/Save';

function store(init?: object): { save: Save; data: Map<string, string> } {
  const data = new Map<string, string>();
  if (init) data.set(SAVE_KEY, JSON.stringify({ version: 1, ...init }));
  return { data, save: new Save({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }) };
}

describe('Umkleide', () => {
  it('Katalog: eindeutige Teile, der Standard steht vorn', () => {
    for (const slot of Object.keys(CATALOG) as Slot[]) {
      const items = CATALOG[slot];
      expect(new Set(items.map((x) => x.id)).size).toBe(items.length);
      expect(items[0].id).toBe(DEFAULT_LOOK[slot]);
    }
  });
  it('Bretter: Umriss beginnt und endet auf der Mitte', () => {
    for (const b of BOARDS) {
      expect(b.shape[0][0]).toBe(0);
      expect(b.shape[b.shape.length - 1][0]).toBe(0);
      expect(b.shape.every(([x]) => x >= 0)).toBe(true);
    }
  });
  it('anziehen geht sofort, wird gespeichert und kostet nichts', () => {
    const { save, data } = store();
    for (const slot of Object.keys(CATALOG) as Slot[]) for (const it of CATALOG[slot]) {
      save.wear(slot, it.id);
      expect(save.data.look[slot]).toBe(it.id);
    }
    save.wear('suit', 'royal');
    save.wear('hood', 'crown');
    save.wear('board', 'saucer');
    expect(new Save({ getItem: (k) => data.get(k) ?? null, setItem: () => {} }).data.look).toEqual({ suit: 'royal', hood: 'crown', board: 'saucer' });
  });
  it('alter oder kaputter Spielstand: Unbekanntes wird Standard, alte Splitter verschwinden', () => {
    const old = parseSave(JSON.stringify({ version: 1, bestScore: 9, shards: 77 }));
    expect(old).toMatchObject({ bestScore: 9, look: DEFAULT_LOOK });
    expect('shards' in old).toBe(false);
    expect(parseSave(JSON.stringify({ version: 1, look: { suit: 'gibtsnicht', hood: 'crown' } })).look).toEqual({ ...DEFAULT_LOOK, hood: 'crown' });
  });
  it('Figur: jedes Teil lässt sich anziehen, Aufbau bleibt gleich (Zweites Ich kopiert ihn)', () => {
    const m = new PlayerModel();
    const count = (): number => {
      let n = 0;
      m.root.traverse(() => n++);
      return n;
    };
    const base = count();
    for (const slot of Object.keys(CATALOG) as Slot[]) for (const it of CATALOG[slot]) {
      m.dress({ ...DEFAULT_LOOK, [slot]: it.id } as Look);
      expect(count()).toBe(base);
    }
  });
});
