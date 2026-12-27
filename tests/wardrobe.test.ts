import { describe, expect, it } from 'vitest';
import { BOARDS, CATALOG, DEFAULT_LOOK, type Look, type Slot } from '../src/config/looks';
import { PlayerModel } from '../src/player/PlayerModel';
import { parseSave, Save, SAVE_KEY } from '../src/save/Save';
import { Wardrobe } from '../src/save/Wardrobe';

function store(init?: object): { save: Save; data: Map<string, string> } {
  const data = new Map<string, string>();
  if (init) data.set(SAVE_KEY, JSON.stringify({ version: 1, ...init }));
  return { data, save: new Save({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) }) };
}

describe('Umkleide', () => {
  it('Katalog: eindeutige Teile, Standard kostenlos, je Reiter mindestens zwei Gratis-Teile', () => {
    for (const slot of Object.keys(CATALOG) as Slot[]) {
      const items = CATALOG[slot];
      expect(new Set(items.map((x) => x.id)).size).toBe(items.length);
      expect(items[0].id).toBe(DEFAULT_LOOK[slot]);
      expect(items.filter((x) => x.price === 0).length).toBeGreaterThanOrEqual(2);
    }
  });
  it('Bretter: Umriss beginnt und endet auf der Mitte', () => {
    for (const b of BOARDS) {
      expect(b.shape[0][0]).toBe(0);
      expect(b.shape[b.shape.length - 1][0]).toBe(0);
      expect(b.shape.every(([x]) => x >= 0)).toBe(true);
    }
  });
  it('kaufen kostet Splitter, zieht an und überlebt das Neuladen', () => {
    const { save, data } = store({ shards: 200 });
    const w = new Wardrobe(save);
    expect(w.wear('suit', 'ocean')).toBe(false);
    expect(w.buy('suit', 'royal')).toBe(false);
    expect(w.shards).toBe(200);
    expect(w.buy('suit', 'ocean')).toBe(true);
    expect(w.shards).toBe(50);
    expect(w.buy('suit', 'ocean')).toBe(false);
    expect(w.wear('hood', 'cat')).toBe(true);
    const again = new Wardrobe(new Save({ getItem: (k) => data.get(k) ?? null, setItem: () => {} }));
    expect(again.look).toEqual({ suit: 'ocean', hood: 'cat', board: 'arrow' });
    expect(again.shards).toBe(50);
  });
  it('alter oder kaputter Spielstand: Standard-Aussehen, Splitter bleiben', () => {
    expect(parseSave(JSON.stringify({ version: 1, shards: 77, ownedBoards: ['starter'], selectedBoard: 'starter' }))).toMatchObject({ shards: 77, owned: [], look: DEFAULT_LOOK });
    expect(new Wardrobe(store({ look: { suit: 'gibtsnicht', hood: 'crown', board: 'wave' }, owned: 'x' }).save).look).toEqual({ ...DEFAULT_LOOK, board: 'wave' });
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
