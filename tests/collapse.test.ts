import { describe, it, expect } from 'vitest';
import { Collapse } from '../src/world/Collapse';
import { TUNING } from '../src/config/tuning';
import { Save, parseSave, defaultSave, SAVE_KEY } from '../src/save/Save';

const C = TUNING.collapse;

describe('Collapse', () => {
  it('startet bei 60 und erholt sich +3/s bis max. 100', () => {
    const c = new Collapse();
    expect(c.value).toBe(C.start);
    c.update(1);
    expect(c.value).toBeCloseTo(C.start + C.regenPerSec);
    c.update(100);
    expect(c.value).toBe(C.max);
  });

  it('langsamere Erholung ab Welt 3 und im Nexus', () => {
    const a = new Collapse();
    a.update(1, 2);
    expect(a.value).toBeCloseTo(C.start + C.regenPerSecWorld3);
    const b = new Collapse();
    b.update(1, 5, true);
    expect(b.value).toBeCloseTo(C.start + C.regenPerSecNexus);
  });

  it('Crash −40; zwei Crashs direkt nach dem Start sind das Ende', () => {
    const c = new Collapse();
    c.crash();
    expect(c.value).toBe(C.start - C.crashPenalty);
    expect(c.swallowed).toBe(false);
    c.crash();
    expect(c.swallowed).toBe(true);
  });

  it('bei vollem Abstand übersteht man zwei Crashs knapp, drei nicht', () => {
    const c = new Collapse();
    c.value = C.max;
    c.crash();
    c.crash();
    expect(c.swallowed).toBe(false);
    c.crash();
    expect(c.swallowed).toBe(true);
  });

  it('Perfect +4, nach dem Verschlucken keine Erholung mehr', () => {
    const c = new Collapse();
    c.perfect();
    expect(c.value).toBe(C.start + C.perfectGain);
    c.value = 0;
    c.update(5);
    c.perfect();
    expect(c.value).toBe(0);
  });
});

describe('Save', () => {
  it('liefert Standardwerte bei fehlenden, kaputten oder fremden Daten', () => {
    expect(parseSave(null)).toEqual(defaultSave());
    expect(parseSave('{kaputt')).toEqual(defaultSave());
    expect(parseSave(JSON.stringify({ version: 99, bestScore: 5 }))).toEqual(defaultSave());
  });

  it('speichert Rekorde und meldet neuen Rekord', () => {
    const mem = new Map<string, string>();
    const storage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const s = new Save(storage);
    expect(s.submitRun(500, 300, 0)).toBe(true);
    expect(s.submitRun(400, 350, 0)).toBe(false);
    const again = new Save(storage);
    expect(again.data.bestScore).toBe(500);
    expect(again.data.bestDistance).toBe(350);
    expect(mem.has(SAVE_KEY)).toBe(true);
  });
});
