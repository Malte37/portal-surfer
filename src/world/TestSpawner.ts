// Vorläufiger Zufalls-Spawner für M1/M2 (wird in M3 durch Chunks ersetzt).
import { SECONDS_PER_BEAT, TUNING } from '../config/tuning';
import type { Dim, DimTag, ObstacleType } from './Collision';

/** offsetBeats: Abstand hinter dem Musteranfang (in Beats). */
export type SpawnFn = (type: ObstacleType, lanes: number, dim: DimTag, length: number, offsetBeats: number) => void;

const ALL = 7;
const single = (lane: number): number => 1 << lane;
const other = (d: Dim): Dim => (d === 'A' ? 'B' : 'A');

/** Gewichte der Muster: Index = Muster-Nr. */
const WEIGHTS = [1, 1, 1, 1, 0.7, 0.7, 2, 1.2, 1.2, 0.8, 1];

export class TestSpawner {
  private timer: number = TUNING.testSpawner.startDelay;
  /** Debug: nur Riss-Wände. */
  riftOnly = false;

  constructor(
    private readonly spawn: SpawnFn,
    private readonly rnd: () => number = Math.random,
  ) {}

  reset(): void {
    this.timer = TUNING.testSpawner.startDelay;
  }

  update(dt: number, speed: number): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    const len = this.spawnPattern(speed);
    const { minBeats, maxBeats } = TUNING.testSpawner;
    const rest = minBeats + Math.floor(this.rnd() * (maxBeats - minBeats + 1));
    this.timer += (len + rest) * SECONDS_PER_BEAT;
  }

  private pick(): number {
    if (this.riftOnly) return this.rnd() < 0.5 ? 6 : 7;
    let total = 0;
    for (const w of WEIGHTS) total += w;
    let r = this.rnd() * total;
    for (let i = 0; i < WEIGHTS.length; i++) {
      r -= WEIGHTS[i];
      if (r < 0) return i;
    }
    return 0;
  }

  /** Ein Muster – immer mit mindestens einem Ausweg. Gibt die Länge in Beats zurück. */
  spawnPattern(speed: number, pattern = this.pick()): number {
    const lane = Math.floor(this.rnd() * 3);
    const d: Dim = this.rnd() < 0.5 ? 'A' : 'B';
    const beatLen = SECONDS_PER_BEAT * speed;
    const s = this.spawn;
    switch (pattern) {
      case 0:
        s('wall', single(lane), 'both', 0, 0);
        return 0;
      case 1:
        s('wall', ALL & ~single(lane), 'both', 0, 0); // eine Spur frei
        return 0;
      case 2:
        s('low', this.rnd() < 0.5 ? ALL : single(lane), 'both', 0, 0);
        return 0;
      case 3:
        s('gap', single(lane), 'both', beatLen * (1 + Math.floor(this.rnd() * 2)), 0);
        return 1;
      case 4:
        s('gap', ALL, 'both', beatLen * 0.75, 0); // über alle Spuren: springen
        return 1;
      case 5:
        // Zwei Wände, in der freien Spur eine niedrige Barriere
        s('wall', ALL & ~single(lane), 'both', 0, 0);
        s('low', single(lane), 'both', 0, 0);
        return 0;
      case 6:
        // Riss-Wand: nur Dimensionswechsel hilft
        s('riftwall', ALL, d, 0, 0);
        return 0;
      case 7:
        // Doppelwechsel: Riss-Wand A, 2 Beats später Riss-Wand B
        s('riftwall', ALL, d, 0, 0);
        s('riftwall', ALL, other(d), 0, 2);
        return 2;
      case 8:
        // Geteilte Wände: in d ist nur „lane“ frei, in der anderen nur „lane“ blockiert
        s('wall', ALL & ~single(lane), d, 0, 0);
        s('wall', single(lane), other(d), 0, 0);
        return 0;
      case 9:
        // Lange Lücke über alle Spuren in d (nicht springbar), in der anderen eine Barriere
        s('gap', ALL, d, beatLen * 3, 0);
        s('low', single(lane), other(d), 0, 1);
        return 3;
      default:
        // Riss-Wand + Wände in der anderen Dimension: Wechsel UND richtige Spur
        s('riftwall', ALL, d, 0, 0);
        s('wall', ALL & ~single(lane), other(d), 0, 0);
        return 0;
    }
  }
}
