import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/config/tuning';
import { Intro } from '../src/core/Intro';
import { LEAD_BEATS } from '../src/audio/LeadIn';
import { SECONDS_PER_BEAT } from '../src/config/tuning';

const V = TUNING.intro;

function run(short: boolean, dt: number): { dist: number; dists: number[]; intro: Intro } {
  const intro = new Intro();
  intro.begin(short, 18);
  let dist = 0;
  const dists = [intro.distanceLeft];
  for (let i = 0; i < 2000 && intro.phase !== 'done'; i++) {
    const dz = intro.step(dt);
    expect(dz).toBeGreaterThanOrEqual(0);
    dist += dz;
    dists.push(dist + intro.distanceLeft);
  }
  return { dist, dists, intro };
}

describe('Startanimation', () => {
  for (const short of [false, true]) {
    const name = short ? 'kurz' : 'lang';
    it(`${name}: gleiche Strecke bei jeder Bildrate, Restweg stimmt immer`, () => {
      const a = run(short, 1 / 60);
      const b = run(short, 1 / 27);
      expect(a.dist).toBeCloseTo(b.dist, 6);
      for (const d of [...a.dists, ...b.dists]) expect(d).toBeCloseTo(a.dist, 6);
    });
    it(`${name}: endet am Boden, in der Spurmitte, nach vorn gedreht und im Tempo des Laufs`, () => {
      const { intro } = run(short, 1 / 60);
      expect(intro.left).toBe(0);
      expect(intro.y).toBeCloseTo(0, 6);
      expect(intro.z).toBeCloseTo(0, 6);
      expect(intro.speed).toBeCloseTo(18, 6);
      expect(intro.camera).toBe(1);
      expect(intro.turn).toBe(1);
    });
  }
  it('der Riss erreicht ihn genau beim Eintauchen, vorher wird er weggezogen', () => {
    const intro = new Intro();
    intro.begin(false, 18);
    expect(intro.mouth).toBeCloseTo(-V.gateAt);
    intro.step(V.pullAt);
    expect(intro.mouth).toBeCloseTo(-V.gateAt);
    expect(intro.z).toBeCloseTo(0);
    intro.step(V.enterAt - V.pullAt);
    expect(intro.mouth).toBeCloseTo(0);
    expect(intro.z).toBeCloseTo(-V.lead);
  });
  it('bleibt kurz', () => {
    expect(run(false, 1 / 60).intro.end).toBeLessThan(4);
    const s = new Intro();
    s.begin(true, 18);
    expect(s.left).toBeLessThan(1.6);
  });
  it('alle Ereignisse liegen auf Schlägen des Vorspiels', () => {
    expect(LEAD_BEATS).toBeCloseTo(9, 6);
    for (const t of [V.pullAt, V.enterAt, V.exitAt, V.exitAt + V.drop, V.exitAt - V.retry]) {
      const beat = t / SECONDS_PER_BEAT;
      expect(Math.abs(beat - Math.round(beat))).toBeLessThan(1e-6);
    }
  });
  it('folgt dem Ton: spät, zu früh oder springend, bei der Landung liegen beide übereinander', () => {
    for (const [late, dt] of [[0.45, 1 / 60], [0.2, 1 / 30], [-0.1, 1 / 120]] as const) {
      const intro = new Intro();
      intro.begin(false, 18);
      let music = -late;
      while (intro.phase !== 'done') {
        const from = intro.t;
        intro.step(intro.follow(dt, Math.max(0, music)));
        expect(intro.t).toBeGreaterThan(from);
        music += dt;
      }
      expect(Math.abs(music - intro.end)).toBeLessThan(dt * 1.5);
    }
  });
});
