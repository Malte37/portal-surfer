// Chunk-Format, Prüfung des Formats und Fairness-Simulation (TECH.md → Fairness-Prüfung).
import { TUNING } from '../config/tuning';
import type { DimTag } from './Collision';

export type ChunkItemType = 'low' | 'wall' | 'gap' | 'riftwall' | 'mover' | 'tentacle' | 'wagon' | 'ramp' | 'rail' | 'ring' | 'power' | 'portal' | 'wallride' | 'gear' | 'marble' | 'seesaw' | 'trap' | 'claw' | 'long' | 'dancer' | 'sweep' | 'laser' | 'cut' | 'wave' | 'meteor' | 'strike' | 'shard';
/** Bonus-Elemente: keine Gefahr, zählen nicht als Hindernis-Ereignis. */
export const BONUS_TYPES: readonly ChunkItemType[] = ['ramp', 'rail', 'ring', 'power', 'portal', 'wallride', 'shard', 'strike'];

export interface ChunkItem {
  beat: number;
  type: ChunkItemType;
  dim: DimTag;
  /** Spuren 0–2; fehlt bei riftwall. Beim mover: Startspur(en). Beim gear: die offene Spur. Beim marble: die Landespur. Beim seesaw: die Spur des tiefen Endes (0 oder 2). Beim trap: die Spur mit den niedrigen Stacheln (dort springen). Beim claw: die freie Spur. Beim dancer: die Spur, in der er stehen bleibt. Beim sweep/cut: die Seite, von der Arm/Strahl kommt (0 oder 2). Beim laser/meteor: die gesperrten Spuren. Beim strike: die Spur des Konter-Tors. */
  lanes?: number[];
  /** gap/rail/wagon/laser: Länge in Beats. */
  length?: number;
  /** ring: hoch in der Luft (nur mit Sprung erreichbar). */
  high?: boolean;
  /** shard: Höhe über der Straße (m), z. B. im Sprungbogen. */
  height?: number;
  /** ring: über einer Rail (Höhe der Rail kommt dazu). */
  onRail?: boolean;
  /** ring: an der Seitenwand (nur beim Wandfahren erreichbar). */
  wall?: boolean;
  /** wagon: Auffahrrampe vorne (sonst massive Front). ring/power: auf dem Waggondach. */
  ramp?: boolean;
  deck?: boolean;
  /** mover: Zielspur(en). */
  to?: number[];
  /** mover: Beat, an dem er die Spur wechselt (vor `beat`). */
  moveBeat?: number;
  /** riftwall, nur Bosskampf Phase 3: rast als Schlund (Geisterkopf des Endgegners) heran statt als Portal zu stehen. Regeln wie Riss-Wand. */
  maw?: boolean;
}

export interface ChunkDef {
  id: string;
  world: string;
  difficulty: number;
  /** Nur Nexus: Phase des Bosskampfs (1–3), in der dieser Abschnitt vorkommt. */
  phase?: number;
  beats: number;
  items: ChunkItem[];
}

const TYPES: readonly ChunkItemType[] = ['low', 'wall', 'gap', 'riftwall', 'mover', 'tentacle', 'wagon', 'ramp', 'rail', 'ring', 'power', 'portal', 'wallride', 'gear', 'marble', 'seesaw', 'trap', 'claw', 'long', 'dancer', 'sweep', 'laser', 'cut', 'wave', 'meteor', 'strike', 'shard'];
/** Mindestabstand (Beats) zwischen zwei Hindernis-Ereignissen je Schwierigkeit – Zeit zum Vorausschauen. */
export const MIN_GAP_BEATS: Record<number, number> = { 1: 2, 2: 1.5, 3: 1.5, 4: 1, 5: 1 };
/**
 * Nach einer Riss-Wand (erzwungener Dimensionswechsel) Zeit zum Durchatmen: so viele Beats keine Gefahr,
 * die in der neuen Dimension gilt. Gleichzeitig mit der Riss-Wand nur ab Schwierigkeit 4.
 */
export const RIFT_CLEAR_BEATS: Record<number, number> = { 1: 2.5, 2: 2, 3: 2, 4: 1.5, 5: 1.5 };
/** Mover muss so viele Beats vor dem Aufprall die Spur wechseln. */
export const MOVER_LEAD_BEATS = 1.5;
/** Lücken bis zu dieser Länge (Beats) sind springbar. */
export const JUMPABLE_GAP_BEATS = 1;

/** Beat, an dem ein Hindernis vorbei ist (Lücken und lange Hindernisse dauern). */
const endBeat = (it: ChunkItem): number => it.beat + (it.type === 'gap' || it.type === 'laser' ? (it.length ?? 0) : it.type === 'long' ? TUNING.obstacles.longBeats : 0);

const isHalf = (n: number): boolean => Number.isFinite(n) && Math.abs(n * 2 - Math.round(n * 2)) < 1e-9;
const validLanes = (l: unknown): l is number[] =>
  Array.isArray(l) && l.length > 0 && l.length <= 3 && l.every((x) => x === 0 || x === 1 || x === 2) && new Set(l).size === l.length;

/** Formatfehler (leer = gültig). */
export function validateChunk(c: ChunkDef): string[] {
  const e: string[] = [];
  if (!c.id) e.push('id fehlt');
  if (c.beats !== 16) e.push('beats muss 16 sein');
  if (!(c.difficulty >= 1 && c.difficulty <= 5 && Number.isInteger(c.difficulty))) e.push('difficulty 1–5');
  if (!Array.isArray(c.items)) return [...e, 'items fehlt'];
  c.items.forEach((it, i) => {
    const p = `item ${i} (${it.type}@${it.beat})`;
    if (!TYPES.includes(it.type)) e.push(`${p}: unbekannter Typ`);
    if (!isHalf(it.beat) || it.beat < 0 || it.beat >= c.beats) e.push(`${p}: beat ungültig`);
    if (it.beat < 2) e.push(`${p}: Beat 0–1 muss frei sein`);
    if (it.dim !== 'A' && it.dim !== 'B' && it.dim !== 'both') e.push(`${p}: dim ungültig`);
    if (it.type === 'portal') {
      if (!c.id.endsWith('_portal')) e.push(`${p}: Portal nur im Portal-Chunk`);
    } else if (it.type === 'riftwall') {
      if (it.lanes) e.push(`${p}: riftwall hat keine lanes`);
      if (it.dim === 'both') e.push(`${p}: riftwall braucht A oder B`);
      if (it.maw && c.phase !== 3) e.push(`${p}: Schlund nur in Phase 3 des Bosskampfs`);
    } else if (!validLanes(it.lanes)) e.push(`${p}: lanes ungültig`);
    if (it.type === 'gap') {
      const L = it.length ?? 0;
      if (!isHalf(L) || L < 0.5 || L > 3) e.push(`${p}: length 0,5–3`);
      if (it.beat + L > c.beats) e.push(`${p}: Lücke ragt über das Chunk-Ende`);
    }
    if (it.type === 'rail') {
      const L = it.length ?? 0;
      if (!isHalf(L) || L < 1 || L > 8) e.push(`${p}: rail length 1–8`);
      if (it.beat + L > c.beats) e.push(`${p}: Rail ragt über das Chunk-Ende`);
    }
    if (it.type === 'wagon') {
      const L = it.length ?? 0;
      if (!isHalf(L) || L < 2 || L > 10) e.push(`${p}: wagon length 2–10`);
      if (it.beat + L > c.beats) e.push(`${p}: Waggon ragt über das Chunk-Ende`);
      if (it.dim !== 'both') e.push(`${p}: Waggon gibt es in beiden Dimensionen`);
      // Unter/auf dem Waggon keine anderen Hindernisse (außer Riss-Wand)
      for (const o of c.items) {
        if (o === it || BONUS_TYPES.includes(o.type) || o.type === 'riftwall' || o.type === 'wagon') continue;
        if (!o.lanes?.some((l) => it.lanes?.includes(l))) continue;
        const end = endBeat(o);
        if (end > it.beat - 0.5 && o.beat < it.beat + L) e.push(`${p}: Hindernis ${o.type}@${o.beat} kollidiert mit dem Waggon`);
      }
    }
    if (it.type === 'wallride') {
      const L = it.length ?? 0;
      if (!isHalf(L) || L < 2 || L > 8) e.push(`${p}: wallride length 2–8`);
      if (it.beat + L > c.beats) e.push(`${p}: Seitenwand ragt über das Chunk-Ende`);
      if (it.lanes?.length !== 1 || it.lanes[0] === 1) e.push(`${p}: Seitenwand nur links (0) oder rechts (2)`);
    }
    if (it.type === 'gear') {
      if (it.lanes?.length !== 1) e.push(`${p}: Zahnrad hat genau eine offene Spur`);
      // Riesenrad: nicht auf Waggondächern oder an der Seitenwand vorbei
      for (const o of c.items) {
        if (o.type !== 'wagon' && o.type !== 'wallride') continue;
        if (it.beat > o.beat - 1 && it.beat < o.beat + (o.length ?? 0) + 0.5) e.push(`${p}: Zahnrad kollidiert mit ${o.type}@${o.beat}`);
      }
    }
    if (it.type === 'marble') {
      if (it.lanes?.length !== 1) e.push(`${p}: Flummi landet in genau einer Spur`);
      // Springt über alle Spuren: nicht neben Waggons oder an der Seitenwand
      for (const o of c.items) {
        if (o.type !== 'wagon' && o.type !== 'wallride') continue;
        if (it.beat > o.beat - 1 && it.beat < o.beat + (o.length ?? 0) + 0.5) e.push(`${p}: Flummi kollidiert mit ${o.type}@${o.beat}`);
      }
    }
    if (it.type === 'seesaw') {
      if (it.lanes?.length !== 1 || it.lanes[0] === 1) e.push(`${p}: Wippe: tiefes Ende links (0) oder rechts (2)`);
      // Breite Platte über allen Spuren: nicht neben Waggons, Rails oder an der Seitenwand
      for (const o of c.items) {
        if (o.type !== 'wagon' && o.type !== 'wallride' && o.type !== 'rail') continue;
        if (it.beat > o.beat - 1 && it.beat < o.beat + (o.length ?? 0) + 0.5) e.push(`${p}: Wippe kollidiert mit ${o.type}@${o.beat}`);
      }
    }
    if (it.type === 'trap') {
      if (it.lanes?.length !== 1) e.push(`${p}: Stachelfalle hat genau eine Sprung-Spur`);
      // Platte über allen Spuren: nicht neben Waggons, Rails oder an der Seitenwand
      for (const o of c.items) {
        if (o.type !== 'wagon' && o.type !== 'wallride' && o.type !== 'rail') continue;
        if (it.beat > o.beat - 1 && it.beat < o.beat + (o.length ?? 0) + 0.5) e.push(`${p}: Stachelfalle kollidiert mit ${o.type}@${o.beat}`);
      }
    }
    if (it.type === 'claw') {
      if (it.lanes?.length !== 1) e.push(`${p}: Krallenschlag hat genau eine freie Spur`);
      if (it.dim !== 'both') e.push(`${p}: Krallenschlag gibt es in beiden Dimensionen`);
      // Krallen über allen Spuren: nicht neben Waggons, Rails oder an der Seitenwand
      for (const o of c.items) {
        if (o.type !== 'wagon' && o.type !== 'wallride' && o.type !== 'rail') continue;
        if (it.beat > o.beat - 1 && it.beat < o.beat + (o.length ?? 0) + 0.5) e.push(`${p}: Krallenschlag kollidiert mit ${o.type}@${o.beat}`);
      }
    }
    if (it.type === 'long') {
      if (it.beat + TUNING.obstacles.longBeats > c.beats) e.push(`${p}: langes Hindernis ragt über das Chunk-Ende`);
      if ((it.lanes?.length ?? 0) > 2) e.push(`${p}: langes Hindernis lässt mindestens eine Spur frei`);
    }
    if (it.type === 'dancer') {
      if (it.lanes?.length !== 1) e.push(`${p}: Tänzer bleibt in genau einer Spur stehen`);
      // Hüpft vorher über alle Spuren: nicht durch Waggons, Rails oder andere Hindernisse kurz davor
      for (const o of c.items) {
        if (o.type !== 'wagon' && o.type !== 'wallride' && o.type !== 'rail') continue;
        if (it.beat > o.beat - 1 && it.beat < o.beat + (o.length ?? 0) + 0.5) e.push(`${p}: Tänzer kollidiert mit ${o.type}@${o.beat}`);
      }
    }
    if (it.type === 'sweep') {
      if (it.lanes?.length !== 1 || it.lanes[0] === 1) e.push(`${p}: Armschwung kommt von links (0) oder rechts (2)`);
      if (it.dim !== 'both') e.push(`${p}: Armschwung gibt es in beiden Dimensionen`);
      for (const o of c.items) {
        if (o.type !== 'wagon' && o.type !== 'wallride' && o.type !== 'rail') continue;
        if (it.beat > o.beat - 1 && it.beat < o.beat + (o.length ?? 0) + 0.5) e.push(`${p}: Armschwung kollidiert mit ${o.type}@${o.beat}`);
      }
    }
    if (it.type === 'laser') {
      const L = it.length ?? 0;
      if (!isHalf(L) || L < 0.5 || L > 4) e.push(`${p}: laser length 0,5–4`);
      if (it.beat + L > c.beats) e.push(`${p}: Augenstrahl ragt über das Chunk-Ende`);
      if ((it.lanes?.length ?? 0) > 2) e.push(`${p}: Augenstrahl lässt mindestens eine Spur frei`);
    }
    if (it.type === 'meteor' && (it.lanes?.length ?? 0) > 2) e.push(`${p}: Meteore lassen mindestens eine Spur frei`);
    if (it.type === 'cut' && (it.lanes?.length !== 1 || it.lanes[0] === 1)) e.push(`${p}: Feuerlinie kommt von links (0) oder rechts (2)`);
    if (it.type === 'wave' && it.lanes?.length !== 3) e.push(`${p}: Schockwelle geht über alle Spuren`);
    if (it.type === 'laser' || it.type === 'cut' || it.type === 'wave' || it.type === 'meteor' || it.type === 'strike') {
      if (it.dim !== 'both') e.push(`${p}: gibt es in beiden Dimensionen`);
      if (c.items.some((o) => o.type === 'wagon' || o.type === 'wallride' || o.type === 'rail')) e.push(`${p}: nicht mit Waggon, Rail oder Seitenwand`);
    }
    if (it.type === 'ring' && it.wall && (it.lanes?.[0] === 1 || it.high || it.onRail || it.deck)) e.push(`${p}: Wand-Ring nur links/rechts, ohne high/onRail/deck`);
    if ((it.type === 'rail' || it.type === 'ring' || it.type === 'tentacle' || it.type === 'power' || it.type === 'shard' || it.type === 'strike') && it.lanes?.length !== 1) e.push(`${p}: genau eine Spur`);
    if (it.type === 'ramp' && it.beat < 3) e.push(`${p}: Rampe frühestens ab Beat 3 (Anlauf)`);
    if (it.type === 'mover') {
      if (it.lanes?.length !== 1) e.push(`${p}: mover hat genau eine Spur`);
      if (!validLanes(it.to) || it.to.length !== 1 || Math.abs(it.to[0] - (it.lanes?.[0] ?? 9)) !== 1) e.push(`${p}: to = Nachbarspur`);
      const mb = it.moveBeat ?? -1;
      if (!isHalf(mb) || mb < 0 || it.beat - mb < MOVER_LEAD_BEATS) e.push(`${p}: moveBeat ≥ ${MOVER_LEAD_BEATS} Beats vor beat`);
    }
  });
  return e;
}

// ---------- Fairness-Simulation ----------

const STEPS_PER_BEAT = 2; // Halb-Beat-Schritte (0,2 s bei 150 BPM)
const JUMP_STEPS = 3; // 0,6 s in der Luft (konservativ, echt 0,7 s)
const SHIFT_GAP_STEPS = 2; // Dimensionssprünge mind. 0,4 s auseinander (konservativ, echt 0,25 s)
const RAMP_STEPS = 5; // großer Sprung: 1,0 s in der Luft (konservativ, echt ~1,3 s)
const DROP_STEPS = 2; // vom Waggondach fallen: 0,4 s in der Luft

interface SimState {
  lane: number;
  dim: 0 | 1; // 0 = A, 1 = B
  air: number; // verbleibende Luft-Schritte
  big: 0 | 1; // Rampensprung: überfliegt auch lange Lücken
  rail: 0 | 1; // grindet auf einer (hohen) Rail – sicher über Lücken und niedrigen Hindernissen
  deck: 0 | 1; // oben auf einem Waggon (oder in der Luft darüber)
  wall: 0 | 1; // fährt an der Seitenwand (links in Spur 0, rechts in Spur 2) – nur die Riss-Wand zählt
  sinceShift: number;
}

const inDimTag = (tag: DimTag, d: 0 | 1): boolean => tag === 'both' || (tag === 'A' ? d === 0 : d === 1);

/** Ist (Spur, Dimension, Luft) am Zeitpunkt `beat` blockiert? */
export function blockedAt(c: ChunkDef, lane: number, d: 0 | 1, airborne: boolean, beat: number, bigAir = false, onRail = false): boolean {
  for (const it of c.items) {
    if (!inDimTag(it.dim, d)) continue;
    if (BONUS_TYPES.includes(it.type) || it.type === 'wagon') continue;
    if (onRail && (it.type === 'gap' || it.type === 'low' || it.type === 'tentacle' || it.type === 'sweep')) continue;
    if (it.type === 'gap') {
      const L = it.length ?? 0;
      if (beat < it.beat - 1e-9 || beat >= it.beat + L - 1e-9) continue;
      if (!it.lanes!.includes(lane)) continue;
      if (!airborne || (L > JUMPABLE_GAP_BEATS && !bigAir)) return true;
      continue;
    }
    // Langes Hindernis: Spur bleibt über seine ganze Länge zu
    if (it.type === 'long') {
      if (beat > it.beat - 0.25 && beat < it.beat + TUNING.obstacles.longBeats + 0.25 && it.lanes!.includes(lane)) return true;
      continue;
    }
    // Augenstrahl: brennt so lange, wie er angegeben ist – kein Drüberspringen
    if (it.type === 'laser') {
      if (beat > it.beat - 0.25 && beat < it.beat + (it.length ?? 0) + 0.25 && it.lanes!.includes(lane)) return true;
      continue;
    }
    if (Math.abs(beat - it.beat) > 0.25 - 1e-9) continue;
    // Armschwung, Feuerlinie, Schockwelle: liegen über allen Spuren – springen
    if (it.type === 'sweep' || it.type === 'cut' || it.type === 'wave') {
      if (!airborne) return true;
      continue;
    }
    // Zahnrad, Krallenschlag: alle Spuren außer der Öffnung zu – egal wie hoch man ist
    if (it.type === 'gear' || it.type === 'claw') {
      if (!it.lanes!.includes(lane)) return true;
      continue;
    }
    // Wippe: Mitte immer zu, tiefes Ende nur am Boden, hohes Ende frei
    if (it.type === 'seesaw') {
      if (lane === 1) return true;
      if (lane === it.lanes![0] && !airborne) return true;
      continue;
    }
    // Stachelfalle: nur in der Sprung-Spur und nur in der Luft
    if (it.type === 'trap') {
      if (!it.lanes!.includes(lane) || !airborne) return true;
      continue;
    }
    const lanes = it.type === 'riftwall' ? [0, 1, 2] : it.type === 'mover' ? it.to! : it.lanes!;
    if (!lanes.includes(lane)) continue;
    if ((it.type === 'low' || it.type === 'tentacle') && airborne) continue;
    return true;
  }
  return false;
}

/** Schickt eine Rampe in (Spur, Dimension) zum Zeitpunkt beat in die Luft? */
function rampAt(c: ChunkDef, lane: number, d: 0 | 1, beat: number): boolean {
  for (const it of c.items) {
    if (it.type === 'ramp' && inDimTag(it.dim, d) && Math.abs(beat - it.beat) < 1e-9 && it.lanes!.includes(lane)) return true;
  }
  return false;
}

/** Liegt in (Spur, Dimension) zum Zeitpunkt beat eine Rail? */
function railAt(c: ChunkDef, lane: number, d: 0 | 1, beat: number): boolean {
  for (const it of c.items) {
    if (it.type !== 'rail' || !inDimTag(it.dim, d) || !it.lanes!.includes(lane)) continue;
    if (beat >= it.beat - 1e-9 && beat < it.beat + (it.length ?? 0) - 1e-9) return true;
  }
  return false;
}

/** Waggon in dieser Spur zum Zeitpunkt beat (gibt es immer in beiden Dimensionen). */
function wagonAt(c: ChunkDef, lane: number, beat: number): ChunkItem | null {
  for (const it of c.items) {
    if (it.type !== 'wagon' || !it.lanes!.includes(lane)) continue;
    if (beat >= it.beat - 1e-9 && beat < it.beat + (it.length ?? 0) - 1e-9) return it;
  }
  return null;
}

/** Seitenwand neben dieser Spur (in dieser Dimension) zum Zeitpunkt beat? */
function wallAt(c: ChunkDef, lane: number, d: 0 | 1, beat: number): boolean {
  for (const it of c.items) {
    if (it.type !== 'wallride' || !inDimTag(it.dim, d) || !it.lanes!.includes(lane)) continue;
    if (beat >= it.beat - 1e-9 && beat < it.beat + (it.length ?? 0) - 1e-9) return true;
  }
  return false;
}

/** Oben auf dem Dach zählt nur die Riss-Wand (geht bis in den Himmel). */
function riftAt(c: ChunkDef, d: 0 | 1, beat: number): boolean {
  for (const it of c.items) if (it.type === 'riftwall' && inDimTag(it.dim, d) && Math.abs(beat - it.beat) <= 0.25 - 1e-9) return true;
  return false;
}

/**
 * Waggon-Regel für einen Schritt: neue Höhenebene oder null (= gegen den Waggon gekracht).
 * Oben bleibt man, solange in der Spur ein Waggon ist; danach fällt man runter.
 * Rauf kommt man nur über die Rampe vorne (am Boden, ohne Spurwechsel genau am Anfang).
 */
function wagonStep(c: ChunkDef, prevDeck: 0 | 1, lane: number, sameLane: boolean, air: number, beat: number): { deck: 0 | 1; air: number } | null {
  const w = wagonAt(c, lane, beat);
  if (prevDeck) return w ? { deck: 1, air } : { deck: 0, air: Math.max(air, DROP_STEPS) };
  if (!w) return { deck: 0, air };
  if (air === 0 && w.ramp && sameLane && Math.abs(beat - w.beat) < 1e-9) return { deck: 1, air: 0 };
  return null;
}

type Move = 'stay' | 'lane' | 'jump' | 'wall' | 'shift';

const stateKey = (s: SimState): number => ((((((s.lane * 2 + s.dim) * 8 + s.air) * 2 + s.big) * 2 + s.rail) * 2 + s.deck) * 2 + s.wall) * 3 + Math.min(s.sinceShift, 2);

/** Alle kollisionsfreien Folgezustände nach einem Halb-Beat (Schritt k → k + 1). */
function expand(c: ChunkDef, s: SimState, k: number, visit: (n: SimState, move: Move) => void): void {
  const beat = (k + 1) / STEPS_PER_BEAT;
  // Höchstens eine Aktion pro Halb-Beat (realistische Reaktion)
  const options: [SimState, Move][] = [[{ ...s }, 'stay']];
  if (s.wall) {
    // An der Wand: abspringen (landet konservativ sofort in der Randspur) oder Dimension wechseln
    options.push([{ ...s, wall: 0, air: 0 }, 'wall']);
  } else {
    if (s.lane > 0) options.push([{ ...s, lane: s.lane - 1 }, 'lane']);
    if (s.lane < 2) options.push([{ ...s, lane: s.lane + 1 }, 'lane']);
    if (s.air === 0) options.push([{ ...s, air: JUMP_STEPS + 1, big: 0, rail: 0 }, 'jump']);
    // Von der Randspur nach außen wischen: an die Wand (auch aus der Luft)
    if (s.lane !== 1 && !s.deck && wallAt(c, s.lane, s.dim, k / STEPS_PER_BEAT)) options.push([{ ...s, wall: 1, air: 0, big: 0, rail: 0 }, 'wall']);
  }
  if (s.sinceShift >= SHIFT_GAP_STEPS) options.push([{ ...s, dim: s.dim === 0 ? 1 : 0, sinceShift: 0 }, 'shift']);
  for (const [o, move] of options) {
    const air = Math.max(0, o.air - 1);
    const n: SimState = { lane: o.lane, dim: o.dim, air, big: air > 0 ? o.big : 0, rail: 0, deck: 0, wall: 0, sinceShift: Math.min(o.sinceShift + 1, 2) };
    // Seitenwand: sicher vor allem außer der Riss-Wand; endet sie (oder fehlt in der Dimension), fällt man in die Randspur
    if (o.wall && wallAt(c, n.lane, n.dim, beat)) {
      if (riftAt(c, n.dim, beat)) continue;
      n.wall = 1;
      visit(n, move);
      continue;
    }
    // Waggons: zweite Ebene
    const ws = wagonStep(c, s.deck, n.lane, n.lane === s.lane, n.air, beat);
    if (!ws) continue;
    n.deck = ws.deck;
    n.air = ws.air;
    if (n.deck) {
      if (riftAt(c, n.dim, beat)) continue;
      visit(n, move);
      continue;
    }
    // Rail: nur durch Landung draufkommen (oder drauf bleiben: gleiche Spur, gleiche Dimension)
    if (n.air === 0 && railAt(c, n.lane, n.dim, beat)) {
      const landed = o.air > 0;
      const stayed = s.rail === 1 && o.lane === s.lane && o.air === 0;
      if (landed || stayed) n.rail = 1;
    }
    // Rampe am Boden: automatisch großer Sprung
    if (n.air === 0 && rampAt(c, n.lane, n.dim, beat)) {
      n.air = RAMP_STEPS;
      n.big = 1;
    }
    // Rail ist massiv: wer am Boden dagegen fährt, crasht – man muss draufspringen
    if (n.air === 0 && n.rail === 0 && railAt(c, n.lane, n.dim, beat)) continue;
    if (blockedAt(c, n.lane, n.dim, n.air > 0, beat, n.big === 1, n.rail === 1)) continue;
    visit(n, move);
  }
}

/** Gibt es von diesem Startzustand einen kollisionsfreien Weg durch den Chunk? */
function solvableFrom(c: ChunkDef, lane: number, dim: 0 | 1, gates: readonly ChunkItem[] = []): boolean {
  const total = c.beats * STEPS_PER_BEAT;
  let cur = new Map<number, SimState>([[0, { lane, dim, air: 0, big: 0, rail: 0, deck: 0, wall: 0, sinceShift: 2 }]]);
  for (let k = 0; k < total; k++) {
    const next = new Map<number, SimState>();
    const beat = (k + 1) / STEPS_PER_BEAT;
    for (const s of cur.values()) {
      expand(c, s, k, (n) => {
        for (const g of gates) if (Math.abs(g.beat - beat) < 1e-9 && !g.lanes!.includes(n.lane)) return;
        next.set(stateKey(n), n);
      });
    }
    if (next.size === 0) return false;
    cur = next;
  }
  return true;
}

/** Konter-Tore: Kommt man von jedem Start aus durch ALLE Tore des Abschnitts, ohne zu crashen? (leer = ja) */
export function checkStrikes(c: ChunkDef): string[] {
  const gates = c.items.filter((it) => it.type === 'strike');
  const e: string[] = [];
  for (let lane = 0; lane < 3; lane++) {
    for (const d of [0, 1] as const) if (!solvableFrom(c, lane, d, gates)) e.push(`nicht alle Konter-Tore erreichbar ab Spur ${lane}, Dimension ${d === 0 ? 'A' : 'B'}`);
  }
  return e;
}

// ---------- Splitter-Spur: der bequemste sichere Weg ----------

/** Ein Splitter: Takt im Abschnitt, Spur, Höhe über der Straße (m), auf dem Waggondach? */
export interface RouteShard {
  beat: number;
  lane: number;
  height: number;
  deck: boolean;
}
export interface Route {
  shards: RouteShard[];
  /** Zustand am Ende (Start für den nächsten Abschnitt). */
  lane: number;
  dim: 0 | 1;
}

interface Node {
  s: SimState;
  cost: number;
  prev: Node | null;
  /** Schritt, in dem der laufende Sprung begann (−1 = am Boden). */
  jumpAt: number;
}

/** So lange (Beats) vor einem Hindernis soll man schon in der richtigen Spur sein. */
const EARLY = 1.5;

/**
 * Bequemster Weg durch den Abschnitt (wenige und frühe Aktionen) und die Splitter darauf.
 * Die Spur ist ein Wegweiser: Sie liegt nie dort, wo in einer der beiden Dimensionen gleich ein Hindernis kommt.
 */
export function shardRoute(c: ChunkDef, lane: number, dim: 0 | 1): Route {
  const job = routeJob(c, lane, dim);
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}

/** Dieselbe Rechnung in kleinen Häppchen (< 1 ms), damit im Spiel kein Bild hängen bleibt. */
export function* routeJob(c: ChunkDef, lane: number, dim: 0 | 1): Generator<void, Route> {
  const total = c.beats * STEPS_PER_BEAT;
  let cur = new Map<number, Node>([[0, { s: { lane, dim, air: 0, big: 0, rail: 0, deck: 0, wall: 0, sinceShift: 2 }, cost: 0, prev: null, jumpAt: -1 }]]);
  const soon = (l: number, d: 0 | 1, beat: number, air: boolean): boolean => {
    for (let b = beat; b <= beat + EARLY + 1e-9; b += 0.5) if (blockedAt(c, l, d, air, b)) return true;
    return false;
  };
  for (let k = 0; k < total; k++) {
    if (k % 6 === 5) yield;
    const next = new Map<number, Node>();
    const beat = k / STEPS_PER_BEAT;
    for (const node of cur.values()) {
      const s = node.s;
      expand(c, s, k, (n, move) => {
        let cost = node.cost + n.rail * 3 + n.wall * 3 + n.deck * 0.15 + (move === 'wall' ? 3 : 0);
        if (move === 'lane') cost += 1 + (soon(s.lane, s.dim, beat + 0.5, s.air > 0) ? 0.8 : 0) + (s.air > 0 ? 0.5 : 0);
        else if (move === 'jump') cost += 1.4;
        else if (move === 'shift') cost += 3;
        const key = stateKey(n);
        const old = next.get(key);
        if (old && old.cost <= cost + 1e-9) return;
        next.set(key, { s: n, cost, prev: node, jumpAt: move === 'jump' ? k : n.air > 0 ? node.jumpAt : -1 });
      });
    }
    if (next.size === 0) return { shards: [], lane, dim };
    cur = next;
  }
  yield;
  let best: Node | null = null;
  for (const n of cur.values()) if (!best || n.cost < best.cost - 1e-9) best = n;
  const end = best!.s;
  const shards: RouteShard[] = [];
  const T = TUNING.jump.airTime / (60 / TUNING.chunk.bpm);
  const busy = (l: number, b: number): boolean =>
    c.items.some((it) => BONUS_TYPES.includes(it.type) && it.type !== 'rail' && (it.lanes?.includes(l) ?? false) && Math.abs(it.beat - b) < (it.type === 'ramp' ? 1 : 0.5));
  for (let n: Node | null = best, k = total; n && k > 0; n = n.prev, k--) {
    const s = n.s;
    const beat = k / STEPS_PER_BEAT;
    if (beat >= c.beats || k % 8 === 7 || s.rail || s.wall || s.big) continue;
    // Beim Runterfallen vom Dach und in der Rampe zum Dach passt keine feste Höhe
    if (s.air > 0 && n.jumpAt < 0) continue;
    if (s.deck && (wagonAt(c, s.lane, beat - 1) === null || wagonAt(c, s.lane, beat + 0.5) === null)) continue;
    if (busy(s.lane, beat)) continue;
    // Nicht in ein Hindernis hineinführen, das nur in der anderen Dimension steht (Riss-Wände gelten für alle Spuren)
    let trap = false;
    if (!s.deck) {
      for (let b = beat - 0.5; b <= beat + 2 + 1e-9 && !trap; b += 0.5) {
        trap = !riftAt(c, s.dim === 0 ? 1 : 0, b) && blockedAt(c, s.lane, s.dim === 0 ? 1 : 0, false, b) && !blockedAt(c, s.lane, s.dim, false, b);
      }
    }
    if (trap) continue;
    const t = n.jumpAt >= 0 ? Math.min(1, (beat - n.jumpAt / STEPS_PER_BEAT) / T) : 0;
    shards.push({ beat, lane: s.lane, height: 4 * TUNING.jump.height * t * (1 - t), deck: s.deck === 1 });
  }
  shards.reverse();
  return { shards, lane: end.lane, dim: end.dim };
}

/**
 * Aus dem ganzen Weg nur EINE kleine Gruppe: am liebsten der Bogen über ein Hindernis, sonst auf dem Waggondach,
 * sonst eine kurze Reihe in der Spur, in die man gerade wechseln muss.
 */
export function shardGroup(all: readonly RouteShard[]): RouteShard[] {
  const N = TUNING.shards.group;
  const run = (i: number, ok: (s: RouteShard) => boolean): number => {
    let n = 0;
    while (n < N && i + n < all.length && ok(all[i + n]) && all[i + n].lane === all[i].lane && (n === 0 || all[i + n].beat - all[i + n - 1].beat < 0.51)) n++;
    return n;
  };
  let best = -1;
  let len = 0;
  let score = 0;
  for (let i = 0; i < all.length; i++) {
    const s = all[i];
    const air = s.height > 0.3 && !(i > 0 && all[i - 1].height > 0.3);
    const fresh = i > 0 && all[i - 1].lane !== s.lane;
    const kind = air ? 3 : s.deck ? 2 : fresh ? 1.5 : 1;
    const n = run(i, air ? (o) => o.height > 0.3 : s.deck ? (o) => o.deck : (o) => o.height <= 0.3 && !o.deck);
    const v = n < 2 ? 0 : kind * 10 + n;
    if (v > score) {
      score = v;
      best = i;
      len = n;
    }
  }
  return best < 0 ? [] : all.slice(best, best + len);
}

/**
 * Kommt man im Fenster [from, to) durch, ohne die Spur zu verlassen oder zu springen (nur Dimension wechseln)?
 * Wenn ja, ist die Spur dort langweilig – die Langeweile-Prüfung verbietet das.
 */
export function laneLockedPassable(c: ChunkDef, lane: number, from: number, to: number): boolean {
  type S = { dim: 0 | 1; air: number; big: number; since: number; deck: 0 | 1 };
  let cur: S[] = [
    { dim: 0, air: 0, big: 0, since: 2, deck: 0 },
    { dim: 1, air: 0, big: 0, since: 2, deck: 0 },
  ];
  for (let k = Math.round(from * STEPS_PER_BEAT); k < Math.round(to * STEPS_PER_BEAT); k++) {
    const beat = (k + 1) / STEPS_PER_BEAT;
    const next = new Map<string, S>();
    for (const s of cur) {
      const opts: S[] = [{ ...s }];
      if (s.since >= SHIFT_GAP_STEPS) opts.push({ ...s, dim: s.dim === 0 ? 1 : 0, since: 0 });
      for (const o of opts) {
        let air = Math.max(0, o.air - 1);
        let big = air > 0 ? o.big : 0;
        const ws = wagonStep(c, o.deck, lane, true, air, beat);
        if (!ws) continue;
        air = ws.air;
        if (ws.deck) {
          if (riftAt(c, o.dim, beat)) continue;
        } else {
          if (air === 0 && rampAt(c, lane, o.dim, beat)) {
            air = RAMP_STEPS;
            big = 1;
          }
          if (air === 0 && railAt(c, lane, o.dim, beat)) continue;
          if (blockedAt(c, lane, o.dim, air > 0, beat, big === 1)) continue;
        }
        const n: S = { dim: o.dim, air, big, since: Math.min(o.since + 1, 2), deck: ws.deck };
        next.set(`${n.dim}${n.air}${n.big}${n.since}${n.deck}`, n);
      }
    }
    if (next.size === 0) return false;
    cur = [...next.values()];
  }
  return true;
}

/** Langeweile-Fehler: Spuren, auf denen man ohne Spurwechsel/Sprung durchkommt (leer = abwechslungsreich). */
export function checkVariety(c: ChunkDef): string[] {
  if (c.id.endsWith('_intro') || c.id.endsWith('_portal') || c.id.endsWith('_breather') || c.id.endsWith('_victory')) return [];
  const e: string[] = [];
  const windows: [number, number][] = c.difficulty <= 1 ? [[0, c.beats]] : [[0, c.beats / 2 + 0.5], [c.beats / 2 + 0.5, c.beats]];
  for (let lane = 0; lane < 3; lane++) {
    for (const [a, b] of windows) {
      if (laneLockedPassable(c, lane, a, b)) e.push(`Spur ${lane} von Beat ${a} bis ${b} ohne Ausweichen fahrbar`);
    }
  }
  return e;
}

/**
 * Beats, an denen ein passiver Fahrer (keine Eingabe, feste Spur und Dimension) blockiert wäre.
 * Rampen schicken ihn trotzdem in die Luft. Für die Langeweile-Prüfung: keine Spur darf „sicher“ sein.
 */
export function passiveHits(c: ChunkDef, lane: number, dim: 0 | 1): number[] {
  const hits: number[] = [];
  let air = 0;
  let big = 0;
  for (let k = 0; k < c.beats * STEPS_PER_BEAT; k++) {
    const beat = (k + 1) / STEPS_PER_BEAT;
    air = Math.max(0, air - 1);
    if (air === 0) big = 0;
    if (air === 0 && rampAt(c, lane, dim, beat)) {
      air = RAMP_STEPS;
      big = 1;
    }
    const rail = air === 0 && railAt(c, lane, dim, beat);
    if (rail || blockedAt(c, lane, dim, air > 0, beat, big === 1)) {
      if (hits.length === 0 || beat - hits[hits.length - 1] > 0.5 + 1e-9) hits.push(beat);
    }
  }
  return hits;
}

/** Hindernis-Ereignisse als Zeitspannen [Start, Ende] in Beats. */
function eventSpans(c: ChunkDef): [number, number][] {
  const spans = c.items
    .filter((it) => !BONUS_TYPES.includes(it.type))
    .map((it): [number, number] => [it.beat, endBeat(it)]);
  spans.sort((a, b) => a[0] - b[0]);
  // Gleichzeitige/überlappende Hindernisse = ein Ereignis
  const merged: [number, number][] = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s[0] <= last[1] + 1e-9) last[1] = Math.max(last[1], s[1]);
    else merged.push([s[0], s[1]]);
  }
  return merged;
}

/** Fairness-Fehler (leer = fair). */
export function checkFairness(c: ChunkDef): string[] {
  const e = validateChunk(c);
  if (e.length) return e;
  if (c.difficulty >= 2 && !c.items.some((it) => it.type === 'riftwall')) e.push('ab Schwierigkeit 2 mindestens eine riftwall');
  const minGap = MIN_GAP_BEATS[c.difficulty];
  const spans = eventSpans(c);
  for (let i = 1; i < spans.length; i++) {
    const gap = spans[i][0] - spans[i - 1][1];
    if (gap < minGap - 1e-9) e.push(`Ereignisse bei Beat ${spans[i - 1][1]} und ${spans[i][0]} zu dicht (min. ${minGap} Beats)`);
  }
  e.push(...checkRiftClearance(c));
  for (let lane = 0; lane < 3; lane++) {
    for (const d of [0, 1] as const) {
      if (!solvableFrom(c, lane, d)) e.push(`nicht lösbar ab Spur ${lane}, Dimension ${d === 0 ? 'A' : 'B'}`);
    }
  }
  return e;
}

/** Nach einer Riss-Wand keine Gefahr der neuen Dimension zu dicht dahinter (leer = ok). */
export function checkRiftClearance(c: ChunkDef): string[] {
  const e: string[] = [];
  const clear = RIFT_CLEAR_BEATS[c.difficulty] ?? 1.5;
  for (const r of c.items) {
    if (r.type !== 'riftwall') continue;
    // Riss-Wand in X ist massiv in X → danach fährt man in der anderen Dimension
    const after: DimTag = r.dim === 'A' ? 'B' : 'A';
    for (const o of c.items) {
      if (o === r || BONUS_TYPES.includes(o.type) || o.type === 'riftwall') continue;
      if (o.dim !== 'both' && o.dim !== after) continue;
      const end = endBeat(o);
      if (o.beat > r.beat + 1e-9 && o.beat < r.beat + clear - 1e-9) e.push(`${o.type}@${o.beat} zu dicht nach Riss-Wand@${r.beat} (min. ${clear} Beats)`);
      else if (c.difficulty <= 3 && o.beat <= r.beat + 1e-9 && (Math.abs(o.beat - r.beat) < 1e-9 || end > r.beat + 1e-9)) e.push(`${o.type}@${o.beat} gleichzeitig mit Riss-Wand@${r.beat}`);
    }
  }
  return e;
}
