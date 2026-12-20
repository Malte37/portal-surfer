// Wählt Chunks nach Schwierigkeitskurve und setzt ihre Hindernisse im Takt in die Welt.
import { TUNING } from '../config/tuning';
import type { ChunkDef, ChunkItem } from './Chunk';
import type { ChunkLibrary } from './ChunkLibrary';
import { difficultyRange, roleOf, PORTAL_SLOT } from './RunPlan';

export interface ScheduledChunk {
  def: ChunkDef;
  index: number;
  startBeat: number;
  speed: number;
}

/** beatsAhead: wie viele Beats bis zum Aufprall; speed: Tempo des Chunks. */
export type SpawnItemFn = (item: ChunkItem, beatsAhead: number, speed: number) => void;

export { difficultyRange } from './RunPlan';
/** In diesem Abschnitt jeder Runde kommt bevorzugt ein Waggon. */
export const WAGON_SLOT = 2;

export class Spawner {
  readonly scheduled: ScheduledChunk[] = [];
  private pending: { item: ChunkItem; beat: number; speed: number }[] = [];
  private nextIndex = 0;
  private nextStart: number = TUNING.spawner.firstChunkBeat;
  private recent: string[] = [];

  private readonly libFor: (index: number) => ChunkLibrary;

  constructor(
    /** Eine Bibliothek oder eine pro Abschnitt (jede Runde kann in einer anderen Welt spielen). */
    lib: ChunkLibrary | ((index: number) => ChunkLibrary),
    private readonly spawn: SpawnItemFn,
    private readonly speedFor: (index: number) => number,
    private readonly rnd: () => number = Math.random,
    /** Debug: nur diesen Chunk in Schleife. */
    private readonly fixedId: string | null = null,
  ) {
    this.libFor = typeof lib === 'function' ? lib : () => lib;
  }

  /** startIndex/startBeat: Debug-Einstieg mitten im Run. */
  reset(startIndex = 0, startBeat: number = TUNING.spawner.firstChunkBeat): void {
    this.scheduled.length = 0;
    this.pending.length = 0;
    this.nextIndex = startIndex;
    this.nextStart = startBeat;
    this.recent.length = 0;
  }

  /** Nächsten Chunk wählen (Kurve, nie zwei ≥ 4 hintereinander, keine Wiederholung). */
  pick(index: number): ChunkDef {
    const lib = this.libFor(index);
    if (this.fixedId) {
      const c = lib.byId(this.fixedId);
      if (c) return c;
    }
    const { round, slot } = roleOf(index);
    if (slot === PORTAL_SLOT) {
      const portal = lib.portal;
      if (portal) return portal;
    }
    if (index === 0) {
      const intro = lib.special('_intro');
      if (intro) return intro;
    }
    // Nach dem Tunnel: Atempause in der neuen Runde/Welt
    if (slot === 0) {
      const breather = lib.special('_breather');
      if (breather) return breather;
    }
    const [min, max] = difficultyRange(index);
    const prev = this.recent[this.recent.length - 1];
    // Nie zwei sehr schwere direkt hintereinander (Runde 1: ab Stufe 4, später ab Stufe 5)
    const hard = round === 0 ? 4 : 5;
    const prevHard = prev !== undefined && (lib.byId(prev)?.difficulty ?? 0) >= hard;
    let pool = lib.withDifficulty(min, max).filter((c) => !c.id.endsWith('_intro') && !c.id.endsWith('_breather'));
    if (prevHard) {
      const easier = pool.filter((c) => c.difficulty < hard);
      if (easier.length) pool = easier;
    }
    // Früh in jeder Runde einen Waggon-Abschnitt zeigen (zweite Ebene soll man erleben)
    if (slot === WAGON_SLOT) {
      const wag = pool.filter((c) => c.items.some((it) => it.type === 'wagon'));
      if (wag.length) pool = wag;
    }
    const fresh = pool.filter((c) => !this.recent.includes(c.id));
    if (fresh.length) pool = fresh;
    // Keine passende Stufe in dieser Welt: irgendein normaler Abschnitt (nie Portal/Atempause)
    if (!pool.length) pool = lib.withDifficulty(1, 5).filter((c) => !c.id.endsWith('_intro') && !c.id.endsWith('_breather'));
    if (!pool.length) pool = lib.chunks;
    return pool[Math.floor(this.rnd() * pool.length) % pool.length];
  }

  /** Der Chunk, der gerade unter dem Spieler läuft (null vor dem ersten). */
  current(nowBeat: number): ScheduledChunk | null {
    for (let i = this.scheduled.length - 1; i >= 0; i--) {
      if (this.scheduled[i].startBeat <= nowBeat) return this.scheduled[i];
    }
    return null;
  }

  update(nowBeat: number, lookaheadBeats: number): void {
    // Chunks einplanen, sobald ihr Anfang in Sichtweite kommt
    while (this.nextStart <= nowBeat + lookaheadBeats) {
      const def = this.pick(this.nextIndex);
      const sc: ScheduledChunk = { def, index: this.nextIndex, startBeat: this.nextStart, speed: this.speedFor(this.nextIndex) };
      this.scheduled.push(sc);
      if (this.scheduled.length > 4) this.scheduled.shift();
      for (const item of def.items) this.pending.push({ item, beat: sc.startBeat + item.beat, speed: sc.speed });
      this.pending.sort((a, b) => a.beat - b.beat);
      this.recent.push(def.id);
      if (this.recent.length > 3) this.recent.shift();
      this.nextIndex++;
      this.nextStart += def.beats;
    }
    // Hindernisse in die Welt setzen, sobald sie in Sichtweite sind
    while (this.pending.length && this.pending[0].beat <= nowBeat + lookaheadBeats) {
      const p = this.pending.shift()!;
      this.spawn(p.item, p.beat - nowBeat, p.speed);
    }
  }
}
