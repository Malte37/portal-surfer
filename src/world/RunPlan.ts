// Ablauf eines Runs: Runden aus 8 Abschnitten + Portal-Atempause. Rein rechnerisch,
// damit Spawner, Spiel und Musik dieselbe Einteilung nutzen.
import { TUNING } from '../config/tuning';

export type Phase = 'leadin' | 'intro' | 'build' | 'drop' | 'portal';

export const CHUNKS_PER_ROUND = TUNING.run.chunksPerWorld;
export const PORTAL_SLOT = CHUNKS_PER_ROUND - 1;
export const FINALE_SLOT = PORTAL_SLOT - 2;
const BEATS_PER_CHUNK = TUNING.chunk.beats;
const LEADIN_BEATS = TUNING.spawner.firstChunkBeat;

export interface ChunkRole {
  round: number;
  slot: number;
  phase: Phase;
}

export function phaseOfSlot(slot: number): Phase {
  if (slot === 0) return 'intro';
  if (slot <= 3) return 'build';
  if (slot < PORTAL_SLOT) return 'drop';
  return 'portal';
}

export function roleOf(index: number): ChunkRole {
  const round = Math.floor(index / CHUNKS_PER_ROUND);
  const slot = index % CHUNKS_PER_ROUND;
  return { round, slot, phase: phaseOfSlot(slot) };
}

/** Erlaubte Schwierigkeit für Abschnitt Nummer `index` im Run (Portal: [0, 0]). */
export function difficultyRange(index: number): [number, number] {
  const { round, slot } = roleOf(index);
  if (slot === PORTAL_SLOT) return [0, 0];
  const rows = TUNING.spawner.rounds;
  const [min, max] = rows[Math.min(round, rows.length - 1)][slot];
  return [min, max];
}

/** Beat, an dem Runde `round` beginnt. */
export function roundStartBeat(round: number): number {
  return LEADIN_BEATS + round * CHUNKS_PER_ROUND * BEATS_PER_CHUNK;
}

/** Runde zum Zeitpunkt `beat` (vor dem ersten Abschnitt: 0). */
export function roundAtBeat(beat: number): number {
  return Math.max(0, Math.floor((beat - LEADIN_BEATS) / (CHUNKS_PER_ROUND * BEATS_PER_CHUNK)));
}

/** Finale einer Runde: die zweite Hälfte des Höhepunkts (letzte zwei Abschnitte vor dem Portal). */
export function isFinale(beat: number): boolean {
  const inRound = beat - roundStartBeat(roundAtBeat(beat));
  return inRound >= FINALE_SLOT * BEATS_PER_CHUNK && inRound < PORTAL_SLOT * BEATS_PER_CHUNK;
}

export interface Section {
  round: number;
  slot: number;
  phase: Phase;
  /** Takt innerhalb des Abschnitts (0–3). */
  barInSlot: number;
  /** Takt seit Rundenbeginn (für Akkordfolge und Melodie). */
  barInRound: number;
}

/** Musik-Abschnitt für Takt `bar` seit Run-Start (4 Takte = ein Chunk). */
export function sectionAt(bar: number): Section {
  const leadBars = LEADIN_BEATS / 4;
  if (bar < leadBars) return { round: 0, slot: -1, phase: 'leadin', barInSlot: bar, barInRound: bar - leadBars };
  const k = bar - leadBars;
  const barsPerChunk = BEATS_PER_CHUNK / 4;
  const chunk = Math.floor(k / barsPerChunk);
  const round = Math.floor(chunk / CHUNKS_PER_ROUND);
  const slot = chunk % CHUNKS_PER_ROUND;
  return { round, slot, phase: phaseOfSlot(slot), barInSlot: k % barsPerChunk, barInRound: k - round * CHUNKS_PER_ROUND * barsPerChunk };
}
