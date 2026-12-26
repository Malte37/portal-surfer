import { describe, expect, it } from 'vitest';
import { BossRig } from '../src/world/BossRig';
import type { Obstacle } from '../src/world/ObstacleField';

const claw = (): Obstacle => ({ type: 'claw', z: -95, x: 0, lane: 1, gearLane: 1, length: 4, active: true, hit: false, struck: false, smashT: -1, dim: 'both' }) as unknown as Obstacle;

function run(rig: BossRig, secs: number, list: Obstacle[], alive = true, speed = 0): void {
  for (let i = 0; i < secs * 60; i++) {
    for (const o of list) o.z += speed / 60;
    rig.update(1 / 60, i / 24, list, speed, alive, alive ? 1 : 0, 0);
  }
}

describe('Boss-Figur', () => {
  it('schlägt für eine Kralle genau einmal zu und zieht die Hand zurück', () => {
    const rig = new BossRig();
    rig.prepare();
    rig.wake(false);
    run(rig, 0.5, []);
    run(rig, 3, [claw()], true, 25);
    expect(rig.events.slams).toBe(1);
    expect(rig.armModes.every((m) => m === 'idle' || m === 'back')).toBe(true);
  });
  it('explodiert nach dem Todestreffer genau einmal, erst nach dem Aufbäumen', () => {
    const rig = new BossRig();
    rig.prepare();
    rig.wake(false);
    run(rig, 0.5, []);
    rig.die();
    run(rig, 1, [], false);
    expect(rig.events.exploded).toBe(false);
    run(rig, 1.2, [], false);
    expect(rig.events.exploded).toBe(true);
    rig.events.exploded = false;
    run(rig, 6, [], false);
    expect(rig.events.exploded).toBe(false);
    expect(rig.root.visible).toBe(false);
  });
});
