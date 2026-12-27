import { describe, it, expect } from 'vitest';
import { parseDebugFlags } from '../src/debug/Debug';

describe('parseDebugFlags', () => {
  it('liefert Standardwerte ohne Parameter', () => {
    const f = parseDebugFlags('');
    expect(f).toEqual({ debug: false, god: false, world: null, chunk: null, speed: null, slow: 1, skipTutorial: false, dim: 'A', boost: false, round: 0, fx: true, bend: true, power: null, tunnel: true, intro: true, shiftFx: true, autoPause: true, wallride: true, gear: true, marble: true, roll: true, seesaw: true, trap: true, claw: true, long: true, dancer: true, sweep: true, laser: true, cut: true, wave: true, meteor: true, strike: true, maw: true, cast: null, eggs: true, boss: true, shards: true, gates: true });
  });
  it('liest alle Parameter', () => {
    const f = parseDebugFlags('?debug=1&god=1&world=pixel&chunk=x&speed=30&slow=0.5&skipTutorial=1&dim=b&boost=1&round=2&fx=0&bend=0&power=moon&tunnel=0&intro=0&shiftfx=0&autopause=0&wallride=0&gear=0&marble=0&roll=0&seesaw=0&trap=0&claw=0&long=0&dancer=0&sweep=0&laser=0&cut=0&wave=0&meteor=0&strike=0&maw=0&cast=fist&eggs=0&boss=0&shards=0&gates=0');
    expect(f).toEqual({ debug: true, god: true, world: 'pixel', chunk: 'x', speed: 30, slow: 0.5, skipTutorial: true, dim: 'B', boost: true, round: 2, fx: false, bend: false, power: 1, tunnel: false, intro: false, shiftFx: false, autoPause: false, wallride: false, gear: false, marble: false, roll: false, seesaw: false, trap: false, claw: false, long: false, dancer: false, sweep: false, laser: false, cut: false, wave: false, meteor: false, strike: false, maw: false, cast: 'fist', eggs: false, boss: false, shards: false, gates: false });
  });
  it('ignoriert ungültige Werte', () => {
    const f = parseDebugFlags('?speed=abc&slow=-2');
    expect(f.speed).toBeNull();
    expect(f.slow).toBe(1);
  });
});
