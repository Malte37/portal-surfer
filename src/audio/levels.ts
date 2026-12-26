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
      // Auftakt: Song ist ab der ersten Sekunde voll da
      a.level = 3;
      a.crash = bar === 0;
      break;
    case 'intro':
      a.level = 2;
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

/**
 * Bosskampf-Dramaturgie im Nexus – eigener Bogen über die 36 Takte einer Runde:
 * 0 Erwachen (nur Herzschlag, Chor, Harfe) · 1 Puls · 2 Marsch · 3 Anlauf · 4 Kampf · 5 Finale (Höhepunkt) · 6 Nachhall
 */
export interface NexusStage {
  stage: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  level: number;
  /** Finale: alles rückt einen Ganzton höher. */
  lift: number;
  /** Wirbel, danach zwei Sechzehntel Stille – dann knallt es. */
  riser: boolean;
  crash: boolean;
  kick: readonly number[];
  snare: readonly number[];
  /** Leise Zwischenschläge der Snare. */
  ghost: readonly number[];
}

const NONE: readonly number[] = [];
const N_KICK = [NONE, [0, 8], null, [0, 4, 8, 12], null, [0, 3, 4, 8, 11, 12, 14], NONE] as const;
const N_SNARE = [NONE, NONE, [8], [4, 12], null, [4, 12], NONE] as const;
const N_GHOST = [2, 7, 10, 15] as const;
const N_ROLL = [NONE, [14], [8, 10, 14, 15], NONE] as const;
const N_LEVEL = [1, 2, 3, 3, 4, 4, 2] as const;

export function nexusAt(bar: number, kick: readonly number[], snare: readonly number[]): NexusStage {
  const s = sectionAt(bar);
  const stage = s.phase === 'portal' ? 6 : s.phase === 'drop' ? (s.barInRound < 24 ? 4 : 5) : (Math.max(0, s.slot) as 0 | 1 | 2 | 3);
  return {
    stage,
    level: N_LEVEL[stage],
    lift: stage === 5 ? 2 : 0,
    riser: s.barInRound === 15 || s.barInRound === 23 || s.barInRound === 35,
    // Kampf: ein Schlag zu Beginn. Finale: alle zwei Takte
    crash: s.barInRound === 16 || (stage === 5 && s.barInSlot % 2 === 0) || s.barInRound === 32,
    kick: N_KICK[stage] ?? kick,
    snare: N_SNARE[stage] ?? snare,
    ghost: stage === 5 ? N_GHOST : stage === 3 ? N_ROLL[s.barInSlot] : NONE,
  };
}
