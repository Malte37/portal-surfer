// Wählt Chunks nach Schwierigkeitskurve und setzt ihre Hindernisse im Takt in die Welt.
import { TUNING } from '../config/tuning';
import { routeJob, shardGroup, type Route, type ChunkDef, type ChunkItem } from './Chunk';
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
/** So viele Abschnitte merkt er sich gegen Wiederholungen. */
const RECENT = 5;

export class Spawner {
  readonly scheduled: ScheduledChunk[] = [];
  private pending: { item: ChunkItem; beat: number; speed: number }[] = [];
  private nextIndex = 0;
  private nextStart: number = TUNING.spawner.firstChunkBeat;
  private recent: string[] = [];
  /** Splitter-Spur legen (geht am Ende eines Abschnitts im nächsten weiter). */
  trail = false;
  /** Bosskampf: wievielte Boss-Runde spielt dieser Abschnitt (−1 = keine, −2 = schon besiegt)? Dann kommen nur die Abschnitte dieser Phase. */
  bossRound: ((round: number) => number) | null = null;
  /** Neuer Abschnitt eingeplant (für das Takt-Tor). */
  onChunk: ((sc: ScheduledChunk, beatsAhead: number) => void) | null = null;
  /** Abschnitte, deren Splitter noch gerechnet werden. */
  private readonly unlaid: ScheduledChunk[] = [];
  private job: Generator<void, Route> | null = null;
  private routeLane = 1;
  private routeDim: 0 | 1 = 0;
  private readonly routes = new Map<string, { items: ChunkItem[]; lane: number; dim: 0 | 1 }>();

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
    this.unlaid.length = 0;
    this.job = null;
    this.routeLane = 1;
    this.routeDim = 0;
  }

  /** Splitter-Spuren der Reihe nach rechnen: ein Häppchen je Bild, fertige Wege bleiben gespeichert. */
  private laySome(): void {
    const sc = this.unlaid[0];
    if (!sc) return;
    const key = `${sc.def.id}:${this.routeLane}${this.routeDim}`;
    let r = this.routes.get(key);
    if (!r) {
      this.job ??= routeJob(sc.def, this.routeLane, this.routeDim);
      const w = this.job.next();
      if (!w.done) return;
      this.job = null;
      const { shards, lane, dim } = w.value;
      r = { items: shardGroup(shards).map((s) => ({ beat: s.beat, type: 'shard', dim: 'both', lanes: [s.lane], height: s.height, deck: s.deck })), lane, dim };
      this.routes.set(key, r);
    }
    this.unlaid.shift();
    this.routeLane = r.lane;
    this.routeDim = r.dim;
    // Selten statt überall: nur jeder zweite Abschnitt bekommt seine Gruppe
    if (sc.index % TUNING.shards.everyChunk === 1) for (const item of r.items) this.pending.push({ item, beat: sc.startBeat + item.beat, speed: sc.speed });
    this.pending.sort((a, b) => a.beat - b.beat);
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
    const boss = this.bossRound?.(round) ?? -1;
    if (boss === -2) {
      const lap = lib.special('_victory');
      if (lap) return lap;
    }
    if (boss > 0 || (boss === 0 && slot > 0)) {
      const c = this.pickFight(lib, boss, slot);
      if (c) return c;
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
    const usable = (a: number, b: number): ChunkDef[] => lib.withDifficulty(a, b).filter((c) => !c.id.endsWith('_intro') && !c.id.endsWith('_breather') && !c.id.endsWith('_victory'));
    let pool = usable(min, max);
    // Fehlt die Stufe in dieser Welt: die nächstgelegene (lieber leichter) – nie irgendeine
    for (let k = 1; !pool.length && k <= 5; k++) {
      pool = usable(min - k, min);
      if (!pool.length) pool = usable(max, max + k);
    }
    if (prevHard) {
      const easier = pool.filter((c) => c.difficulty < hard);
      if (easier.length) pool = easier;
    }
    // Früh in jeder Runde einen Waggon-Abschnitt zeigen (zweite Ebene soll man erleben)
    if (slot === WAGON_SLOT) {
      const wag = pool.filter((c) => c.items.some((it) => it.type === 'wagon'));
      if (wag.length) pool = wag;
    }
    const fresh = pool.filter((c) => !this.recent.slice(-3).includes(c.id));
    if (fresh.length) pool = fresh;
    if (!pool.length) pool = lib.chunks;
    return pool[Math.floor(this.rnd() * pool.length) % pool.length];
  }

  /** Abschnitt des Bosskampfs: Phase und Stufe aus tuning.boss.phases, nichts doppelt, was gerade erst war. */
  private pickFight(lib: ChunkLibrary, boss: number, slot: number): ChunkDef | null {
    const phases = TUNING.boss.phases;
    const p = Math.min(phases.length - 1, boss);
    const [min, max] = phases[p].slots[slot];
    const own = lib.chunks.filter((c) => c.phase === p + 1);
    if (!own.length) return null;
    let pool = own.filter((c) => c.difficulty >= min && c.difficulty <= max);
    if (!pool.length) pool = own;
    for (const n of [RECENT, 2, 1]) {
      const fresh = pool.filter((c) => !this.recent.slice(-n).includes(c.id));
      if (!fresh.length) continue;
      pool = fresh;
      break;
    }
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
      if (this.trail && !def.id.endsWith('_portal')) this.unlaid.push(sc);
      this.onChunk?.(sc, sc.startBeat - nowBeat);
      this.pending.sort((a, b) => a.beat - b.beat);
      this.recent.push(def.id);
      if (this.recent.length > RECENT) this.recent.shift();
      this.nextIndex++;
      this.nextStart += def.beats;
    }
    this.laySome();
    // Hindernisse in die Welt setzen, sobald sie in Sichtweite sind
    while (this.pending.length && this.pending[0].beat <= nowBeat + lookaheadBeats) {
      const p = this.pending.shift()!;
      this.spawn(p.item, p.beat - nowBeat, p.speed);
    }
  }
}
