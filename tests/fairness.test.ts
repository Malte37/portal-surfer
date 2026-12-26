import { describe, it, expect } from 'vitest';
import { SECONDS_PER_BEAT, TUNING } from '../src/config/tuning';
import { WORLDS } from '../src/world/worlds';
import { checkFairness, checkStrikes, checkVariety, blockedAt, validateChunk, type ChunkDef } from '../src/world/Chunk';
import { ALL_CHUNKS, ChunkLibrary } from '../src/world/ChunkLibrary';

describe('Fairness aller Chunks', () => {
  it('es gibt Chunks', () => {
    expect(ALL_CHUNKS.length).toBeGreaterThanOrEqual(12);
  });
  for (const c of ALL_CHUNKS) {
    it(`${c.id} ist fair`, () => {
      expect(checkFairness(c)).toEqual([]);
    });
  }
  for (const c of ALL_CHUNKS) {
    it(`${c.id} ist abwechslungsreich (keine Spur ohne Ausweichen fahrbar)`, () => {
      expect(checkVariety(c)).toEqual([]);
    });
  }
  for (const c of ALL_CHUNKS.filter((q) => q.items.some((it) => it.type === 'strike'))) {
    it(`${c.id}: alle Konter-Tore lassen sich in einem Zug mitnehmen`, () => {
      expect(checkStrikes(c)).toEqual([]);
    });
  }
  it('Chunk-IDs sind eindeutig', () => {
    const ids = ALL_CHUNKS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

const base = (items: ChunkDef['items'], difficulty = 1): ChunkDef => ({ id: 't', world: 'pumpkin', difficulty, beats: 16, items });

describe('Fairness-Prüfung erkennt unfaire Chunks', () => {
  it('Wand über alle Spuren in beiden Dimensionen', () => {
    expect(checkFairness(base([{ beat: 4, type: 'wall', dim: 'both', lanes: [0, 1, 2] }])).length).toBeGreaterThan(0);
  });
  it('Riss-Wände A und B gleichzeitig', () => {
    const c = base([{ beat: 4, type: 'riftwall', dim: 'A' }, { beat: 4, type: 'riftwall', dim: 'B' }], 2);
    expect(checkFairness(c).length).toBeGreaterThan(0);
  });
  it('zwei erzwungene Wechsel innerhalb von 0,2 s', () => {
    const c = base(
      [
        { beat: 4, type: 'riftwall', dim: 'A' },
        { beat: 4.5, type: 'riftwall', dim: 'B' },
        { beat: 5, type: 'riftwall', dim: 'A' },
      ],
      5,
    );
    expect(checkFairness(c).some((e) => e.includes('nicht lösbar'))).toBe(true);
  });
  it('lange Lücke über alle Spuren in beiden Dimensionen ist nicht springbar', () => {
    const c = base([{ beat: 4, type: 'gap', dim: 'both', lanes: [0, 1, 2], length: 2 }]);
    expect(checkFairness(c).length).toBeGreaterThan(0);
  });
  it('kurze Lücke über alle Spuren ist springbar', () => {
    const c = base([{ beat: 4, type: 'gap', dim: 'both', lanes: [0, 1, 2], length: 1 }]);
    expect(checkFairness(c)).toEqual([]);
  });
  it('Hindernis auf Beat 0–1 verboten', () => {
    expect(checkFairness(base([{ beat: 1, type: 'low', dim: 'both', lanes: [1] }])).length).toBeGreaterThan(0);
  });
  it('ab Schwierigkeit 2 braucht es eine riftwall', () => {
    expect(checkFairness(base([{ beat: 4, type: 'low', dim: 'both', lanes: [1] }], 2))).toContain('ab Schwierigkeit 2 mindestens eine riftwall');
  });
  it('zu dichte Ereignisse für die Schwierigkeit', () => {
    const c = base([{ beat: 4, type: 'low', dim: 'both', lanes: [1] }, { beat: 5.5, type: 'low', dim: 'both', lanes: [0] }], 1);
    expect(checkFairness(c).some((e) => e.includes('zu dicht'))).toBe(true);
  });
  it('mover blockiert am Aufprall die Zielspur', () => {
    const c = base([{ beat: 6, type: 'mover', dim: 'both', lanes: [0], to: [1], moveBeat: 3 }]);
    expect(blockedAt(c, 1, 0, false, 6)).toBe(true);
    expect(blockedAt(c, 0, 0, false, 6)).toBe(false);
  });
});

describe('Langeweile-Prüfung', () => {
  it('nur Riss-Wände = Mittelspur ohne Ausweichen fahrbar → Fehler', () => {
    const c = base([{ beat: 4, type: 'riftwall', dim: 'A' }, { beat: 10, type: 'riftwall', dim: 'B' }], 2);
    expect(checkVariety(c).some((e) => e.includes('Spur 1'))).toBe(true);
  });
  it('Rail ist massiv: am Boden in ihre Spur fahren ist blockiert', () => {
    const c = base([{ beat: 4, type: 'rail', dim: 'both', lanes: [0], length: 8 }, { beat: 4, type: 'wall', dim: 'both', lanes: [1, 2] }]);
    // Ausweg nur: auf die Rail springen
    expect(checkFairness(c)).toEqual([]);
  });
});

describe('Waggons (zweite Ebene)', () => {
  const W = (beat: number, lane: number, length: number, ramp = false): ChunkDef['items'][number] => ({ beat, type: 'wagon', dim: 'both', lanes: [lane], length, ramp });
  it('Waggons ohne Rampe auf allen Spuren = unlösbar', () => {
    expect(checkFairness(base([W(4, 0, 4), W(4, 1, 4), W(4, 2, 4)])).length).toBeGreaterThan(0);
  });
  it('mit Rampe kommt man aufs Dach und drüber', () => {
    expect(checkFairness(base([W(4, 0, 4), W(4, 1, 4, true), W(4, 2, 4)]))).toEqual([]);
  });
  it('vom Dach aufs Nachbardach wechseln, bevor das eigene endet', () => {
    // Spur 1 endet vor einer Wand – nur über das Nachbardach (Spur 0) geht es weiter
    const c = base([W(4, 1, 4, true), W(4, 0, 8), W(4, 2, 4), { beat: 8, type: 'wall', dim: 'both', lanes: [1, 2] }]);
    expect(checkFairness(c)).toEqual([]);
  });
  it('kein Hindernis unter dem Waggon', () => {
    expect(checkFairness(base([W(4, 1, 4, true), { beat: 6, type: 'low', dim: 'both', lanes: [1] }])).some((e) => e.includes('kollidiert'))).toBe(true);
  });
  it('Waggon nur in beiden Dimensionen', () => {
    expect(checkFairness(base([{ beat: 4, type: 'wagon', dim: 'A', lanes: [1], length: 4 }])).some((e) => e.includes('beiden'))).toBe(true);
  });
});

describe('Zahnrad', () => {
  const base = (items: ChunkDef['items']): ChunkDef => ({ id: 't', world: 'clockwork', difficulty: 2, beats: 16, items });
  it('blockiert alle Spuren außer der Öffnung – auch in der Luft', () => {
    const c = base([{ beat: 4, type: 'gear', dim: 'both', lanes: [2] }]);
    expect(blockedAt(c, 0, 0, true, 4, true)).toBe(true);
    expect(blockedAt(c, 1, 1, false, 4)).toBe(true);
    expect(blockedAt(c, 2, 0, false, 4)).toBe(false);
  });
  it('genau eine Öffnung, nicht über Waggons', () => {
    expect(validateChunk(base([{ beat: 4, type: 'gear', dim: 'both', lanes: [0, 1] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'wagon', dim: 'both', lanes: [0], length: 4 }, { beat: 6, type: 'gear', dim: 'both', lanes: [1] }])).length).toBeGreaterThan(0);
  });
});

describe('Flummi', () => {
  const base = (items: ChunkDef['items']): ChunkDef => ({ id: 't', world: 'toy', difficulty: 2, beats: 16, items });
  it('blockiert nur seine Landespur – auch in der Luft', () => {
    const c = base([{ beat: 4, type: 'marble', dim: 'both', lanes: [0] }]);
    expect(blockedAt(c, 0, 0, true, 4, true)).toBe(true);
    expect(blockedAt(c, 1, 0, false, 4)).toBe(false);
    expect(blockedAt(c, 2, 1, false, 4)).toBe(false);
  });
  it('genau eine Landespur, nicht neben Waggons', () => {
    expect(validateChunk(base([{ beat: 4, type: 'marble', dim: 'both', lanes: [0, 1] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'wagon', dim: 'both', lanes: [0], length: 4 }, { beat: 6, type: 'marble', dim: 'both', lanes: [2] }])).length).toBeGreaterThan(0);
  });
});

describe('Wippe', () => {
  const base = (items: ChunkDef['items']): ChunkDef => ({ id: 't', world: 'desert', difficulty: 2, beats: 16, items });
  it('Mitte immer zu, tiefes Ende nur am Boden, hohes Ende frei', () => {
    const c = base([{ beat: 4, type: 'seesaw', dim: 'both', lanes: [2] }]);
    expect(blockedAt(c, 1, 0, true, 4, true)).toBe(true);
    expect(blockedAt(c, 2, 1, false, 4)).toBe(true);
    expect(blockedAt(c, 2, 0, true, 4)).toBe(false);
    expect(blockedAt(c, 0, 1, false, 4)).toBe(false);
  });
  it('tiefes Ende nur links/rechts, nicht neben Waggons oder Rails', () => {
    expect(validateChunk(base([{ beat: 4, type: 'seesaw', dim: 'both', lanes: [1] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'seesaw', dim: 'both', lanes: [0, 2] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'wagon', dim: 'both', lanes: [0], length: 4 }, { beat: 6, type: 'seesaw', dim: 'both', lanes: [2] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'rail', dim: 'both', lanes: [0], length: 3 }, { beat: 5, type: 'seesaw', dim: 'both', lanes: [2] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'seesaw', dim: 'both', lanes: [0] }]))).toEqual([]);
  });
});

describe('Stachelfalle (Dschungel-Tempel)', () => {
  const base = (items: ChunkDef['items']): ChunkDef => ({ id: 't', world: 'jungle', difficulty: 2, beats: 16, items });
  it('nur in der Sprung-Spur und nur im Sprung passierbar', () => {
    const c = base([{ beat: 4, type: 'trap', dim: 'both', lanes: [0] }]);
    expect(blockedAt(c, 0, 0, true, 4)).toBe(false);
    expect(blockedAt(c, 0, 0, false, 4)).toBe(true);
    expect(blockedAt(c, 1, 0, true, 4)).toBe(true);
    expect(blockedAt(c, 2, 1, true, 4)).toBe(true);
  });
  it('genau eine Spur, nicht neben Waggon oder Rail', () => {
    expect(validateChunk(base([{ beat: 4, type: 'trap', dim: 'both', lanes: [0, 1] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'wagon', dim: 'both', lanes: [0], length: 4 }, { beat: 6, type: 'trap', dim: 'both', lanes: [2] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'rail', dim: 'both', lanes: [0], length: 3 }, { beat: 5, type: 'trap', dim: 'both', lanes: [2] }])).length).toBeGreaterThan(0);
  });
});

describe('Krallenschlag (Nexus)', () => {
  const base = (items: ChunkDef['items']): ChunkDef => ({ id: 't', world: 'nexus', difficulty: 2, beats: 16, items });
  it('frei ist in beiden Dimensionen dieselbe Spur – auch im Sprung', () => {
    const c = base([{ beat: 4, type: 'claw', dim: 'both', lanes: [0] }]);
    for (const air of [false, true]) for (const l of [0, 1, 2] as const) {
      expect(blockedAt(c, l, 0, air, 4)).toBe(l !== 0);
      expect(blockedAt(c, l, 1, air, 4)).toBe(l !== 0);
    }
  });
  it('genau eine Spur, nicht neben Waggon oder Rail', () => {
    expect(validateChunk(base([{ beat: 4, type: 'claw', dim: 'both', lanes: [0, 1] }])).length).toBeGreaterThan(0);
    expect(validateChunk(base([{ beat: 4, type: 'wagon', dim: 'both', lanes: [0], length: 4 }, { beat: 6, type: 'claw', dim: 'both', lanes: [2] }])).length).toBeGreaterThan(0);
  });

describe('Boss-Attacken', () => {
  it('Augenstrahl sperrt seine Spuren, so lange er brennt – auch im Sprung', () => {
    const c = base([{ beat: 4, type: 'laser', dim: 'both', lanes: [0], length: 2 }]);
    for (const b of [4, 5, 6]) for (const air of [false, true]) expect(blockedAt(c, 0, 0, air, b)).toBe(true);
    expect(blockedAt(c, 0, 0, false, 6.5)).toBe(false);
    expect(blockedAt(c, 1, 0, false, 5)).toBe(false);
    expect(validateChunk(base([{ beat: 4, type: 'laser', dim: 'both', lanes: [0, 1, 2], length: 1 }])).length).toBeGreaterThan(0);
  });
  it('Feuerlinie und Schockwelle nur im Sprung, Meteore nie', () => {
    const c = base([{ beat: 4, type: 'cut', dim: 'both', lanes: [0] }, { beat: 8, type: 'wave', dim: 'both', lanes: [0, 1, 2] }, { beat: 12, type: 'meteor', dim: 'both', lanes: [1] }]);
    for (const l of [0, 1, 2]) for (const b of [4, 8]) {
      expect(blockedAt(c, l, 0, false, b)).toBe(true);
      expect(blockedAt(c, l, 1, true, b)).toBe(false);
    }
    expect(blockedAt(c, 1, 0, true, 12)).toBe(true);
    expect(blockedAt(c, 0, 0, false, 12)).toBe(false);
  });
  it('unerreichbares Konter-Tor fällt auf', () => {
    const c = base([{ beat: 4, type: 'claw', dim: 'both', lanes: [0] }, { beat: 4, type: 'strike', dim: 'both', lanes: [2] }]);
    expect(checkStrikes(c).length).toBeGreaterThan(0);
  });
});

describe('Langes Hindernis, Tänzer, Armschwung', () => {
  it('lang sperrt seine Spur über die ganze Länge', () => {
    const c = base([{ beat: 4, type: 'long', dim: 'both', lanes: [0] }]);
    for (const b of [4, 4.5, 5]) for (const air of [false, true]) expect(blockedAt(c, 0, 0, air, b)).toBe(true);
    expect(blockedAt(c, 0, 0, false, 5.5)).toBe(false);
    expect(blockedAt(c, 1, 0, false, 4.5)).toBe(false);
    expect(validateChunk(base([{ beat: 4, type: 'long', dim: 'both', lanes: [0, 1, 2] }])).length).toBeGreaterThan(0);
  });
  it('lang ist im Chunk mindestens so lang wie in der Welt (langsamstes Tempo)', () => {
    expect(TUNING.obstacles.longBeats * SECONDS_PER_BEAT * TUNING.speed.start).toBeGreaterThanOrEqual(TUNING.obstacles.longLength);
  });
  it('Armschwung nur im Sprung, Tänzer nur in seiner Spur', () => {
    const c = base([{ beat: 4, type: 'sweep', dim: 'both', lanes: [0] }, { beat: 8, type: 'dancer', dim: 'both', lanes: [1] }]);
    for (const l of [0, 1, 2]) {
      expect(blockedAt(c, l, 0, false, 4)).toBe(true);
      expect(blockedAt(c, l, 0, true, 4)).toBe(false);
      expect(blockedAt(c, l, 1, true, 8)).toBe(l === 1);
    }
    expect(validateChunk(base([{ beat: 4, type: 'sweep', dim: 'both', lanes: [1] }])).length).toBeGreaterThan(0);
  });
  it('jede Welt hat beide Arten im Programm', () => {
    for (const w of WORLDS) {
      if (w.boss) continue; // Boss-Welt: siehe boss.test.ts
      const all = new ChunkLibrary(w.id).chunks.filter((c) => c.world === w.id).flatMap((c) => c.items.map((i) => i.type));
      expect(all.filter((t) => t === 'long').length, w.id).toBeGreaterThanOrEqual(4);
      expect(all.filter((t) => t === 'dancer').length, w.id).toBeGreaterThanOrEqual(3);
    }
  });
});
});
