// Dynamische Auflösung: senkt die Szenen-Auflösung in kleinen Stufen, wenn das iPhone nicht nachkommt,
// und holt sie zurück, sobald wieder Luft ist. Kantenglättung bleibt immer an (auf iPhone-GPUs fast gratis).
import { TUNING } from '../config/tuning';

const A = TUNING.render.auto;
/** Letzte Stufe: kleinste Auflösung und zusätzlich ohne Bloom. */
const LAST = A.scales.length;

export class AutoQuality {
  /** Feste Auflösung der Leinwand (ändert sich nie, das würde stocken). */
  readonly maxPixelRatio: number;
  private level = 0;
  /** Bildrate, die das Gerät hergibt: 60, im Stromsparmodus 30. */
  private target = 60;
  /** Läuft gerade der Test „bremst die Grafik oder der Stromsparmodus?“ */
  private probing = false;
  /** Schonfrist (s): Anfangs-Ruckler (Shader, Laden) nicht als Dauerlast werten. */
  private grace = 3;
  // Messfenster
  private time = 0;
  private frames = 0;
  private near30 = 0;
  private slowWindows = 0;
  /** Sekunden ohne Probleme und nötige Wartezeit bis zum nächsten Hochschalten. */
  private good = 0;
  private wait: number = A.raiseAfter;
  private sinceRaise = Infinity;

  constructor(devicePixelRatio: number) {
    this.maxPixelRatio = Math.min(devicePixelRatio, TUNING.render.maxPixelRatio);
  }

  /** Anteil der Leinwand-Auflösung, mit dem die Szene gezeichnet wird. */
  get scale(): number {
    return A.scales[Math.min(this.level, LAST - 1)];
  }

  get pixelRatio(): number {
    return this.maxPixelRatio * this.scale;
  }

  /** Das System begrenzt auf 30 Bilder (Stromsparmodus). */
  get lowRate(): boolean {
    return this.target === 30;
  }

  get bloom(): boolean {
    return this.level < LAST;
  }

  /** Neue Schonfrist (z. B. beim Run-Start). */
  settle(sec = 2): void {
    this.grace = Math.max(this.grace, sec);
    this.resetWindow();
    this.slowWindows = 0;
  }

  private resetWindow(): void {
    this.time = this.frames = this.near30 = 0;
  }

  update(realDt: number): void {
    if (realDt <= 0) return;
    if (this.grace > 0) {
      this.grace -= Math.min(realDt, 0.1);
      return;
    }
    this.time += realDt;
    this.frames++;
    if (realDt > 0.03 && realDt < 0.037) this.near30++;
    if (this.time < A.window) return;
    const fps = this.frames / this.time;
    const steady30 = this.near30 / this.frames > 0.85;
    const span = this.time;
    this.resetWindow();
    this.judge(fps, steady30, span);
  }

  private judge(fps: number, steady30: boolean, span: number): void {
    if (this.probing) {
      this.probing = false;
      if (steady30) {
        // Kleinste Auflösung hilft nicht: Das System begrenzt auf 30 Bilder – dann lieber volle Schärfe
        this.target = 30;
        this.level = 0;
        this.good = 0;
        return;
      }
    }
    if (this.target === 30 && fps > 36) this.target = 60;
    this.sinceRaise += span;
    if (fps < this.target * A.slowBelow) {
      this.good = 0;
      if (++this.slowWindows < 2) return;
      this.slowWindows = 0;
      // Hochschalten war zu früh: beim nächsten Mal länger warten
      if (this.sinceRaise < 6) this.wait = Math.min(A.raiseMax, this.wait * 2);
      this.sinceRaise = Infinity;
      if (steady30 && this.target === 60) {
        this.probing = this.level < LAST;
        if (!this.probing) this.target = 30;
        this.level = LAST;
      } else this.level = Math.min(LAST, this.level + (fps < this.target * 0.7 ? 2 : 1));
      return;
    }
    this.slowWindows = 0;
    this.good += span;
    if (this.level > 0 && fps > this.target * 0.96 && this.good >= this.wait) {
      this.level--;
      this.good = 0;
      this.sinceRaise = 0;
    }
  }
}
