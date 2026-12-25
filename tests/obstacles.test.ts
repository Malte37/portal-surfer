import { describe, expect, it } from 'vitest';
import { ObstacleField } from '../src/world/ObstacleField';
import { TUNING } from '../src/config/tuning';
import { WORLDS } from '../src/world/worlds';

// Pools legen bei Bedarf Teile nach – auch die müssen das Aussehen der aktuellen Welt haben (sonst unsichtbare Gefahr).
describe('Hindernisse nach einem Weltwechsel', () => {
  const kinds = ['gear', 'marble', 'seesaw', 'trap', 'claw', 'mover', 'riftwall', 'tentacle'] as const;
  for (const w of WORLDS) {
    it(`${w.id}: auch das 8. gleichzeitige Hindernis sieht richtig aus`, () => {
      const f = new ObstacleField(WORLDS.find((x) => x !== w)!);
      f.setWorld(w);
      const sk = f.prepare(w);
      const want = { gear: sk.gear, marble: sk.marble, seesaw: sk.seesaw, trap: sk.trap, claw: sk.claw, mover: sk.mover, riftwall: sk.riftFrame, tentacle: sk.tentacle };
      for (const k of kinds) {
        if (!want[k]) continue;
        for (let i = 0; i < 8; i++) f.spawn(k, 1, 'both', 1, -20 - i * 10, 'A', k === 'mover' ? 1 : -1, 5, 0, 2);
        const mine = f.active.filter((o) => o.type === k);
        expect(mine).toHaveLength(8);
        for (const o of mine) expect(o.pieces[k === 'seesaw' ? 1 : 0].userData.base === want[k]).toBe(true);
        f.clear();
      }
    });
  }
});

// Stachelfalle: Was man sieht, muss zur Kollision passen – egal bei welchem Tempo.
describe('Stachelfalle', () => {
  const w = WORLDS.find((x) => x.id === 'jungle')!;
  const O = TUNING.obstacles;
  for (const speed of [18, 30, 45]) for (const lane of [0, 1, 2]) {
    it(`Tempo ${speed}, Spur ${lane}: beim Eintreffen niedrig, daneben mannshoch, vorher wandert die Lücke`, () => {
      const f = new ObstacleField(w);
      f.spawn('trap', 7, 'both', 1, -80, 'A', -1, 0, lane);
      const o = f.active[0];
      const dt = 1 / 60;
      const seen = new Set<number>();
      while (o.z + o.length / 2 + TUNING.player.halfLength < 0) {
        f.advance(speed * dt, dt);
        const y = o.pieces.slice(0, 3).map((m) => m.position.y);
        y.forEach((v, l) => v < O.trapLow - O.trapHeight + 0.01 && seen.add(l));
      }
      expect(seen.size).toBe(3);
      // Während man hindurchfährt, bleibt das Bild stehen
      while (o.z - o.length / 2 < O.sinkFrom) {
        const y = o.pieces.slice(0, 3).map((m) => m.position.y);
        for (let l = 0; l < 3; l++) {
          if (l === lane) expect(y[l]).toBeCloseTo(O.trapLow - O.trapHeight, 2);
          else expect(y[l]).toBeGreaterThan(-0.01);
        }
        f.advance(speed * dt, dt);
      }
    });
  }
});

// Krallenschlag: Bild = Kollision, in beiden Dimensionen und auch kurz nach einem Sprung.
describe('Krallenschlag', () => {
  const w = WORLDS.find((x) => x.id === 'nexus')!;
  const O = TUNING.obstacles;
  const run = (speed: number, a: number, b: number, shiftAt: number | null): void => {
    const f = new ObstacleField(w);
    f.spawn('claw', 7, 'both', 1, -80, 'A', -1, 0, a, b);
    const o = f.active[0];
    const dt = 1 / 60;
    const seen = new Set<number>();
    let d: 'A' | 'B' = 'A';
    while (o.z + o.length / 2 + TUNING.player.halfLength < 0) {
      if (shiftAt !== null && d === 'A' && -o.z / speed < shiftAt) {
        d = 'B';
        f.updateSwitches(1000, 'B');
      }
      f.advance(speed * dt, dt);
      o.pieces.slice(0, 3).forEach((m, l) => m.position.y > O.clawUp - 0.3 && seen.add(l));
    }
    if (shiftAt === null) expect(seen.size).toBe(3);
    const free = d === 'A' ? a : b;
    expect(o.pieces[3].position.x).toBeCloseTo((free - 1) * 2.2);
    while (o.z - o.length / 2 < O.sinkFrom) {
      for (let l = 0; l < 3; l++) {
        const y = o.pieces[l].position.y;
        if (l === free) expect(y).toBeGreaterThan(2.5);
        else expect(y).toBeLessThan(shiftAt === null ? 0.35 : 0.8);
      }
      f.advance(speed * dt, dt);
    }
  };
  for (const speed of [18, 30, 45]) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
    it(`Tempo ${speed}, frei A ${a} / B ${b}`, () => run(speed, a, b, null));
    it(`Tempo ${speed}, frei A ${a} / B ${b}, Sprung 0,2 s vorher`, () => run(speed, a, b, 0.2));
  }
});
