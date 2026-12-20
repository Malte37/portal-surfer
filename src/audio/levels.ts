// Arrangement: welcher Song-Teil, welche Tonart, wie dicht – abhängig vom Abschnitt im Run.
// Stufen: 0 Kick + Pad · 1 + Bass + Hats · 2 + Snare + Stabs · 3 + Arpeggio · 4 + Melodie
import { sectionAt, type Phase } from '../world/RunPlan';

export interface Arrangement {
  round: number;
  part: number;
  /** Transposition in Halbtönen (ab Runde 4 höher). */
  key: number;
  level: number;
  phase: Phase;
  /** Takt in der 8-taktigen Akkordfolge. */
  chordBar: number;
  /** Welche der zwei Melodien. */
  lead: number;
  /** Letzter Takt vor einem Höhepunkt/Rundenwechsel: Riser + Snare-Wirbel. */
  riser: boolean;
  /** Becken auf der Eins dieses Takts. */
  crash: boolean;
  /** Portal-Atempause: Schlagzeug raus, Filter zu. */
  breakdown: boolean;
}

const KEYS = [2, 3, 5];

export function partForRound(round: number): number {
  return round === 0 ? 0 : round % 2 === 1 ? 1 : 2;
}

export function keyForRound(round: number): number {
  return round < 3 ? 0 : KEYS[(round - 3) % KEYS.length];
}

export function arrangementAt(bar: number, combo: number): Arrangement {
  const s = sectionAt(bar);
  const chordBar = ((s.barInRound % 8) + 8) % 8;
  const a: Arrangement = {
    round: Math.max(0, s.round),
    part: partForRound(s.round),
    key: keyForRound(s.round),
    level: 0,
    phase: s.phase,
    chordBar,
    lead: 0,
    riser: false,
    crash: false,
    breakdown: false,
  };
  const comboBonus = combo >= 4 ? 1 : 0;
  switch (s.phase) {
    case 'leadin':
      a.level = 0;
      break;
    case 'intro':
      // Neue Runde startet direkt mit Groove, Runde 1 langsamer
      a.level = s.round === 0 ? (s.barInSlot < 2 ? 1 : 2) : 2;
      a.crash = s.round > 0 && s.barInSlot === 0;
      break;
    case 'build':
      a.level = Math.min(4, (s.slot === 1 ? 2 : 3) + comboBonus);
      a.riser = s.slot === 3 && s.barInSlot === 3;
      break;
    case 'drop':
      a.level = 4;
      a.lead = Math.floor((s.barInRound - 16) / 8) % 2;
      a.crash = s.barInSlot === 0 && (s.slot === 4 || s.slot === 6);
      break;
    case 'portal':
      a.level = 2;
      a.breakdown = true;
      a.riser = s.barInSlot === 3;
      break;
  }
  return a;
}
