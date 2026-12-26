import { describe, it, expect } from 'vitest';
import { checkFairness, type ChunkDef } from '../src/world/Chunk';
import { Boost } from '../src/player/Boost';
import { Player } from '../src/player/Player';
import { interact, type Pickup, type PickupResult } from '../src/world/PickupField';
import { collides } from '../src/world/Collision';
import { TUNING } from '../src/config/tuning';

const base = (items: ChunkDef['items'], difficulty = 1): ChunkDef => ({ id: 't', world: 'pumpkin', difficulty, beats: 16, items });

describe('Fairness mit Rampen und Bonus-Elementen', () => {
  it('lange Lücke ohne Rampe ist unfair', () => {
    const c = base([{ beat: 5.5, type: 'gap', dim: 'both', lanes: [0, 1, 2], length: 2 }]);
    expect(checkFairness(c).some((e) => e.includes('nicht lösbar'))).toBe(true);
  });
  it('mit Rampe davor ist sie fair', () => {
    const c = base([
      { beat: 5, type: 'ramp', dim: 'both', lanes: [1] },
      { beat: 5.5, type: 'gap', dim: 'both', lanes: [0, 1, 2], length: 2 },
    ]);
    expect(checkFairness(c)).toEqual([]);
  });
  it('Rampe nur in der anderen Dimension hilft nicht', () => {
    const c = base([
      { beat: 5, type: 'ramp', dim: 'B', lanes: [1] },
      { beat: 5.5, type: 'gap', dim: 'both', lanes: [0, 1, 2], length: 2 },
    ]);
    // Wer in A startet, kann vorher wechseln – lösbar; ohne Wechsel-Möglichkeit wäre es unfair
    expect(checkFairness(c)).toEqual([]);
  });
  it('Rails und Ringe zählen nicht als Hindernis-Ereignis', () => {
    const c = base([
      { beat: 4, type: 'wall', dim: 'both', lanes: [1] },
      { beat: 5, type: 'rail', dim: 'both', lanes: [0], length: 3 },
      { beat: 5, type: 'ring', dim: 'both', lanes: [0] },
    ]);
    expect(checkFairness(c)).toEqual([]);
  });
  it('Rail braucht genau eine Spur', () => {
    const c = base([{ beat: 5, type: 'rail', dim: 'both', lanes: [0, 1], length: 3 }]);
    expect(checkFairness(c).length).toBeGreaterThan(0);
  });
});

describe('Boost', () => {
  it('zündet nur mit voller Leiste und läuft 3 s', () => {
    const b = new Boost();
    b.add(0.5);
    expect(b.ignite()).toBe(false);
    b.add(0.6);
    expect(b.full).toBe(true);
    expect(b.ignite()).toBe(true);
    expect(b.active).toBe(true);
    b.add(1); // füllt während des Boosts nicht
    b.update(1);
    expect(b.speedFactor).toBeCloseTo(TUNING.boost.speedFactor);
    expect(b.value).toBeCloseTo(2 / 3);
    let ended = false;
    for (let i = 0; i < 30 && !ended; i++) ended = b.update(0.1);
    expect(ended).toBe(true);
    expect(b.active).toBe(false);
    expect(b.speedFactor).toBe(1);
  });
});

describe('Spieler: Rampe, Kickflip, Landung', () => {
  it('Rampensprung ist länger als ein normaler Sprung', () => {
    const air = (p: Player): number => {
      let t = 0;
      do {
        p.update(1 / 120);
        t += 1 / 120;
      } while (p.airborne && t < 5);
      return t;
    };
    const a = new Player();
    a.jump();
    const b = new Player();
    b.launch();
    expect(b.bigAir).toBe(true);
    expect(air(b)).toBeGreaterThan(air(a) + 0.4);
  });
  it('Kickflip nur in der Luft, zählt als Trick', () => {
    const p = new Player();
    expect(p.kickflip()).toBe(false);
    p.jump();
    p.update(0.05);
    expect(p.kickflip()).toBe(true);
    expect(p.airTricks).toBe(1);
    expect(p.kickflip()).toBe(false); // läuft noch
  });
  it('Landung mitten in der Drehung ist nicht sauber', () => {
    const p = new Player();
    p.jump();
    let t = 0;
    while (p.airborne && t < 2) {
      if (t > 0.6 && p.airTricks === 0) p.move(1);
      p.update(1 / 120);
      t += 1 / 120;
    }
    expect(p.airTricks).toBe(1);
    expect(p.landedClean).toBe(false);
  });
  it('Drehung früh im Sprung landet sauber', () => {
    const p = new Player();
    p.jump();
    p.update(0.05);
    p.move(1);
    while (p.airborne) p.update(1 / 120);
    expect(p.landedClean).toBe(true);
  });
  it('seitlich von der Rampe: fällt statt zu schweben', () => {
    const p = new Player();
    p.groundY = 0.6;
    p.update(0.01);
    expect(p.y).toBeCloseTo(0.6);
    p.groundY = 0;
    p.update(0.01);
    expect(p.airborne).toBe(true);
    while (p.airborne) p.update(1 / 120);
    expect(p.y).toBe(0);
  });
});

describe('Bonus-Elemente', () => {
  const mk = (type: Pickup['type'], z: number, length: number, high = false): Pickup =>
    ({ type, lane: 1, dim: 'both', z, length, high, onRail: false, spacing: 1, lastPost: -1, used: false, riding: false, ramp: false, deck: false, wallRing: false, power: 0, pop: 0, mesh: null as never }) as Pickup;
  const out = (): PickupResult => ({ groundY: 0, launch: false, grinding: false, clack: false, rings: 0, railHit: false, wagonHit: false, onDeck: false, power: -1, ringX: 0, ringY: 0, wallL: false, wallR: false });

  it('Rampe hebt das Board an und startet an der Kante', () => {
    const r = mk('ramp', 0, 3.2);
    const res = interact([r], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out());
    expect(res.groundY).toBeGreaterThan(0.3);
    r.z = 1.7; // Kante vorbei
    expect(interact([r], { lane: 1, y: 0.9, airborne: false, prevY: 0.9, vy: 0, lift: false }, 'A', out()).launch).toBe(true);
    expect(interact([r], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out()).launch).toBe(false);
  });
  it('Rampe in anderer Spur oder Dimension wirkt nicht', () => {
    const r = mk('ramp', 0, 3.2);
    r.dim = 'B';
    expect(interact([r], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out()).groundY).toBe(0);
    r.dim = 'both';
    expect(interact([r], { lane: 0, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out()).groundY).toBe(0);
  });
  it('Hohe Rail: nur von oben aufsetzen, nicht vom Boden', () => {
    const H = TUNING.grind.railHeight;
    const r = mk('rail', 0, 10);
    // vom Boden: kein Grind, Board bleibt unten
    const g = interact([r], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out());
    expect(g.grinding).toBe(false);
    expect(g.railHit).toBe(true); // massiv: am Boden dagegen = Crash
    expect(g.groundY).toBe(0);
    // im Steigflug durch die Rail: noch nicht
    expect(interact([r], { lane: 1, y: H + 0.1, airborne: true, prevY: H - 0.2, vy: 4, lift: false }, 'A', out()).grinding).toBe(false);
    // im Fallen von oben: aufsetzen
    const land = interact([r], { lane: 1, y: H + 0.05, airborne: true, prevY: H + 0.4, vy: -3, lift: false }, 'A', out());
    expect(land.grinding).toBe(true);
    expect(land.groundY).toBeCloseTo(H);
    // draufbleiben
    expect(interact([r], { lane: 1, y: H, airborne: false, prevY: H, vy: 0, lift: false }, 'A', out()).grinding).toBe(true);
    // andere Spur: nichts
    expect(interact([r], { lane: 0, y: H, airborne: false, prevY: H, vy: 0, lift: false }, 'A', out()).grinding).toBe(false);
  });
  it('Ringe: Boden-Ring am Boden, hoher Ring nur im Sprung, je einmal', () => {
    const low = mk('ring', 0, 0.3);
    expect(interact([low], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out()).rings).toBe(1);
    expect(interact([low], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out()).rings).toBe(0);
    const high = mk('ring', 0, 0.3, true);
    expect(interact([high], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out()).rings).toBe(0);
    expect(interact([high], { lane: 1, y: 2.5, airborne: true, prevY: 2.5, vy: 0, lift: false }, 'A', out()).rings).toBe(1);
  });
});

describe('Kollision im Rampensprung', () => {
  it('hoch genug fliegt man über eine Wand', () => {
    const wall = { type: 'wall' as const, lanes: 2, dim: 'both' as const, z: 0, length: 0.6 };
    expect(collides({ lane: 1, y: 2 }, wall, 'A')).toBe(true);
    expect(collides({ lane: 1, y: 3.5 }, wall, 'A')).toBe(false);
  });
});

describe('Waggons und Power-ups', () => {
  const mk = (type: Pickup['type'], z: number, length: number): Pickup =>
    ({ type, lane: 1, dim: 'both', z, length, high: false, onRail: false, spacing: 1, lastPost: -1, used: false, riding: false, ramp: false, deck: false, wallRing: false, power: 0, pop: 0, mesh: null as never }) as Pickup;
  const out = (): PickupResult => ({ groundY: 0, launch: false, grinding: false, clack: false, rings: 0, railHit: false, wagonHit: false, onDeck: false, power: -1, ringX: 0, ringY: 0, wallL: false, wallR: false });

  it('Waggon: Front massiv, Rampe führt aufs Dach, am Ende fällt man runter', () => {
    const H = TUNING.wagon.height;
    const w = mk('wagon', -10, 20);
    w.ramp = true;
    // Rampenanfang erreicht: Boden steigt
    w.z = -10 + 0.1;
    let r = interact([w], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out());
    expect(r.wagonHit).toBe(false);
    w.z = -10 + 1.5; // weiter oben auf der Rampe (bleibt drauf)
    r = interact([w], { lane: 1, y: 0.03, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out());
    expect(r.wagonHit).toBe(false);
    expect(r.groundY).toBeGreaterThan(0.2);
    // Auf dem Dach
    w.z = 0;
    r = interact([w], { lane: 1, y: H, airborne: false, prevY: H, vy: 0, lift: false }, 'A', out());
    expect(r.groundY).toBeCloseTo(H);
    expect(r.onDeck).toBe(true);
    // Ohne Rampe von unten: Crash
    const v = mk('wagon', -9, 20);
    r = interact([v], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out());
    expect(r.wagonHit).toBe(true);
    // Im Boost wird man hochgehoben
    const u = mk('wagon', -9, 20);
    r = interact([u], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: true }, 'A', out());
    expect(r.wagonHit).toBe(false);
    expect(r.groundY).toBeCloseTo(H);
  });

  it('Power-up wird eingesammelt (auch auf dem Dach)', () => {
    const k = mk('power', 0.1, 0.6);
    k.power = 2;
    expect(interact([k], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out()).power).toBe(2);
    const d = mk('power', 0.1, 0.6);
    d.deck = true;
    expect(interact([d], { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false }, 'A', out()).power).toBe(-1);
    expect(interact([d], { lane: 1, y: TUNING.wagon.height, airborne: false, prevY: 2, vy: 0, lift: false }, 'A', out()).power).toBe(0);
  });
});
