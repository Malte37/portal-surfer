// Power-ups (aus dem Multiversum): Zweites Ich, Mondsprung, Phasenriss. Reine Logik.
import { TUNING } from '../config/tuning';
import type { PowerKind } from '../world/PickupField';

export const POWER_NAMES = ['ZWEITES ICH', 'MONDSPRUNG', 'PHASENRISS'] as const;

export class Powers {
  /** Aktives Power-up (−1 = keins). */
  kind = -1;
  /** Restzeit (s). */
  left = 0;

  get echo(): boolean {
    return this.kind === 0;
  }
  get moon(): boolean {
    return this.kind === 1;
  }
  get phase(): boolean {
    return this.kind === 2;
  }
  /** 0..1 verbleibend (für die Anzeige). */
  get fraction(): number {
    return this.kind < 0 ? 0 : this.left / TUNING.power.duration[this.kind];
  }

  grant(k: PowerKind): void {
    this.kind = k;
    this.left = TUNING.power.duration[k];
  }

  /** Zweites Ich fängt einen Crash ab (und ist dann weg). */
  consumeEcho(): boolean {
    if (!this.echo) return false;
    this.kind = -1;
    this.left = 0;
    return true;
  }

  /** true, wenn es gerade abgelaufen ist. */
  update(dt: number): boolean {
    if (this.kind < 0) return false;
    this.left -= dt;
    if (this.left > 0) return false;
    this.kind = -1;
    this.left = 0;
    return true;
  }

  /** Zufälliges Power-up, nicht dasselbe wie das aktive. */
  pick(rnd: () => number = Math.random): PowerKind {
    let k = Math.floor(rnd() * 3) % 3;
    if (k === this.kind) k = (k + 1 + Math.floor(rnd() * 2)) % 3;
    return k as PowerKind;
  }

  reset(): void {
    this.kind = -1;
    this.left = 0;
  }
}
