// Alle Welten und ihre Reihenfolge im Run (danach wiederholt, bis der Nexus-Modus kommt).
import { PUMPKIN } from './pumpkin';
import { PIXEL } from './pixel';
import { CLOCKWORK } from './clockwork';
import type { WorldConfig } from './WorldConfig';

export const WORLDS: readonly WorldConfig[] = [PUMPKIN, PIXEL, CLOCKWORK];

/** Welt der Runde `round`; startId (Debug) legt die Welt der ersten Runde fest. */
export function worldForRound(round: number, startId: string | null = null): WorldConfig {
  const start = Math.max(0, WORLDS.findIndex((w) => w.id === startId));
  return WORLDS[(start + round) % WORLDS.length];
}
