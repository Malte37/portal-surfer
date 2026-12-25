// Alle Welten und ihre Reihenfolge im Run.
import { PUMPKIN } from './pumpkin';
import { PIXEL } from './pixel';
import { CLOCKWORK } from './clockwork';
import { TOY } from './toy';
import { DESERT } from './desert';
import { JUNGLE } from './jungle';
import { NEXUS } from './nexus';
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
 * free: zufällige Reihenfolge – jede Welt einmal pro Durchgang („Beutel“), nie zweimal hintereinander; die Boss-Welt immer zuletzt.
 * level: immer dieselbe Welt.
 * visit(r) zählt, wie oft die Welt von Runde r vorher schon dran war (→ andere Song-Variation).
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
    this.ids.push(w.id);
  }

  private extend(round: number): void {
    while (this.ids.length <= round) {
      if (this.mode === 'level') {
        this.ids.push(this.ids[0]);
        continue;
      }
      // Neuer Beutel: alle Welten gemischt; erste nicht gleich der letzten
      const start = this.ids.length % WORLDS.length === 0 ? [] : this.ids.slice(this.ids.length - (this.ids.length % WORLDS.length));
      const bag = WORLDS.map((w) => w.id).filter((id) => !start.includes(id));
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rnd() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // Finale: der Endgegner kommt erst, wenn alle anderen Welten geschafft sind
      const boss = bag.findIndex((id) => worldById(id)?.boss);
      if (boss >= 0) bag.push(...bag.splice(boss, 1));
      if (bag.length > 1 && bag[0] === this.ids[this.ids.length - 1]) [bag[0], bag[1]] = [bag[1], bag[0]];
      this.ids.push(...bag);
    }
  }

  at(round: number): WorldConfig {
    const r = Math.max(0, round);
    this.extend(r);
    return worldById(this.ids[r]) ?? WORLDS[0];
  }

  visit(round: number): number {
    const r = Math.max(0, round);
    const id = this.at(r).id;
    let n = 0;
    for (let i = 0; i < r; i++) if (this.ids[i] === id) n++;
    return n;
  }
}
