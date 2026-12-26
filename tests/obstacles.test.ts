import { describe, expect, it } from 'vitest';
import { ObstacleField } from '../src/world/ObstacleField';
import { TUNING } from '../src/config/tuning';
import { WORLDS } from '../src/world/worlds';

// Pools legen bei Bedarf Teile nach – auch die müssen das Aussehen der aktuellen Welt haben (sonst unsichtbare Gefahr).
describe('Hindernisse nach einem Weltwechsel', () => {
  const kinds = ['gear', 'marble', 'seesaw', 'trap', 'claw', 'long', 'dancer', 'sweep', 'mover', 'riftwall', 'tentacle'] as const;
  for (const w of WORLDS) {
    it(`${w.id}: auch das 8. gleichzeitige Hindernis sieht richtig aus`, () => {
      const f = new ObstacleField(WORLDS.find((x) => x !== w)!);
      f.setWorld(w);
      const sk = f.prepare(w);
      const want = { gear: sk.gear, marble: sk.marble, seesaw: sk.seesaw, trap: sk.trap, claw: sk.claw, long: sk.long, dancer: sk.dancer, sweep: sk.sweep, mover: sk.mover, riftwall: sk.riftFrame, tentacle: sk.tentacle };
      for (const k of kinds) {
        if (!want[k]) continue;
        for (let i = 0; i < 8; i++) f.spawn(k, 1, 'both', 1, -20 - i * 10, 'A', k === 'mover' ? 1 : -1, 5, 0);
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

// Krallenschlag: Bild = Kollision; ein paar Beats vorher steht die freie Spur fest.
describe('Krallenschlag', () => {
  const w = WORLDS.find((x) => x.id === 'nexus')!;
  const O = TUNING.obstacles;
  const run = (speed: number, free: number): void => {
    const f = new ObstacleField(w);
    f.spawn('claw', 7, 'both', 1, -130, 'A', -1, 0, free);
    const o = f.active[0];
    const dt = 1 / 60;
    const seen = new Set<number>();
    expect(o.pieces[3].position.x).toBeCloseTo((free - 1) * 2.2);
    while (o.z - o.length / 2 < O.sinkFrom) {
      const beats = -(o.z + o.length / 2 + TUNING.player.halfLength) / speed / (60 / TUNING.chunk.bpm);
      if (beats > O.clawLock) o.pieces.slice(0, 3).forEach((m, l) => m.position.y > O.clawUp - 0.3 && seen.add(l));
      // 0,2 s nach dem Einrasten bis vorbei: nur die markierte Spur ist offen
      if (beats < O.clawLock - 0.5) {
        for (let l = 0; l < 3; l++) {
          if (l === free) expect(o.pieces[l].position.y).toBeGreaterThan(O.clawUp - 0.5);
          else expect(o.pieces[l].position.y).toBeLessThan(0.35);
        }
      }
      f.advance(speed * dt, dt);
    }
    expect(seen.size).toBeGreaterThanOrEqual(speed > 40 ? 2 : 3);
  };
  for (const speed of [18, 30, 45]) for (const free of [0, 1, 2]) it(`Tempo ${speed}, freie Spur ${free}`, () => run(speed, free));
});

// Tänzer: bleibt rechtzeitig in der Spur stehen, in der er auch trifft.
describe('Tänzer', () => {
  const run = (speed: number, lane: number): void => {
    const O = TUNING.obstacles;
    const f = new ObstacleField(WORLDS[0]);
    f.setWorld(WORLDS[0]);
    f.spawn('dancer', 1 << lane, 'both', O.dancerDepth, -130, 'A', -1, 0, lane);
    const o = f.active[0];
    const dt = 1 / 60;
    f.advance(speed * dt, dt); // ab hier läuft der Tanz
    let last = o.pieces[0].position.x;
    while (o.z - o.length / 2 < 0) {
      const beats = -(o.z + o.length / 2 + TUNING.player.halfLength) / speed / (60 / TUNING.chunk.bpm);
      const x = o.pieces[0].position.x;
      if (beats < O.dancerLock) expect(x).toBeCloseTo((lane - 1) * 2.2, 1);
      // Springt nie weiter als sein Hüpfer in einem Bild schafft
      expect(Math.abs(x - last)).toBeLessThan(0.4);
      last = x;
      f.advance(speed * dt, dt);
    }
  };
  for (const speed of [18, 30, 45]) for (const lane of [0, 1, 2]) it(`Tempo ${speed}, Spur ${lane}`, () => run(speed, lane));
});

// Armschwung: liegt flach, bevor man springen muss.
describe('Armschwung', () => {
  const nexus = WORLDS.find((w) => w.id === 'nexus')!;
  for (const speed of [18, 30, 45]) for (const side of [0, 2]) it(`Tempo ${speed}, Seite ${side}`, () => {
    const O = TUNING.obstacles;
    const f = new ObstacleField(nexus);
    f.setWorld(nexus);
    f.spawn('sweep', 7, 'both', O.sweepDepth, -130, 'A', -1, 0, side);
    const o = f.active[0];
    const dt = 1 / 60;
    while (o.z < 0) {
      if (-o.z < O.sweepLandAt) expect(Math.abs(o.pieces[0].rotation.z)).toBeLessThan(1e-6);
      f.advance(speed * dt, dt);
    }
    // Mindestens 0,6 s Zeit nach dem Aufschlag, auch bei Höchsttempo
    expect(O.sweepLandAt / 45).toBeGreaterThan(0.6);
  });
});
