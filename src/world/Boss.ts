// Endgegner des Nexus: ein Kampf in drei Phasen – Lebensleiste, Schaden, Wut, Wertung. Reine Logik, ohne Optik.
import { TUNING } from '../config/tuning';

const B = TUNING.boss;

/** Phasen des Kampfes (jede dauert eine Runde). */
export const BOSS_PHASES = 3;
/** hit = Treffer · break = Panzer dieser Phase gebrochen · brink = am Boden, wartet auf den letzten Schlag · dead = besiegt. */
export type BossHit = 'none' | 'hit' | 'break' | 'brink' | 'dead';
export type Grade = 'S' | 'A' | 'B' | 'C';

export class Boss {
  /** Lebenspunkte 0..1 (ein Drittel je Phase). */
  hp = 1;
  active = false;
  /** 0, 1, 2 – in der Raserei bleibt es bei 2. */
  phase = 0;
  /** Runden über die dritte Phase hinaus: er rast, bis einer fällt. */
  frenzy = 0;
  /** Letzter Schlag erlaubt (Finale der dritten Phase und danach). Vorher fällt er nicht unter `brink`. */
  finale = false;
  /** 0..1: wie weit die Phase schon läuft. Wer schneller ist als der Kampf, trifft erst einmal schwächer – so bricht nichts viel zu früh. */
  pace = 1;
  /** So oft schon besiegt in diesem Run (→ zäher). */
  wins = 0;
  /** 0..1: wie „da“ er ist (nach dem Sieg verlischt er weich). */
  presence = 0;
  /** 0..1: Aufblitzen nach einem Treffer. */
  flash = 0;
  /** 0..1: Wut, weich nachgeführt (Farbe, Glut, Himmel). */
  fury = 0;
  /** Für die Wertung: Kampfzeit (s), Konter getroffen/angeboten, Crashes. */
  time = 0;
  hits = 0;
  offered = 0;
  crashes = 0;
  /** Konter hintereinander ohne Fehler. */
  streak = 0;

  get alive(): boolean {
    return this.active && this.hp > 0;
  }

  /** Bis hierhin geht der Schaden dieser Phase voll durch. */
  get floor(): number {
    return (BOSS_PHASES - 1 - this.phase) / BOSS_PHASES;
  }

  /** Er steht nur noch auf der Kippe: der nächste erlaubte Konter ist der letzte. */
  get onBrink(): boolean {
    return this.alive && this.phase === BOSS_PHASES - 1 && this.hp <= B.brink + 1e-6;
  }

  /** So viele Drittel sind schon weg (= abgesprungene Panzerstufen). */
  get broken(): number {
    return Math.min(BOSS_PHASES - 1, Math.floor((1 - this.hp) * BOSS_PHASES + 1e-6));
  }

  reset(): void {
    this.hp = 1;
    this.active = this.finale = false;
    this.wins = this.phase = this.frenzy = 0;
    this.presence = this.flash = this.fury = 0;
    this.clearStats();
  }

  private clearStats(): void {
    this.time = this.hits = this.offered = this.crashes = this.streak = 0;
  }

  /** Neue Runde: round = wievielte Boss-Runde hintereinander (−1 = andere Welt). true = neu erwacht. */
  enter(round: number): boolean {
    const here = round >= 0;
    const fresh = here && (!this.active || (this.hp <= 0 && round === 0));
    if (fresh) {
      // Direkt in einer späteren Phase eingestiegen (Debug): das Leben passt dazu
      this.hp = 1 - Math.min(BOSS_PHASES - 1, round) / BOSS_PHASES;
      this.fury = 0;
      this.clearStats();
    }
    this.active = here;
    this.phase = Math.min(BOSS_PHASES - 1, Math.max(0, round));
    this.frenzy = Math.max(0, round - BOSS_PHASES + 1);
    this.finale = this.frenzy > 0;
    return fresh;
  }

  /** Konter-Tor durchfahren: der Speer ist unterwegs. Serie zählt hoch. */
  counter(): void {
    this.hits++;
    this.offered++;
    this.streak++;
  }

  /** Konter-Tor verpasst: kostet nichts, nur die Serie. */
  miss(): void {
    this.offered++;
    this.streak = 0;
  }

  /** Schaden eines Konters (Serie und Raserei machen ihn stärker). */
  get spear(): number {
    return B.spear * (1 + Math.min(B.streakMax, Math.max(0, this.streak - 2)) * B.streakBonus) * (this.frenzy > 0 ? B.frenzyDamage : 1);
  }

  /**
   * Schaden. Jede Phase hat ihr Drittel: ist es leer, bricht der Panzer, und bis zur nächsten Phase geht nur noch wenig durch.
   * lethal: nur ein Konter im Finale kann ihn wirklich fällen.
   */
  damage(amount: number, lethal = false): BossHit {
    if (!this.alive) return 'none';
    let left = amount / (1 + this.wins * B.tougher);
    const before = this.hp;
    this.flash = 1;
    const line = (BOSS_PHASES - this.phase - Math.min(1, B.paceFrom + B.paceRate * this.pace)) / BOSS_PHASES;
    const onPace = Math.max(0, before - line);
    if (left > onPace) left = onPace + (left - onPace) * B.paceSoft;
    if (this.phase < BOSS_PHASES - 1) {
      const full = Math.max(0, before - this.floor);
      if (left > full) left = full + (left - full) * B.spill;
      this.hp = Math.max(this.floor - B.spillMax, before - left);
      // Schon aus der letzten Phase übrig gebliebenes Leben ist kein Grund, unter die Grenze zu heilen
      if (this.hp > before) this.hp = before;
      return before > this.floor + 1e-9 && this.hp <= this.floor + 1e-9 ? 'break' : 'hit';
    }
    if (before - left > (lethal && this.finale ? 1e-6 : B.brink)) {
      this.hp = before - left;
      return 'hit';
    }
    if (lethal && this.finale) {
      this.hp = 0;
      this.wins++;
      return 'dead';
    }
    this.hp = Math.min(before, B.brink);
    return before > B.brink + 1e-6 ? 'brink' : 'hit';
  }

  /** Crash: Serie weg, er erholt sich etwas (nie über die Grenze seiner Phase hinaus). */
  crash(): void {
    if (!this.alive) return;
    this.crashes++;
    this.streak = 0;
    const cap = (BOSS_PHASES - this.phase) / BOSS_PHASES;
    this.hp = Math.max(this.hp, Math.min(cap, this.hp + B.healOnCrash));
  }

  /** Note für den Sieg-Bildschirm. */
  get grade(): Grade {
    const rate = this.offered ? this.hits / this.offered : 0;
    for (const [g, minRate, maxCrashes] of B.grades) if (rate >= minRate && this.crashes <= maxCrashes) return g;
    return 'C';
  }

  update(dt: number): void {
    const target = this.alive ? 1 : 0;
    this.presence += (target - this.presence) * (1 - Math.exp(-2.5 * dt));
    this.flash = Math.max(0, this.flash - dt * 2.5);
    if (this.alive) this.time += dt;
    const F = B.fury;
    const want = this.alive ? Math.min(1, this.phase * F.phase + (1 - this.hp) * F.hurt + (this.frenzy > 0 ? F.frenzy : 0)) : 0;
    this.fury += (want - this.fury) * (1 - Math.exp(-F.rate * dt));
  }
}
