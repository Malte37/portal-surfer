// Kollaps: Abstand zur zerfallenden Wand hinter dem Spieler. 0 = Run vorbei.
import { TUNING } from '../config/tuning';

const C = TUNING.collapse;

export class Collapse {
  value: number = C.start;

  reset(): void {
    this.value = C.start;
  }

  get swallowed(): boolean {
    return this.value <= 0;
  }

  /** world: 0 = erste Welt; nexus = im Nexus-Modus. */
  update(dt: number, world = 0, nexus = false): void {
    if (this.swallowed) return;
    const regen = nexus ? C.regenPerSecNexus : world >= 2 ? C.regenPerSecWorld3 : C.regenPerSec;
    this.value = Math.min(C.max, this.value + regen * dt);
  }

  crash(): void {
    this.value = Math.max(0, this.value - C.crashPenalty);
  }

  perfect(): void {
    if (!this.swallowed) this.value = Math.min(C.max, this.value + C.perfectGain);
  }

  portal(): void {
    if (!this.swallowed) this.value = Math.min(C.max, this.value + TUNING.run.portalCollapseGain);
  }

  /** Endgegner besiegt. */
  bossDown(): void {
    if (!this.swallowed) this.value = Math.min(C.max, this.value + TUNING.boss.winCollapse);
  }

  /** Etwas Luft (Konter, Panzerbruch). */
  gain(n: number): void {
    if (!this.swallowed) this.value = Math.min(C.max, this.value + n);
  }

  boost(): void {
    if (!this.swallowed) this.value = Math.min(C.max, this.value + TUNING.boost.collapseGain);
  }
}
