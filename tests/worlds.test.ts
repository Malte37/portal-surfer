import { describe, expect, test } from 'vitest';
import { WORLDS, WorldPlan, worldForRound } from '../src/world/worlds';
import { Save } from '../src/save/Save';
import { TUNING } from '../src/config/tuning';
import { ChunkLibrary, ALL_CHUNKS } from '../src/world/ChunkLibrary';
import { Spawner } from '../src/world/Spawner';
import { roleOf, CHUNKS_PER_ROUND } from '../src/world/RunPlan';
import type * as THREE from 'three';

const tris = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.attributes.position.count) / 3;

describe('Welten', () => {
  test('Reihenfolge: Kürbis-Nacht, Pixel-Reich, Uhrwerk-Stadt, Spielzeugzimmer, Kipp-Wüste, Dschungel-Tempel, Nexus, dann wieder von vorn', () => {
    expect(worldForRound(0).id).toBe('pumpkin');
    expect(worldForRound(1).id).toBe('pixel');
    expect(worldForRound(2).id).toBe('clockwork');
    expect(worldForRound(3).id).toBe('toy');
    expect(worldForRound(4).id).toBe('desert');
    expect(worldForRound(5).id).toBe('jungle');
    expect(worldForRound(6).id).toBe('nexus');
    expect(worldForRound(7).id).toBe('pumpkin');
    expect(worldForRound(0, 'pixel').id).toBe('pixel');
    expect(worldForRound(1, 'pixel').id).toBe('clockwork');
    expect(worldForRound(3, 'pixel').id).toBe('desert');
    expect(worldForRound(5, 'pixel').id).toBe('nexus');
    expect(worldForRound(6, 'pixel').id).toBe('pumpkin');
    expect(worldForRound(0, 'gibtsnicht').id).toBe('pumpkin');
  });

  for (const w of WORLDS) {
    test(`${w.id}: Skins vollständig und im Dreiecks-Budget`, () => {
      const check = (g: THREE.BufferGeometry): void => {
        expect(g.attributes.aPack).toBeDefined();
        expect(g.attributes.aCenter).toBeDefined();
      };
      for (let i = 1; i <= TUNING.scenery.variants; i++) {
        const g = w.art.scenery(i, TUNING.scenery.blockLength);
        check(g);
        expect(tris(g)).toBeLessThan(12000);
      }
      const o = w.art.obstacles(TUNING.obstacles);
      expect(o.lowVariants.length).toBeGreaterThanOrEqual(2);
      expect(o.wallVariants.length).toBeGreaterThanOrEqual(2);
      [...o.lowVariants, ...o.wallVariants, o.mover, o.riftFrame, o.tentacle].forEach(check);
      const wg = w.art.wagons(TUNING.wagon);
      check(wg.car);
      check(wg.ramp);
      check(w.art.backdrop());
    });
  }

  test('Pixel-Reich: 12 eigene Abschnitte für Runde 2 (Stufe 2–5), Waggon und Atempause', () => {
    const lib = new ChunkLibrary('pixel', ALL_CHUNKS);
    const own = lib.chunks.filter((c) => c.world === 'pixel' && !c.id.endsWith('_breather'));
    expect(own.length).toBeGreaterThanOrEqual(12);
    for (let d = 2; d <= 5; d++) expect(own.filter((c) => c.difficulty === d).length).toBeGreaterThanOrEqual(2);
    expect(own.some((c) => c.difficulty <= 3 && c.items.some((i) => i.type === 'wagon'))).toBe(true);
    expect(lib.special('_breather')?.id).toBe('pixel_breather');
    expect(lib.chunks.some((c) => c.world === 'pumpkin')).toBe(false);
    expect(lib.portal).toBeDefined();
  });

  test('Uhrwerk-Stadt: 12 eigene Abschnitte mit Zahnrad (Stufe 2–5), Waggon und Atempause', () => {
    const lib = new ChunkLibrary('clockwork', ALL_CHUNKS);
    const own = lib.chunks.filter((c) => c.world === 'clockwork' && !c.id.endsWith('_breather'));
    expect(own.length).toBeGreaterThanOrEqual(12);
    for (let d = 2; d <= 5; d++) expect(own.filter((c) => c.difficulty === d).length).toBeGreaterThanOrEqual(2);
    expect(own.some((c) => c.difficulty <= 3 && c.items.some((i) => i.type === 'wagon'))).toBe(true);
    expect(own.filter((c) => c.items.some((i) => i.type === 'gear')).length).toBeGreaterThanOrEqual(10);
    expect(lib.special('_breather')?.id).toBe('clockwork_breather');
    expect(lib.chunks.some((c) => c.world === 'pumpkin')).toBe(false);
  });

  test('Spielzeugzimmer: 12 eigene Abschnitte mit Flummi (Stufe 2–5), Waggon und Atempause', () => {
    const lib = new ChunkLibrary('toy', ALL_CHUNKS);
    const own = lib.chunks.filter((c) => c.world === 'toy' && !c.id.endsWith('_breather'));
    expect(own.length).toBeGreaterThanOrEqual(12);
    for (let d = 2; d <= 5; d++) expect(own.filter((c) => c.difficulty === d).length).toBeGreaterThanOrEqual(2);
    expect(own.some((c) => c.difficulty <= 3 && c.items.some((i) => i.type === 'wagon'))).toBe(true);
    expect(own.filter((c) => c.items.some((i) => i.type === 'marble')).length).toBeGreaterThanOrEqual(10);
    expect(lib.special('_breather')?.id).toBe('toy_breather');
    expect(lib.chunks.some((c) => c.world === 'clockwork')).toBe(false);
  });

  test('Kipp-Wüste: 12 eigene Abschnitte mit Wippe (Stufe 2–5), Waggon, Atempause und Schrauben-Rollen', () => {
    const lib = new ChunkLibrary('desert', ALL_CHUNKS);
    const own = lib.chunks.filter((c) => c.world === 'desert' && !c.id.endsWith('_breather'));
    expect(own.length).toBeGreaterThanOrEqual(12);
    for (let d = 2; d <= 5; d++) expect(own.filter((c) => c.difficulty === d).length).toBeGreaterThanOrEqual(2);
    expect(own.some((c) => c.difficulty <= 3 && c.items.some((i) => i.type === 'wagon'))).toBe(true);
    expect(own.filter((c) => c.items.some((i) => i.type === 'seesaw')).length).toBeGreaterThanOrEqual(10);
    expect(lib.special('_breather')?.id).toBe('desert_breather');
    expect(lib.chunks.some((c) => c.world === 'toy')).toBe(false);
    expect(WORLDS.find((w) => w.id === 'desert')?.roll).toBe(true);
    expect(WORLDS.filter((w) => w.roll).length).toBe(1);
  });

  test('Dschungel-Tempel: 12 eigene Abschnitte mit Stachelfalle (Stufe 2–5), Waggon und Atempause', () => {
    const lib = new ChunkLibrary('jungle', ALL_CHUNKS);
    const own = lib.chunks.filter((c) => c.world === 'jungle' && !c.id.endsWith('_breather'));
    expect(own.length).toBeGreaterThanOrEqual(12);
    for (let d = 2; d <= 5; d++) expect(own.filter((c) => c.difficulty === d).length).toBeGreaterThanOrEqual(2);
    expect(own.some((c) => c.difficulty <= 3 && c.items.some((i) => i.type === 'wagon'))).toBe(true);
    expect(own.filter((c) => c.items.some((i) => i.type === 'trap')).length).toBeGreaterThanOrEqual(10);
    expect(lib.special('_breather')?.id).toBe('jungle_breather');
    expect(lib.chunks.some((c) => c.world === 'desert')).toBe(false);
  });

  test('Nexus: 12 eigene Abschnitte mit Krallenschlag (Stufe 2–5), Waggon und Atempause', () => {
    const lib = new ChunkLibrary('nexus', ALL_CHUNKS);
    const own = lib.chunks.filter((c) => c.world === 'nexus' && !c.id.endsWith('_breather'));
    expect(own.length).toBeGreaterThanOrEqual(12);
    for (let d = 2; d <= 5; d++) expect(own.filter((c) => c.difficulty === d).length).toBeGreaterThanOrEqual(2);
    expect(own.some((c) => c.difficulty <= 3 && c.items.some((i) => i.type === 'wagon'))).toBe(true);
    expect(own.filter((c) => c.items.some((i) => i.type === 'claw')).length).toBeGreaterThanOrEqual(10);
    expect(lib.special('_breather')?.id).toBe('nexus_breather');
    expect(lib.chunks.some((c) => c.world === 'pumpkin')).toBe(false);
  });

  test('Freies Spiel: zufällige Startwelt, jede Welt einmal pro Durchgang, nie zweimal hintereinander', () => {
    const starts = new Set<string>();
    for (let seed = 1; seed < 60; seed++) {
      let x = seed * 2654435761;
      const rnd = (): number => {
        x = (x + 0x6d2b79f5) | 0;
        let t = Math.imul(x ^ (x >>> 15), 1 | x);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const plan = new WorldPlan('free', null, rnd);
      starts.add(plan.at(0).id);
      const ids = Array.from({ length: WORLDS.length * 5 }, (_, r) => plan.at(r).id);
      for (let i = 0; i < 5; i++) expect(new Set(ids.slice(i * WORLDS.length, (i + 1) * WORLDS.length)).size).toBe(WORLDS.length);
      for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
      ids.forEach((id, i) => expect(id === 'nexus').toBe(i % WORLDS.length === WORLDS.length - 1));
      // Besuche zählen pro Welt hoch (→ andere Song-Variation)
      const last = ids.length - 1;
      expect(plan.visit(last)).toBe(ids.slice(0, last).filter((id) => id === ids[last]).length);
    }
    // Der Nexus ist das Finale: nie Startwelt, immer als Letztes im Durchgang
    expect(starts.size).toBe(WORLDS.length - 1);
    expect(new WorldPlan('free', 'pixel').at(0).id).toBe('pixel');
  });

  test('Level-Modus: immer dieselbe Welt, eigener Rekord', () => {
    const plan = new WorldPlan('level', 'clockwork');
    for (let r = 0; r < 6; r++) {
      expect(plan.at(r).id).toBe('clockwork');
      expect(plan.visit(r)).toBe(r);
    }
    const mem = new Map<string, string>();
    const save = new Save({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) });
    expect(save.submitLevel('pixel', 500, 100)).toBe(true);
    expect(save.submitLevel('pixel', 300, 100)).toBe(false);
    expect(save.best('pixel')).toBe(500);
    expect(save.best(null)).toBe(0);
    expect(new Save({ getItem: (k) => mem.get(k) ?? null, setItem: () => {} }).best('pixel')).toBe(500);
  });

  test('Spawner wählt pro Runde aus der Bibliothek ihrer Welt', () => {
    const libs = new Map(WORLDS.map((w) => [w.id, new ChunkLibrary(w.id, ALL_CHUNKS, w.borrow)]));
    const sp = new Spawner((i) => libs.get(worldForRound(roleOf(i).round).id)!, () => {}, () => 20, () => 0.3);
    expect(sp.pick(CHUNKS_PER_ROUND).id).toBe('pixel_breather');
    expect(sp.pick(2 * CHUNKS_PER_ROUND).id).toBe('clockwork_breather');
  });
});
