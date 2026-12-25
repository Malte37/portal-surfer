// Aktive Dimension, Cooldown, Perfect-Erkennung, Rettung in letzter Sekunde.
import { TUNING } from '../config/tuning';
import { inDim, otherDim, type Dim, type ObstacleData } from '../world/Collision';

const D = TUNING.dimension;

export class DimensionSystem {
  active: Dim = 'A';
  cooldown = 0;
  /** Verbleibende Echtzeit des Rettungsfensters (0 = keins). */
  rescue = 0;

  reset(start: Dim = 'A'): void {
    this.active = start;
    this.cooldown = 0;
    this.rescue = 0;
  }

  get rescuing(): boolean {
    return this.rescue > 0;
  }

  /** Normaler Sprung per Tippen. Kollision gilt sofort in der neuen Dimension. */
  shift(): boolean {
    if (this.cooldown > 0) return false;
    this.active = otherDim(this.active);
    this.cooldown = D.cooldown;
    return true;
  }

  startRescue(): void {
    this.rescue = D.rescueWindow;
  }

  /**
   * Tippen im Rettungsfenster: Sprung ohne Cooldown-Sperre.
   * otherFree: ist die andere Dimension an dieser Stelle frei?
   */
  tryRescue(otherFree: boolean): boolean {
    if (!this.rescuing || !otherFree) return false;
    this.active = otherDim(this.active);
    this.cooldown = D.cooldown;
    this.rescue = 0;
    return true;
  }

  /** Gibt true zurück, wenn das Rettungsfenster gerade abgelaufen ist. */
  update(dt: number, realDt: number): boolean {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.rescue > 0) {
      this.rescue -= realDt;
      if (this.rescue <= 0) {
        this.rescue = 0;
        return true;
      }
    }
    return false;
  }
}

/** Liegt die Zeit bis zum Aufprall im Perfect-Fenster? */
export function isPerfectTime(t: number | null): boolean {
  return t !== null && t >= D.perfectWindow[0] && t <= D.perfectWindow[1];
}

/** Ist die Spur bei diesem Hindernis in Dimension d zu? (Krallenschlag: je Dimension eine freie Spur.) */
function closed(o: ObstacleData, lane: number, d: Dim): boolean {
  if (!inDim(o, d) || (o.lanes & (1 << lane)) === 0) return false;
  return o.type !== 'claw' || lane !== (d === 'A' ? o.gearLane : o.gearLaneB);
}

/** Überlappt ein Hindernis in Spur lane und Dimension d den z-Bereich [z0, z1]? */
function blockedAt(list: readonly ObstacleData[], lane: number, d: Dim, z0: number, z1: number): boolean {
  for (const o of list) {
    if (!closed(o, lane, d)) continue;
    if (o.z - o.length / 2 < z1 && o.z + o.length / 2 > z0) return true;
  }
  return false;
}

/**
 * Zeit (s) bis zum nächsten Hindernis, das in Spur+Dimension trifft und in der
 * anderen Dimension frei ist – also einen Wechsel erzwingt. null = keins.
 */
export function forcingThreat(
  list: readonly ObstacleData[],
  lane: number,
  active: Dim,
  speed: number,
  maxTime = 3,
): number | null {
  if (speed <= 0) return null;
  const hl = TUNING.player.halfLength;
  let best: number | null = null;
  for (const o of list) {
    if ((o.dim !== active && o.type !== 'claw') || !closed(o, lane, active)) continue;
    const front = o.z + o.length / 2; // dem Spieler zugewandte Kante
    const dist = -front - hl;
    if (dist < 0) continue; // schon erreicht
    const t = dist / speed;
    if (t > maxTime || (best !== null && t >= best)) continue;
    if (blockedAt(list, lane, otherDim(active), o.z - o.length / 2, front)) continue;
    best = t;
  }
  return best;
}
