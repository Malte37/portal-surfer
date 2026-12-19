import { describe, it, expect } from 'vitest';
import { checkFairness, checkVariety, blockedAt, type ChunkDef } from '../src/world/Chunk';
import { ALL_CHUNKS } from '../src/world/ChunkLibrary';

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
    const c = base([{ beat: 4, type: 'low', dim: 'both', lanes: [1] }, { beat: 6, type: 'low', dim: 'both', lanes: [0] }], 1);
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
