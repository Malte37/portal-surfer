// Zeitplan der Startanimation: Ausholen (Portal reißt auf) → Schub durch den Tunnel → Sprung → Landung = Spielbeginn.
// Reine Rechnung ohne Optik; alle Wege sind exakt, damit die Strecke bei der Landung auf den Zentimeter stimmt.
import { TUNING } from '../config/tuning';

const I = TUNING.intro;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (x: number): number => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

export type IntroPhase = 'charge' | 'dash' | 'drop' | 'done';

export class Intro {
  t = 0;
  /** Kurzfassung für „Nochmal“: beginnt schon im Tunnel. */
  short = false;
  private base = 0;

  begin(short: boolean, base: number): void {
    this.t = 0;
    this.short = short;
    this.base = base;
  }

  get dashAt(): number {
    return this.short ? 0 : I.charge;
  }
  get dropAt(): number {
    return this.short ? I.retryTunnel : I.charge + I.dash;
  }
  get end(): number {
    return this.dropAt + I.drop;
  }
  get left(): number {
    return this.end - this.t;
  }

  get phase(): IntroPhase {
    if (this.t >= this.end) return 'done';
    return this.t >= this.dropAt ? 'drop' : this.t >= this.dashAt ? 'dash' : 'charge';
  }

  /** Zurückgelegter Weg (m) bis zur Zeit t. */
  travel(t: number): number {
    const u = Math.min(t, this.dropAt) - this.dashAt;
    if (u <= 0) return 0;
    const r = this.short ? 0 : I.ramp;
    const dash = u < r ? (I.speed * u * u) / (2 * r) : I.speed * (u - r / 2);
    const k = clamp01((t - this.dropAt) / I.drop);
    return dash + this.base * I.drop * k + ((I.speed - this.base) * I.drop * (1 - (1 - k) ** 3)) / 3;
  }

  /** Einen Schritt weiter; Rückgabe = Weg in diesem Schritt (m). */
  step(dt: number): number {
    const from = this.travel(this.t);
    this.t = Math.min(this.end, this.t + dt);
    return this.travel(this.t) - from;
  }

  /** Weg bis zur Landung (m). */
  get distanceLeft(): number {
    return this.travel(this.end) - this.travel(this.t);
  }

  /** Tempo der Welt (m/s). */
  get speed(): number {
    const u = this.t - this.dashAt;
    if (u < 0) return 0;
    if (this.t < this.dropAt) return this.short ? I.speed : I.speed * Math.min(1, u / I.ramp);
    return this.base + (I.speed - this.base) * (1 - this.dropK) ** 2;
  }

  /** Mündung des Tunnels beim Start (z, m) und seine Länge: er endet genau, wenn der Sprung beginnt. */
  get mouth(): number {
    return this.short ? I.retryMouth : -I.gateAt;
  }
  get tunnelLength(): number {
    return this.travel(this.dropAt) + this.mouth;
  }

  /** 0..1: wie weit das Portal offen ist (springt leicht über). */
  get open(): number {
    if (this.short) return 1;
    const k = clamp01((this.t - I.openAt) / I.openTime);
    return k <= 0 ? 0 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
  }

  /** 0..1: Kamera gleitet vom Titelbild hinter die Figur. */
  get camera(): number {
    return this.short ? 1 : smooth(this.t / (I.charge + I.camLate));
  }

  /** 0..1: Schub (Düsen, Haltung). */
  get thrust(): number {
    if (this.t < this.dashAt) return 0;
    return this.t < this.dropAt ? smooth((this.t - this.dashAt) / I.ramp) : 1 - smooth(this.dropK * 2);
  }

  /** 0..1 im Sprung. */
  get dropK(): number {
    return clamp01((this.t - this.dropAt) / I.drop);
  }

  /** Sprunghöhe (m). */
  get y(): number {
    const k = this.dropK;
    return 4 * I.height * k * (1 - k);
  }

  /** Versatz der Figur nach vorn (−) oder hinten (+): weicht zurück, schießt davon, Kamera holt auf. */
  get z(): number {
    if (this.t < this.dashAt) return I.pull * smooth(this.t / I.charge);
    const go = this.short ? 1 : smooth((this.t - this.dashAt) / I.ramp);
    return (I.pull + (-I.lunge - I.pull) * go) * (1 - smooth(this.dropK));
  }
}
