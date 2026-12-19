// Wählt Chunks nach Schwierigkeitskurve und setzt ihre Hindernisse im Takt in die Welt.
import { TUNING } from '../config/tuning';
import type { ChunkDef, ChunkItem } from './Chunk';
import type { ChunkLibrary } from './ChunkLibrary';

export interface ScheduledChunk {
  def: ChunkDef;
  index: number;
  startBeat: number;
  speed: number;
}

/** beatsAhead: wie viele Beats bis zum Aufprall; speed: Tempo des Chunks. */
export type SpawnItemFn = (item: ChunkItem, beatsAhead: number, speed: number) => void;

/** Erlaubter Schwierigkeitsbereich für Chunk Nummer `index` in der Welt. */
export function difficultyRange(index: number): [number, number] {
  let r: [number, number] = [1, 1];
  for (const [from, min, max] of TUNING.spawner.curve) if (index >= from) r = [min, max];
  return r;
}

export class Spawner {
  readonly scheduled: ScheduledChunk[] = [];
  private pending: { item: ChunkItem; beat: number; speed: number }[] = [];
  private nextIndex = 0;
  private nextStart: number = TUNING.spawner.firstChunkBeat;
  private recent: string[] = [];

  constructor(
    private readonly lib: ChunkLibrary,
    private readonly spawn: SpawnItemFn,
    private readonly speedFor: (index: number) => number,
    private readonly rnd: () => number = Math.random,
    /** Debug: nur diesen Chunk in Schleife. */
    private readonly fixedId: string | null = null,
  ) {}

  reset(): void {
    this.scheduled.length = 0;
    this.pending.length = 0;
    this.nextIndex = 0;
    this.nextStart = TUNING.spawner.firstChunkBeat;
    this.recent.length = 0;
  }

  /** Nächsten Chunk wählen (Kurve, nie zwei ≥ 4 hintereinander, keine Wiederholung). */
  pick(index: number): ChunkDef {
    if (this.fixedId) {
      const c = this.lib.byId(this.fixedId);
      if (c) return c;
    }
    if (index === 0) {
      const intro = this.lib.chunks.find((c) => c.id.endsWith('_intro'));
      if (intro) return intro;
    }
    const [min, max] = difficultyRange(index);
    const prev = this.recent[this.recent.length - 1];
    const prevHard = prev !== undefined && (this.lib.byId(prev)?.difficulty ?? 0) >= 4;
    let pool = this.lib.withDifficulty(min, max).filter((c) => !c.id.endsWith('_intro'));
    if (prevHard) pool = pool.filter((c) => c.difficulty < 4);
    const fresh = pool.filter((c) => !this.recent.includes(c.id));
    if (fresh.length) pool = fresh;
    if (!pool.length) pool = this.lib.chunks;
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
