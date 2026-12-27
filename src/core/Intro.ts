// Zeitplan der Startanimation: Hinter der Figur reißt die Welt auf → Sog nach hinten → derselbe Flug durch den
// Riss wie zwischen den Welten → Sprung → Landung = Spielbeginn. Reine Rechnung; alle Wege sind exakt.
import { TUNING } from '../config/tuning';
import { area, smooth } from './RiftRide';

const I = TUNING.intro;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export type IntroPhase = 'crack' | 'pull' | 'rift' | 'drop' | 'done';

const END = I.exitAt + I.drop;

export class Intro {
  t = 0;
  /** Kurzfassung für „Nochmal“: beginnt schon im Riss, kurz vor dem Katapult. */
  short = false;
  private knots: [number, number][] = [[0, 0]];

  begin(short: boolean, base: number): void {
    this.short = short;
    this.t = short ? I.exitAt - I.retry : 0;
    const pull = (2 * I.gateAt) / (I.enterAt - I.pullAt);
    this.knots = [[0, 0], [I.pullAt, 0], [I.enterAt, pull], [I.enterAt + I.brake, I.slow], [I.exitAt - I.push, I.slow], [I.exitAt, I.speed], [END, base]];
  }

  get end(): number {
    return END;
  }
  get left(): number {
    return END - this.t;
  }

  get phase(): IntroPhase {
    const t = this.t;
    return t >= END ? 'done' : t >= I.exitAt ? 'drop' : t >= I.enterAt ? 'rift' : t >= I.pullAt ? 'pull' : 'crack';
  }

  /** Zurückgelegter Weg (m) seit Beginn der langen Fassung. */
  travel(t: number): number {
    return area(this.knots, t);
  }

  /** Dem Vorspiel folgen: Zeitschritt sanft strecken oder stauchen, bis Bild und Ton übereinander liegen. */
  follow(dt: number, music: number | null): number {
    if (music === null) return dt;
    const F = TUNING.leadIn;
    return dt * Math.min(F.maxRate, Math.max(F.minRate, 1 + (music - this.t) * F.follow));
  }

  /** Einen Schritt weiter; Rückgabe = Weg in diesem Schritt (m). */
  step(dt: number): number {
    const from = this.travel(this.t);
    this.t = Math.min(END, this.t + dt);
    return this.travel(this.t) - from;
  }

  /** Weg bis zur Landung (m). */
  get distanceLeft(): number {
    return this.travel(END) - this.travel(this.t);
  }

  /** Tempo der Welt (m/s). */
  get speed(): number {
    for (let i = 1; i < this.knots.length; i++) {
      const [x0, y0] = this.knots[i - 1];
      const [x1, y1] = this.knots[i];
      if (this.t <= x1) return y0 + ((y1 - y0) * (this.t - x0)) / (x1 - x0);
    }
    return this.knots[this.knots.length - 1][1];
  }

  /** Eingang des Risses hinter der Figur (z, m). */
  get mouth(): number {
    return this.travel(this.t) - I.gateAt;
  }

  /** 0..1: wie weit er aufgerissen ist (springt leicht über). */
  get open(): number {
    const k = clamp01((this.t - I.crackAt) / I.crackTime);
    return k <= 0 ? 0 : I.open * (1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
  }

  /** 0..1: Kamera gleitet vom Titelbild an ihren Platz hinter der Figur. */
  get camera(): number {
    return this.short ? 1 : smooth((this.t - I.pullAt) / (I.enterAt + I.camLate - I.pullAt));
  }

  /** 0..1: Figur dreht sich im Riss nach vorn. */
  get turn(): number {
    return this.short ? 1 : smooth((this.t - I.enterAt) / I.turnTime);
  }

  /** 0..1 im Sprung. */
  get dropK(): number {
    return clamp01((this.t - I.exitAt) / I.drop);
  }

  /** Sprunghöhe (m). */
  get y(): number {
    const k = this.dropK;
    return 4 * I.height * k * (1 - k);
  }

  /** Vorsprung der Figur vor der Kamera (−): wird erst ruckartig weggezogen, die Kamera holt im Riss auf. */
  get z(): number {
    if (this.short || this.t < I.pullAt) return 0;
    const go = clamp01((this.t - I.pullAt) / (I.enterAt - I.pullAt));
    return -I.lead * go * go * (1 - smooth((this.t - I.enterAt) / I.turnTime));
  }
}
