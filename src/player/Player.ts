// Spielerlogik: Spur, Sprung, schnelle Landung, Crash, Unverwundbarkeit.
import { TUNING } from '../config/tuning';

const LANES: readonly number[] = TUNING.lanes.x;
const T = TUNING.jump.airTime;
const H = TUNING.jump.height;
/** Schwerkraft und Absprungtempo aus Luftzeit und Scheitelhöhe. */
export const GRAVITY = (8 * H) / (T * T);
const JUMP_V = (4 * H) / T;
const R = TUNING.ramp;
/** Großer Sprung von der Rampe: eigene Schwerkraft, damit er länger schwebt. */
export const RAMP_GRAVITY = (8 * R.jumpHeight) / (R.airTime * R.airTime);
const RAMP_V = (4 * R.jumpHeight) / R.airTime;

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
  /** Kickflip (Wischen hoch in der Luft): Fortschritt 0..1. */
  flipT = 1;
  /** Tricks im aktuellen Sprung. */
  airTricks = 0;
  /** Bei der Landung: waren alle Drehungen fertig? */
  landedClean = true;
  /** Sprung kam von einer Rampe. */
  bigAir = false;
  /** Bodenhöhe unter dem Board (Rampe), wird pro Frame vom Spiel gesetzt. */
  groundY = 0;
  private gravity = GRAVITY;
  /** true im Frame der Landung. */
  justLanded = false;
  tumble = 0; // verbleibende Tumble-Zeit
  invulnerable = 0;
  private recover = 0; // verbleibende Erholungszeit fürs Tempo
  /** Seitenwand: −1 links, 1 rechts, 0 = auf der Straße. */
  wall = 0;
  /** Fortschritt des Rüberschwingens an die Wand 0..1. */
  wallT = 0;
  private wallFromY = 0;
  private fromX: number = LANES[1];
  private laneT = 1; // Fortschritt des Spurwechsels 0..1
  private laneDir = 0;

  reset(): void {
    this.lane = 1;
    this.x = this.fromX = LANES[1];
    this.y = this.vy = this.tilt = 0;
    this.airborne = this.fastLanding = this.justLanded = false;
    this.airT = 0;
    this.spinT = this.flipT = 1;
    this.spinDir = 0;
    this.airTricks = 0;
    this.landedClean = true;
    this.bigAir = false;
    this.groundY = 0;
    this.gravity = GRAVITY;
    this.tumble = this.invulnerable = this.recover = 0;
    this.laneT = 1;
    this.laneDir = 0;
    this.wall = 0;
    this.wallT = 0;
  }

  /** An die Seitenwand (auch aus der Luft). */
  attachWall(side: -1 | 1): void {
    this.wall = side;
    this.wallT = 0;
    this.fromX = this.x;
    this.wallFromY = this.y;
    this.airborne = this.fastLanding = false;
    this.vy = 0;
    this.laneT = 1;
    this.spinT = this.flipT = 1;
  }

  /** Von der Wand zurück in die Randspur: kleiner Hüpfer. */
  leaveWall(): void {
    if (this.wall === 0) return;
    this.wall = 0;
    this.fromX = this.x;
    this.laneT = 0;
    this.laneDir = 0;
    this.takeOff(TUNING.wallride.hopVel, GRAVITY, false);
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
      this.airTricks++;
    }
    return true;
  }

  /** Mondsprung-Power-up: Faktoren für Höhe und Luftzeit (1 = normal). */
  jumpHeightScale = 1;
  jumpAirScale = 1;

  jump(): boolean {
    if (!this.canAct || this.airborne) return false;
    // Höhe h und Luftzeit t skalieren: v = 4h/t, g = 8h/t²
    const h = this.jumpHeightScale;
    const t = this.jumpAirScale;
    this.takeOff((JUMP_V * h) / t, (GRAVITY * h) / (t * t), false);
    return true;
  }

  /** Abheben von der Rampenkante: großer Sprung. */
  launch(): void {
    if (this.airborne) return;
    this.takeOff(RAMP_V, RAMP_GRAVITY, true);
  }

  private takeOff(v: number, g: number, big: boolean): void {
    this.airborne = true;
    this.airT = 0;
    this.fastLanding = false;
    this.vy = v;
    this.gravity = g;
    this.bigAir = big;
    this.airTricks = 0;
  }

  /** Kleiner Hüpfer (Ende einer Rail). */
  pop(): void {
    if (this.airborne) return;
    this.takeOff(5, GRAVITY, false);
  }

  /** Wischen hoch in der Luft: Kickflip (Board dreht sich unter der Figur). */
  kickflip(): boolean {
    if (!this.airborne || !this.canAct || this.flipT < 1 || this.fastLanding) return false;
    this.flipT = 0;
    this.airTricks++;
    return true;
  }

  /** Wischen runter: in der Luft schnelle Landung (am Boden Boost, siehe Spiel). */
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
    this.justLanded = false;
    if (this.wall !== 0) {
      // An der Wand: weich rüberschwingen, dann gleiten (keine Schwerkraft)
      const W = TUNING.wallride;
      this.wallT = Math.min(1, this.wallT + dt / W.attachTime);
      const k = this.wallT * this.wallT * (3 - 2 * this.wallT);
      this.x = this.fromX + (this.wall * W.rideX - this.fromX) * k;
      this.y = this.wallFromY + (W.rideY - this.wallFromY) * k;
      this.tilt = 0;
      this.tickTimers(dt);
      return;
    }
    if (this.wallT > 0) this.wallT = Math.max(0, this.wallT - dt / TUNING.wallride.attachTime);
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
    if (this.airborne) {
      this.airT += dt;
      this.vy -= this.gravity * dt;
      this.y += this.vy * dt;
      if (this.y <= this.groundY && this.vy <= 0) {
        this.y = this.groundY;
        this.vy = 0;
        this.airborne = false;
        this.fastLanding = false;
        this.justLanded = true;
        // Wer bei der Landung noch dreht, crasht nicht – verliert aber den Trick-Bonus
        const c = TUNING.trick.cleanLanding;
        this.landedClean = this.spinT >= c && this.flipT >= c;
      }
    } else if (this.groundY < this.y - 0.05) {
      // Von der Rampe seitlich runter: kurz fallen statt springen
      this.takeOff(0, GRAVITY, false);
    } else {
      this.y = this.groundY;
    }
    if (this.spinT < 1) {
      // Bei der Landung Drehung schnell zu Ende bringen
      const rate = this.airborne ? 1 / TUNING.trick.spinTime : 8;
      this.spinT = Math.min(1, this.spinT + dt * rate);
    }
    if (this.flipT < 1) {
      const rate = this.airborne ? 1 / TUNING.trick.flipTime : 8;
      this.flipT = Math.min(1, this.flipT + dt * rate);
    }

    this.tickTimers(dt);
  }

  private tickTimers(dt: number): void {
    if (this.tumble > 0) this.tumble = Math.max(0, this.tumble - dt);
    if (this.invulnerable > 0) this.invulnerable = Math.max(0, this.invulnerable - dt);
    if (this.recover > 0) this.recover = Math.max(0, this.recover - dt);
  }
}
