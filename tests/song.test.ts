import { describe, it, expect } from 'vitest';
import { melodyEvents, transpose } from '../src/audio/songs/SongDef';
import { PUMPKIN_SONG } from '../src/audio/songs/pumpkin';
import { LEVEL_FOR } from '../src/audio/levels';

describe('Song-Daten', () => {
  it('8 Takte Akkorde, Basstöne, je 8 Achtel pro Melodietakt, 16-stufige Muster', () => {
    const s = PUMPKIN_SONG;
    expect(s.chords).toHaveLength(8);
    expect(s.roots).toHaveLength(8);
    for (const lead of s.leads) {
      expect(lead).toHaveLength(8);
      for (const bar of lead) expect(bar).toHaveLength(8);
    }
    expect(s.bassA).toHaveLength(16);
    expect(s.bassB).toHaveLength(16);
  });

  it('Melodie-Ereignisse: Haltebögen werden zu längeren Noten', () => {
    const ev = melodyEvents([['A4', '~', 'D5', null, 'F5', '~', '~', '~']]);
    expect(ev).toEqual([
      { step: 0, note: 'A4', len: 4 },
      { step: 4, note: 'D5', len: 2 },
      { step: 8, note: 'F5', len: 8 },
    ]);
  });

  it('transponiert Noten', () => {
    expect(transpose('D2', 12)).toBe('D3');
    expect(transpose('A1', 7)).toBe('E2');
    expect(transpose('Bb1', 12)).toBe('Bb2');
    expect(transpose('C#3', -1)).toBe('C3');
  });

  it('alle Noten sind gültig', () => {
    const s = PUMPKIN_SONG;
    const all = [...s.chords.flat(), ...s.roots, ...s.leads.flat(2).filter((n): n is string => !!n && n !== '~')];
    for (const n of all) expect(() => transpose(n, 0)).not.toThrow();
  });

  it('Intensitäts-Stufen steigen mit Zeit und Kombo', () => {
    expect(LEVEL_FOR(0, 1)).toBe(0);
    expect(LEVEL_FOR(2, 1)).toBe(1);
    expect(LEVEL_FOR(40, 1)).toBe(4);
    expect(LEVEL_FOR(5, 4)).toBe(4);
  });
});
