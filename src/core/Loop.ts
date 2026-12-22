// requestAnimationFrame-Schleife mit Delta-Time und Zeitlupe.

import { FramePacer } from './FramePacer';

export type TickFn = (dt: number, realDt: number) => void;

export class Loop {
  /** Spielzeit-Faktor (Zeitlupe < 1). */
  timeScale = 1;
  /** Globaler Faktor aus Debug (`slow`). */
  baseScale = 1;
  private last = 0;
  private running = false;
  private rafId = 0;
  private readonly pacer = new FramePacer();

  constructor(private readonly tick: TickFn) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.pacer.reset();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    // Lange Pausen (Tab-Wechsel) nicht als Riesenschritt rechnen
    const realDt = this.pacer.next(Math.min(Math.max(0, now - this.last) / 1000, 1 / 20));
    this.last = now;
    this.tick(realDt * this.timeScale * this.baseScale, realDt);
    this.rafId = requestAnimationFrame(this.frame);
  };
}
