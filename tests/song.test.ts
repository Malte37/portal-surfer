import { describe, it, expect } from 'vitest';
import { melodyEvents, transpose } from '../src/audio/songs/SongDef';
import { PUMPKIN_SONG } from '../src/audio/songs/pumpkin';
import { PIXEL_SONG } from '../src/audio/songs/pixel';
import { CLOCKWORK_SONG } from '../src/audio/songs/clockwork';
import { TOY_SONG } from '../src/audio/songs/toy';
import { DESERT_SONG } from '../src/audio/songs/desert';
import { JUNGLE_SONG } from '../src/audio/songs/jungle';
import { NEXUS_SONG } from '../src/audio/songs/nexus';
import { WORLDS } from '../src/world/worlds';
import { arrangementAt, nexusAt, partForRound, keyForRound } from '../src/audio/levels';
import { sectionAt, roleOf, roundAtBeat, roundStartBeat } from '../src/world/RunPlan';

describe('Song-Daten', () => {
  it('jeder Song-Teil: 8 Takte Akkorde, Basstöne, 2 Melodien à 8 Takte, 16-stufige Muster', () => {
    expect(PUMPKIN_SONG.parts.length).toBeGreaterThanOrEqual(3);
    for (const s of PUMPKIN_SONG.parts) {
      expect(s.chords).toHaveLength(8);
      expect(s.roots).toHaveLength(8);
      expect(s.leads).toHaveLength(2);
      for (const lead of s.leads) {
        expect(lead).toHaveLength(8);
        for (const bar of lead) expect(bar).toHaveLength(8);
      }
      for (const m of [s.bassA, s.bassB]) expect(m).toHaveLength(16);
      for (const k of [...s.kick, ...s.snare]) expect(k >= 0 && k < 16).toBe(true);
    }
  });

  it('Teile unterscheiden sich wirklich (Akkorde, Groove)', () => {
    const [a, b, c] = PUMPKIN_SONG.parts;
    expect(JSON.stringify(a.chords)).not.toBe(JSON.stringify(b.chords));
    expect(JSON.stringify(b.chords)).not.toBe(JSON.stringify(c.chords));
    expect(JSON.stringify(a.kick)).not.toBe(JSON.stringify(b.kick));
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
    for (const s of PUMPKIN_SONG.parts) {
      const all = [...s.chords.flat(), ...s.roots, ...s.leads.flat(2).filter((n): n is string => !!n && n !== '~')];
      for (const n of all) expect(() => transpose(n, 5)).not.toThrow();
    }
  });
});

describe('Pixel-Song', () => {
  it('3 Teile mit Strophe und Refrain, gleiches Tempo, gültige Noten', () => {
    expect(PIXEL_SONG.bpm).toBe(PUMPKIN_SONG.bpm);
    expect(PIXEL_SONG.style).toBe('chip');
    for (const song of [PIXEL_SONG, CLOCKWORK_SONG, TOY_SONG, DESERT_SONG, JUNGLE_SONG, NEXUS_SONG]) expect(song.parts).toHaveLength(3);
    for (const s of [...PIXEL_SONG.parts, ...CLOCKWORK_SONG.parts, ...TOY_SONG.parts, ...DESERT_SONG.parts, ...JUNGLE_SONG.parts, ...NEXUS_SONG.parts]) {
      expect(s.chords).toHaveLength(8);
      expect(s.leads).toHaveLength(2);
      for (const lead of s.leads) for (const bar of lead) expect(bar).toHaveLength(8);
      expect(s.verse).toBeDefined();
      const v = s.verse!;
      expect(v.chords).toHaveLength(8);
      expect(v.roots).toHaveLength(8);
      expect(v.lead).toHaveLength(8);
      for (const bar of v.lead) expect(bar).toHaveLength(8);
      const all = [...s.chords.flat(), ...s.roots, ...v.chords.flat(), ...v.roots, ...[...s.leads.flat(2), ...v.lead.flat()].filter((n): n is string => !!n && n !== '~')];
      for (const n of all) expect(() => transpose(n, 5)).not.toThrow();
    }
  });

  it('jede Welt hat einen eigenen Song', () => {
    const ids = [PUMPKIN_SONG.id, PIXEL_SONG.id, CLOCKWORK_SONG.id, TOY_SONG.id, DESERT_SONG.id, JUNGLE_SONG.id, NEXUS_SONG.id];
    for (const w of WORLDS) expect(ids).toContain(w.id);
  });
});

describe('Run-Ablauf und Arrangement', () => {
  it('Runden: 8 Abschnitte + Portal', () => {
    expect(roleOf(0)).toEqual({ round: 0, slot: 0, phase: 'intro' });
    expect(roleOf(8).phase).toBe('portal');
    expect(roleOf(9)).toEqual({ round: 1, slot: 0, phase: 'intro' });
    expect(roundAtBeat(0)).toBe(0);
    expect(roundAtBeat(roundStartBeat(2) + 1)).toBe(2);
  });

  it('Musik-Abschnitte laufen synchron zu den Chunks', () => {
    expect(sectionAt(0).phase).toBe('leadin');
    const first = sectionAt(2);
    expect(first).toMatchObject({ round: 0, slot: 0, phase: 'intro', barInSlot: 0, barInRound: 0 });
    expect(sectionAt(2 + 36).round).toBe(1);
    expect(sectionAt(2 + 32).phase).toBe('portal');
  });

  it('jede Runde eigener Song-Teil, ab Runde 4 höhere Tonart', () => {
    expect([0, 1, 2, 3, 4].map(partForRound)).toEqual([0, 1, 2, 1, 2]);
    expect(keyForRound(0)).toBe(0);
    expect(keyForRound(2)).toBe(0);
    expect(keyForRound(3)).toBeGreaterThan(0);
  });

  it('Intensität: Song ab Sekunde 0 da, Aufbau mit Riser, Höhepunkt voll, Portal als Pause', () => {
    expect(arrangementAt(0, 1).level).toBeGreaterThanOrEqual(2);
    expect(arrangementAt(2, 1).level).toBeGreaterThanOrEqual(2);
    const build = arrangementAt(2 + 12 + 3, 1); // Slot 3, letzter Takt
    expect(build.riser).toBe(true);
    expect(arrangementAt(2 + 16, 1).level).toBe(4);
    expect(arrangementAt(2 + 16, 1).crash).toBe(true);
    const portal = arrangementAt(2 + 32, 1);
    expect(portal.breakdown).toBe(true);
    expect(arrangementAt(2 + 35, 1).riser).toBe(true);
    // Kombo bringt im Aufbau eine Stufe mehr
    expect(arrangementAt(2 + 4, 4).level).toBeGreaterThan(arrangementAt(2 + 4, 1).level);
  });
});

describe('Nexus: Spannungsbogen', () => {
  const bars = Array.from({ length: 36 }, (_, i) => nexusAt(2 + i, [0, 6, 10], [8]));
  const phase = (p: number): (typeof bars)[number][] => Array.from({ length: 36 }, (_, i) => nexusAt(2 + i, [0, 6, 10], [8], p));
  const stages = (p: number): number[] => phase(p).map((b) => b.stage).filter((_, i) => i % 4 === 0);
  it('steigert sich über alle drei Phasen, ohne innerhalb einer Phase nachzulassen', () => {
    const mean = (p: number): number => stages(p).reduce((a, b) => a + b, 0) / 9;
    expect(mean(1)).toBeGreaterThan(mean(0) + 0.8);
    expect(mean(2)).toBeGreaterThan(mean(1) + 0.4);
    expect(mean(3)).toBeGreaterThan(mean(2));
    for (const p of [0, 1, 2, 3]) {
      const s = stages(p);
      expect(s[8]).toBe(6);
      for (let i = 1; i < 9; i++) expect(s[i]).toBeGreaterThanOrEqual(s[i - 1]);
    }
    for (let i = 1; i < 32; i++) expect(bars[i].level, `Takt ${i}`).toBeGreaterThanOrEqual(bars[i - 1].level);
    expect(bars[0].kick).toHaveLength(0);
    expect(bars[0].snare).toHaveLength(0);
  });
  it('vor jedem großen Einschlag wirbelt es', () => {
    for (const p of [0, 1, 2]) {
      const b = phase(p);
      expect(b[35].riser, `Phase ${p + 1}`).toBe(true);
      expect(b.some((q, i) => i > 0 && q.crash && b[i - 1].riser)).toBe(true);
    }
  });
  it('das Finale der letzten Phase ist dichter und einen Ganzton höher als der Kampf', () => {
    const hits = (b: (typeof bars)[number]): number => b.kick.length + b.snare.length + b.ghost.length;
    const b = phase(2);
    expect(hits(b[24])).toBeGreaterThan(hits(b[4]) * 1.5);
    expect(b[24].lift).toBe(2);
    expect(b[4].lift).toBe(0);
  });
});
