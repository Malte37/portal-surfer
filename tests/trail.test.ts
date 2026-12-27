import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TUNING } from '../src/config/tuning';
import { shardGroup, shardRoute } from '../src/world/Chunk';
import { ChunkLibrary } from '../src/world/ChunkLibrary';
import { Spawner } from '../src/world/Spawner';
import { WORLDS } from '../src/world/worlds';
import { ShardField } from '../src/world/ShardField';
import { buildGate } from '../src/world/worlds/gates';

describe('Splitter-Spur', () => {
  it('führt in jedem Abschnitt vom Start bis zum Ende, ohne in eine Wand zu zeigen', () => {
    for (const w of WORLDS) {
      for (const c of new ChunkLibrary(w.id).chunks) {
        for (const lane of [0, 1, 2]) {
          for (const dim of [0, 1] as const) {
            const r = shardRoute(c, lane, dim);
            expect(r.shards.length, `${c.id} ab Spur ${lane}`).toBeGreaterThan(5);
            for (let i = 0; i < r.shards.length; i++) {
              const s = r.shards[i];
              const p = r.shards[i - 1];
              expect(s.beat).toBeGreaterThan(p ? p.beat : -1);
              if (p) expect(Math.abs(s.lane - p.lane), `${c.id}@${s.beat}`).toBeLessThanOrEqual(Math.ceil((s.beat - p.beat) * 2));
              // Feste Hindernisse in beiden Dimensionen: hier darf kein Splitter liegen
              for (const it of c.items) {
                if (it.beat !== s.beat || it.dim !== 'both') continue;
                if (it.type === 'wall') expect(it.lanes, `${c.id}@${s.beat}`).not.toContain(s.lane);
                if (it.type === 'low' && !s.deck && it.lanes?.includes(s.lane)) expect(s.height, `${c.id}@${s.beat}`).toBeGreaterThan(0.5);
              }
            }
          }
        }
      }
    }
  }, 20000);

  it('endet dort, wo der Abschnitt weitergeht', () => {
    for (const c of new ChunkLibrary('nexus').chunks) {
      const r = shardRoute(c, 1, 0);
      expect(r.lane).toBe(r.shards[r.shards.length - 1].lane);
    }
  });

  it('ist im Spawner abschaltbar', () => {
    const run = (trail: boolean): number => {
      let n = 0;
      const sp = new Spawner(new ChunkLibrary('pumpkin'), (it) => void (it.type === 'shard' && n++), () => 20, () => 0.4);
      sp.trail = trail;
      for (let b = 0; b < 40; b += 0.25) sp.update(b, 16);
      return n;
    };
    expect(run(false)).toBe(0);
    expect(run(true)).toBeGreaterThan(0);
  });

  it('nur jeder zweite Abschnitt bekommt eine kleine Gruppe', () => {
    let n = 0;
    const sp = new Spawner(new ChunkLibrary('pumpkin'), (it) => void (it.type === 'shard' && n++), () => 20, () => 0.4);
    sp.trail = true;
    for (let b = 0; b < 160; b += 0.25) sp.update(b, 16);
    expect(n).toBeGreaterThan(8);
    expect(n).toBeLessThanOrEqual(6 * TUNING.shards.group);
    for (const c of new ChunkLibrary('toy').chunks) {
      const g = shardGroup(shardRoute(c, 1, 0).shards);
      expect(g.length).toBeLessThanOrEqual(TUNING.shards.group);
      expect(new Set(g.map((s) => s.lane)).size).toBeLessThanOrEqual(1);
    }
  });

  it('Splitter werden nur auf der eigenen Spur und einmal eingesammelt', () => {
    const f = new ShardField(WORLDS[0]);
    const y = TUNING.shards.y;
    f.spawn(TUNING.lanes.x[1], y, -2);
    f.spawn(TUNING.lanes.x[2], y, -2);
    f.spawn(TUNING.lanes.x[1], y + 3, -2);
    let n = 0;
    for (let i = 0; i < 20; i++) n += f.advance(0.4, 0.016, TUNING.lanes.x[1], 0, true);
    expect(n).toBe(1);
    // Auch ein großer Zeitsprung überspringt keinen
    f.clear();
    f.spawn(0, y, -3);
    expect(f.advance(8, 0.1, 0, 0, true)).toBe(1);
  });
});

describe('Takt-Tore', () => {
  it('lassen in jeder Welt die ganze Fahrbahn und jeden Sprung frei', () => {
    for (const w of WORLDS) {
      const p = buildGate(w.id).attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        expect(Math.abs(v.x) > 3.6 || v.y > 4.6, `${w.id} ${v.x.toFixed(1)}/${v.y.toFixed(1)}`).toBe(true);
      }
    }
  });
});
