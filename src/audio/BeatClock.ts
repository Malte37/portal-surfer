// Beat-Uhr: einzige Zeitquelle für Beats. Folgt der Musik (Tone.Transport), läuft ohne Ton allein weiter.
import { SECONDS_PER_BEAT } from '../config/tuning';

export class BeatClock {
  /** Sekunden seit Run-Start. */
  time = 0;
  private source: (() => number | null) | null = null;

  /** Quelle der Musikzeit (null = gerade keine Musik). */
  setSource(fn: (() => number | null) | null): void {
    this.source = fn;
  }

  reset(): void {
    this.time = 0;
  }

  update(dt: number): void {
    this.time += dt;
    const a = this.source?.();
    if (a === null || a === undefined) return;
    const d = a - this.time;
    // Große Abweichung: springen; kleine: sanft nachziehen
    if (Math.abs(d) > 0.25) this.time = a;
    else this.time += d * 0.1;
  }

  get beat(): number {
    return this.time / SECONDS_PER_BEAT;
  }
}
