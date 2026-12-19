// Spielerlogik: Spur, Sprung, schnelle Landung, Crash, Unverwundbarkeit.
import { TUNING } from '../config/tuning';

const LANES: readonly number[] = TUNING.lanes.x;
const T = TUNING.jump.airTime;
const H = TUNING.jump.height;
/** Schwerkraft und Absprungtempo aus Luftzeit und Scheitelhöhe. */
export const GRAVITY = (8 * H) / (T * T);
const JUMP_V = (4 * H) / T;

export class Player {
  lane = 1;
  x: number = LANES[1];
  y = 0;
  vy = 0;
  /** Schräglage in Grad (positiv = nach rechts geneigt). */
  tilt = 0;
  airborne = false;
  /** Zeit seit Absprung (s). */
  airT = 0;
  fastLanding = false;
  /** Trick-Drehung beim Wischen in der Luft: Fortschritt 0..1, Richtung. */
  spinT = 1;
  spinDir = 0;
  /** true im Frame der Landung. */
  justLanded = false;
  tumble = 0; // verbleibende Tumble-Zeit
  invulnerable = 0;
  private recover = 0; // verbleibende Erholungszeit fürs Tempo
  private fromX: number = LANES[1];
  private laneT = 1; // Fortschritt des Spurwechsels 0..1
  private laneDir = 0;

  reset(): void {
    this.lane = 1;
    this.x = this.fromX = LANES[1];
    this.y = this.vy = this.tilt = 0;
    this.airborne = this.fastLanding = this.justLanded = false;
    this.airT = 0;
    this.spinT = 1;
    this.spinDir = 0;
    this.tumble = this.invulnerable = this.recover = 0;
    this.laneT = 1;
    this.laneDir = 0;
  }

  get canAct(): boolean {
    return this.tumble <= 0;
  }

  /** Tempo-Faktor nach Crash: 0,5 → 1 innerhalb der Erholungszeit. */
  get speedFactor(): number {
    if (this.recover <= 0) return 1;
    const f = TUNING.crash.speedFactor;
    return f + (1 - f) * (1 - this.recover / TUNING.crash.recoverTime);
  }

  /** Spur, deren Mitte dem Board am nächsten ist (für Kollision). */
  get occupiedLane(): number {
    let best = 0;
    for (let i = 1; i < LANES.length; i++) {
      if (Math.abs(LANES[i] - this.x) < Math.abs(LANES[best] - this.x)) best = i;
    }
    return best;
  }

  move(dir: -1 | 1): boolean {
    if (!this.canAct) return false;
    const target = this.lane + dir;
    if (target < 0 || target >= LANES.length) return false;
    this.lane = target;
    this.fromX = this.x;
    this.laneT = 0;
    this.laneDir = dir;
    if (this.airborne) {
      // In der Luft: Spurwechsel + Trick-Drehung
      this.spinT = 0;
      this.spinDir = dir;
    }
    return true;
  }

  jump(): boolean {
    if (!this.canAct || this.airborne) return false;
    this.airborne = true;
    this.airT = 0;
    this.fastLanding = false;
    this.vy = JUMP_V;
    return true;
  }

  /** Wischen runter: in der Luft schnelle Landung (am Boden später Boost). */
  down(): boolean {
    if (!this.airborne) return false;
    this.vy = Math.min(this.vy, -TUNING.jump.fastLandSpeed);
    this.fastLanding = true;
    return true;
  }

  /** Gibt false zurück, wenn der Spieler gerade unverwundbar ist. */
  crash(): boolean {
    if (this.invulnerable > 0) return false;
    this.tumble = TUNING.crash.tumble;
    this.invulnerable = TUNING.crash.invulnerable;
    this.recover = TUNING.crash.recoverTime;
    return true;
  }

  update(dt: number): void {
    // Spurwechsel mit weicher Kurve
    if (this.laneT < 1) {
      this.laneT = Math.min(1, this.laneT + dt / TUNING.lanes.changeTime);
      const k = this.laneT * this.laneT * (3 - 2 * this.laneT);
      this.x = this.fromX + (LANES[this.lane] - this.fromX) * k;
      this.tilt = this.laneDir * TUNING.lanes.maxTilt * Math.sin(Math.PI * this.laneT);
    } else {
      this.x = LANES[this.lane];
      this.tilt = 0;
    }

    // Sprung
    this.justLanded = false;
    if (this.airborne) {
      this.airT += dt;
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.airborne = false;
        this.fastLanding = false;
        this.justLanded = true;
      }
    }
    if (this.spinT < 1) {
      // Bei der Landung Drehung schnell zu Ende bringen
      const rate = this.airborne ? 1 / TUNING.trick.spinTime : 8;
      this.spinT = Math.min(1, this.spinT + dt * rate);
    }

    if (this.tumble > 0) this.tumble = Math.max(0, this.tumble - dt);
    if (this.invulnerable > 0) this.invulnerable = Math.max(0, this.invulnerable - dt);
    if (this.recover > 0) this.recover = Math.max(0, this.recover - dt);
  }
}
