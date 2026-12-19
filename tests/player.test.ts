import { describe, it, expect } from 'vitest';
import { Player } from '../src/player/Player';
import { TUNING } from '../src/config/tuning';

function run(p: Player, seconds: number, step = 1 / 120): void {
  for (let t = 0; t < seconds; t += step) p.update(step);
}

describe('Player', () => {
  it('wechselt die Spur in 0,15 s und neigt sich', () => {
    const p = new Player();
    p.move(1);
    run(p, TUNING.lanes.changeTime / 2);
    expect(p.tilt).toBeGreaterThan(15);
    run(p, TUNING.lanes.changeTime);
    expect(p.x).toBeCloseTo(TUNING.lanes.x[2]);
    expect(p.tilt).toBe(0);
  });

  it('bleibt am Rand', () => {
    const p = new Player();
    p.move(-1);
    expect(p.move(-1)).toBe(false);
    expect(p.lane).toBe(0);
  });

  it('Sprung dauert ca. 0,7 s und erreicht die Scheitelhöhe', () => {
    const p = new Player();
    p.jump();
    let t = 0;
    let maxY = 0;
    const dt = 1 / 240;
    while (p.airborne && t < 2) {
      p.update(dt);
      t += dt;
      maxY = Math.max(maxY, p.y);
    }
    expect(t).toBeCloseTo(TUNING.jump.airTime, 1);
    expect(maxY).toBeCloseTo(TUNING.jump.height, 1);
  });

  it('schnelle Landung verkürzt die Luftzeit', () => {
    const p = new Player();
    p.jump();
    run(p, 0.2);
    p.down();
    run(p, 0.15);
    expect(p.airborne).toBe(false);
  });

  it('Crash: Tempo halbiert, Erholung, Unverwundbarkeit', () => {
    const p = new Player();
    expect(p.crash()).toBe(true);
    expect(p.speedFactor).toBeCloseTo(TUNING.crash.speedFactor);
    expect(p.crash()).toBe(false); // unverwundbar
    expect(p.move(1)).toBe(false); // im Tumble keine Steuerung
    run(p, TUNING.crash.recoverTime + 0.01);
    expect(p.speedFactor).toBe(1);
    expect(p.invulnerable).toBe(0);
    expect(p.crash()).toBe(true);
  });
});
