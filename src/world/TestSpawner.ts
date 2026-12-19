// Vorläufiger Zufalls-Spawner für M1 (wird in M3 durch Chunks ersetzt).
import { SECONDS_PER_BEAT, TUNING } from '../config/tuning';
import type { ObstacleType } from './Collision';

export type SpawnFn = (type: ObstacleType, lanes: number, length: number) => void;

const ALL = 7;
const single = (lane: number): number => 1 << lane;

export class TestSpawner {
  private timer: number = TUNING.testSpawner.startDelay;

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
    this.spawnPattern(speed);
    const { minBeats, maxBeats } = TUNING.testSpawner;
    const beats = minBeats + Math.floor(this.rnd() * (maxBeats - minBeats + 1));
    this.timer += beats * SECONDS_PER_BEAT;
  }

  /** Ein Muster – immer mit mindestens einem Ausweg. */
  spawnPattern(speed: number): void {
    const lane = Math.floor(this.rnd() * 3);
    const beatLen = SECONDS_PER_BEAT * speed;
    switch (Math.floor(this.rnd() * 6)) {
      case 0:
        this.spawn('wall', single(lane), 0);
        break;
      case 1:
        this.spawn('wall', ALL & ~single(lane), 0); // eine Spur frei
        break;
      case 2:
        this.spawn('low', this.rnd() < 0.5 ? ALL : single(lane), 0);
        break;
      case 3:
        this.spawn('gap', single(lane), beatLen * (1 + Math.floor(this.rnd() * 2)));
        break;
      case 4:
        this.spawn('gap', ALL, beatLen * 0.75); // über alle Spuren: springen
        break;
      default:
        // Zwei Wände, in der freien Spur eine niedrige Barriere
        this.spawn('wall', ALL & ~single(lane), 0);
        this.spawn('low', single(lane), 0);
    }
  }
}
