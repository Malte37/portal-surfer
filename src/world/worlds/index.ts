// Alle Welten und ihre Reihenfolge im Run.
import { PUMPKIN } from './pumpkin';
import { PIXEL } from './pixel';
import { CLOCKWORK } from './clockwork';
import { TOY } from './toy';
import { DESERT } from './desert';
import { JUNGLE } from './jungle';
import { NEXUS } from './nexus';
import { BOSS_PHASES } from '../Boss';
import type { WorldConfig } from './WorldConfig';

export const WORLDS: readonly WorldConfig[] = [PUMPKIN, PIXEL, CLOCKWORK, TOY, DESERT, JUNGLE, NEXUS];

/** Welten, die noch kommen (im Welten-Menü als verschlossene Portale). */
export const UPCOMING_WORLDS: readonly string[] = [];

export function worldById(id: string | null): WorldConfig | undefined {
  return WORLDS.find((w) => w.id === id);
}

/** Feste Reihenfolge (nur noch für Tests/Debug): Welt der Runde `round` ab startId. */
export function worldForRound(round: number, startId: string | null = null): WorldConfig {
  const start = Math.max(0, WORLDS.findIndex((w) => w.id === startId));
  return WORLDS[(start + round) % WORLDS.length];
}

export type PlayMode = 'free' | 'level';

/**
 * Welten-Plan eines Runs.
 * free: zufällige Reihenfolge – jede Welt einmal pro Durchgang („Beutel“), nie zweimal hintereinander; die Boss-Welt immer zuletzt,
 * und dort drei Runden am Stück (ein Kampf, drei Phasen).
 * level: immer dieselbe Welt.
 * visit(r) zählt, wie oft die Welt von Runde r vorher schon dran war (→ andere Song-Variation); beim Boss ist es die Phase.
 */
export class WorldPlan {
  private readonly ids: string[] = [];

  constructor(
    readonly mode: PlayMode,
    /** Erste Welt (level: die einzige). null = zufällig. */
    first: string | null = null,
    private readonly rnd: () => number = Math.random,
  ) {
    const starts = WORLDS.filter((x) => !x.boss);
    const w = worldById(first) ?? starts[Math.floor(rnd() * starts.length) % starts.length];
    this.push(w.id);
  }

  private push(id: string): void {
    const n = this.mode === 'free' && worldById(id)?.boss ? BOSS_PHASES : 1;
    for (let i = 0; i < n; i++) this.ids.push(id);
  }

  private extend(round: number): void {
    // Erster Beutel: alles außer der Startwelt
    let skip = this.ids.length && new Set(this.ids).size === 1 ? this.ids[0] : '';
    while (this.ids.length <= round) {
      if (this.mode === 'level') {
        this.ids.push(this.ids[0]);
        continue;
      }
      // Neuer Beutel: alle Welten gemischt; erste nicht gleich der letzten
      const bag = WORLDS.map((w) => w.id).filter((id) => id !== skip);
      skip = '';
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rnd() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // Finale: der Endgegner kommt erst, wenn alle anderen Welten geschafft sind
      const boss = bag.findIndex((id) => worldById(id)?.boss);
      if (boss >= 0) bag.push(...bag.splice(boss, 1));
      if (bag.length > 1 && bag[0] === this.ids[this.ids.length - 1]) [bag[0], bag[1]] = [bag[1], bag[0]];
      for (const id of bag) this.push(id);
    }
  }

  at(round: number): WorldConfig {
    const r = Math.max(0, round);
    this.extend(r);
    return worldById(this.ids[r]) ?? WORLDS[0];
  }

  /** Wievielte Runde des Bosskampfs ist das (0, 1, 2 = Phasen, danach Raserei)? −1 = keine Boss-Welt. */
  bossRound(round: number): number {
    const w = this.at(round);
    if (!w.boss) return -1;
    let n = 0;
    while (round - n - 1 >= 0 && this.ids[round - n - 1] === w.id) n++;
    return n;
  }

  /** Der Boss lebt noch: seine Welt eine Runde verlängern. */
  prolong(round: number): void {
    const id = this.at(round).id;
    if (this.at(round + 1).id !== id) this.ids.splice(round + 1, 0, id);
  }

  /** Er fällt doch noch in dieser Runde: Verlängerung zurücknehmen. */
  shorten(round: number): void {
    if (this.mode === 'free' && this.bossRound(round) >= BOSS_PHASES - 1 && this.at(round + 1).id === this.at(round).id) this.ids.splice(round + 1, 1);
  }

  visit(round: number): number {
    const r = Math.max(0, round);
    const phase = this.bossRound(r);
    if (phase >= 0) return Math.min(BOSS_PHASES - 1, phase);
    const id = this.at(r).id;
    let n = 0;
    for (let i = 0; i < r; i++) if (this.ids[i] === id) n++;
    return n;
  }
}
