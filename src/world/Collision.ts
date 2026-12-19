// Kollision: Spur + Höhe (+ Dimension ab M2). Reine Logik.
import { TUNING } from '../config/tuning';

export type ObstacleType = 'low' | 'wall' | 'gap';

export interface ObstacleData {
  type: ObstacleType;
  /** Bitmaske der Spuren (1 = links, 2 = Mitte, 4 = rechts). */
  lanes: number;
  /** Mittelpunkt in z (Spieler steht bei 0, Hindernisse kommen von −z). */
  z: number;
  /** Länge in z (m). */
  length: number;
}

export interface PlayerProbe {
  lane: number;
  y: number;
}

export function obstacleLength(type: ObstacleType, gapLength = 0): number {
  if (type === 'low') return TUNING.obstacles.lowDepth;
  if (type === 'wall') return TUNING.obstacles.wallDepth;
  return gapLength;
}

export function collides(p: PlayerProbe, o: ObstacleData): boolean {
  if ((o.lanes & (1 << p.lane)) === 0) return false;
  const half = o.length / 2;
  if (o.type === 'gap') {
    // Board-Mitte über der Lücke und am Boden → Sturz
    const l = TUNING.player.gapLenience;
    return p.y <= 0.001 && o.z - half + l < 0 && o.z + half - l > 0;
  }
  const hl = TUNING.player.halfLength;
  if (o.z - half >= hl || o.z + half <= -hl) return false;
  if (o.type === 'low') return p.y < TUNING.obstacles.lowHeight;
  return true;
}
