// Endgegner des Nexus: Lebensleiste, Schaden, Sieg. Reine Logik, ohne Optik.
import { TUNING } from '../config/tuning';

const B = TUNING.boss;

export type BossHit = 'none' | 'hit' | 'dead';

export class Boss {
  /** Lebenspunkte 0..1. */
  hp = 1;
  active = false;
  /** Finale: der Panzer ist gebrochen, Treffer zählen viel mehr. So endet der Kampf fast immer im Höhepunkt der Musik. */
  exposed = false;
  /** So oft schon besiegt in diesem Run (→ zäher). */
  wins = 0;
  /** 0..1: wie „da“ er ist (nach dem Sieg verlischt er weich). */
  presence = 0;
  /** 0..1: Aufblitzen nach einem Treffer. */
  flash = 0;

  get alive(): boolean {
    return this.active && this.hp > 0;
  }

  reset(): void {
    this.hp = 1;
    this.active = false;
    this.wins = 0;
    this.exposed = false;
    this.presence = 0;
    this.flash = 0;
  }

  /** Neue Runde: erwacht neu, wenn er besiegt oder nicht da war; sonst geht der Kampf mit der alten Leiste weiter. true = neu erwacht. */
  enter(here: boolean): boolean {
    const fresh = here && (!this.active || this.hp <= 0);
    if (fresh) this.hp = 1;
    this.active = here;
    return fresh;
  }

  /** Treffer aus dem Spiel: vor dem Finale dämpft der Panzer. */
  strike(amount: number): BossHit {
    return this.damage(amount * (this.exposed ? B.exposed : B.armored));
  }

  damage(amount: number): BossHit {
    if (!this.alive) return 'none';
    this.hp -= amount / (1 + this.wins * B.tougher);
    if (this.hp > 1e-6) {
      this.flash = 1;
      return 'hit';
    }
    this.hp = 0;
    this.flash = 1;
    this.wins++;
    return 'dead';
  }

  heal(): void {
    if (this.alive) this.hp = Math.min(1, this.hp + B.healOnCrash);
  }

  update(dt: number): void {
    const target = this.alive ? 1 : 0;
    this.presence += (target - this.presence) * (1 - Math.exp(-2.5 * dt));
    this.flash = Math.max(0, this.flash - dt * 2.5);
  }
}
