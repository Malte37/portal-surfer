// Boost-Leiste: füllt sich durch Perfect Shifts, Tricks, Near Misses und Ringe.
// Voll → Wischen runter: 3 s schneller, unverwundbar, Hindernisse werden durchbrochen.
import { TUNING } from '../config/tuning';

const B = TUNING.boost;

export class Boost {
  /** Füllstand 0..1. */
  value = 0;
  /** Verbleibende Boost-Zeit (s), 0 = aus. */
  time = 0;

  reset(full = false): void {
    this.value = full ? 1 : 0;
    this.time = 0;
  }

  get active(): boolean {
    return this.time > 0;
  }

  get full(): boolean {
    return this.value >= 1 - 1e-9;
  }

  /** Während des Boosts füllt sich die Leiste nicht. */
  add(amount: number): void {
    if (this.active) return;
    this.value = Math.min(1, this.value + amount);
  }

  ignite(): boolean {
    if (!this.full || this.active) return false;
    this.time = B.duration;
    return true;
  }

  /** Gibt true zurück, wenn der Boost in diesem Frame endet. */
  update(dt: number): boolean {
    if (!this.active) return false;
    this.time = Math.max(0, this.time - dt);
    // Leiste läuft während des Boosts leer
    this.value = this.time / B.duration;
    return this.time === 0;
  }

  /** Tempo-Faktor, mit weichem Ein- und Auslaufen. */
  get speedFactor(): number {
    if (!this.active) return 1;
    const t = B.duration - this.time;
    const ramp = Math.min(1, t / 0.25, this.time / 0.4);
    return 1 + (B.speedFactor - 1) * ramp;
  }
}
