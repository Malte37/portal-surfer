// Senkt die Pixel-Ratio, wenn die FPS länger unter dem Grenzwert liegen.
import { TUNING } from '../config/tuning';

export class AutoQuality {
  pixelRatio: number;
  /** Bloom an (fällt als Letztes weg, wenn die Pixel-Ratio schon unten ist). */
  bloom = true;
  /** Kantenglättung + Nachschärfen (fällt als Erstes weg). */
  sharp = true;
  private avgFps = 60;
  private lowTime = 0;
  /** Schonfrist (s): Anfangs-Ruckler (Shader, Laden) nicht als Dauerlast werten. */
  private grace = 3;

  constructor(devicePixelRatio: number) {
    this.pixelRatio = Math.min(devicePixelRatio, TUNING.render.maxPixelRatio);
  }

  /** Neue Schonfrist (z. B. beim Run-Start). */
  settle(sec = 2): void {
    this.grace = Math.max(this.grace, sec);
    this.avgFps = 60;
    this.lowTime = 0;
  }

  /** Gibt true zurück, wenn sich die Pixel-Ratio geändert hat. */
  update(realDt: number): boolean {
    if (realDt <= 0) return false;
    if (this.grace > 0) {
      this.grace -= Math.min(realDt, 0.1);
      return false;
    }
    const fps = 1 / realDt;
    // Gleitender Mittelwert (~0,5 s)
    const k = Math.min(1, realDt * 2);
    this.avgFps += (fps - this.avgFps) * k;
    if (this.avgFps < TUNING.render.lowFps) {
      this.lowTime += realDt;
      if (this.lowTime >= TUNING.render.lowFpsDuration && this.sharp) {
        this.sharp = false;
        this.lowTime = 0;
        this.avgFps = 60;
        return false;
      }
      if (this.lowTime >= TUNING.render.lowFpsDuration && this.pixelRatio > TUNING.render.minPixelRatio) {
        this.pixelRatio = Math.max(TUNING.render.minPixelRatio, this.pixelRatio - TUNING.render.pixelRatioStep);
        this.lowTime = 0;
        this.avgFps = 60; // neu messen
        return true;
      }
      if (this.lowTime >= TUNING.render.lowFpsDuration && this.bloom) {
        this.bloom = false;
        this.lowTime = 0;
        this.avgFps = 60;
      }
    } else {
      this.lowTime = 0;
    }
    return false;
  }
}
