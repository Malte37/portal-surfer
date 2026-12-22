import { describe, expect, it } from 'vitest';
import { ObstacleField } from '../src/world/ObstacleField';
import { WORLDS } from '../src/world/worlds';

// Pools legen bei Bedarf Teile nach – auch die müssen das Aussehen der aktuellen Welt haben (sonst unsichtbare Gefahr).
describe('Hindernisse nach einem Weltwechsel', () => {
  const kinds = ['gear', 'marble', 'seesaw', 'mover', 'riftwall', 'tentacle'] as const;
  for (const w of WORLDS) {
    it(`${w.id}: auch das 8. gleichzeitige Hindernis sieht richtig aus`, () => {
      const f = new ObstacleField(WORLDS.find((x) => x !== w)!);
      f.setWorld(w);
      const sk = f.prepare(w);
      const want = { gear: sk.gear, marble: sk.marble, seesaw: sk.seesaw, mover: sk.mover, riftwall: sk.riftFrame, tentacle: sk.tentacle };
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
