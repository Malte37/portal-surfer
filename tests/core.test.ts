import { describe, it, expect } from 'vitest';
import { Pool } from '../src/core/Pool';
import { Events } from '../src/core/Events';
import { AutoQuality } from '../src/render/AutoQuality';
import { TUNING, SECONDS_PER_BEAT } from '../src/config/tuning';

describe('Pool', () => {
  it('verwendet freigegebene Objekte wieder', () => {
    let created = 0;
    const pool = new Pool(() => ({ id: created++ }));
    const a = pool.acquire();
    pool.release(a);
    expect(pool.acquire()).toBe(a);
    expect(created).toBe(1);
  });
});

describe('Events', () => {
  it('ruft Handler mit Payload auf', () => {
    const ev = new Events();
    let got = '';
    ev.on('shift', (p) => (got = p.to));
    ev.emit('shift', { to: 'B' });
    expect(got).toBe('B');
  });
});

describe('AutoQuality', () => {
  it('begrenzt die Pixel-Ratio auf 2', () => {
    expect(new AutoQuality(3).pixelRatio).toBe(2);
  });
  it('senkt bei dauerhaft niedrigen FPS', () => {
    const q = new AutoQuality(2);
    for (let i = 0; i < 160; i++) q.update(1 / 30);
    // erst fällt Kantenglättung/Schärfen weg, dann die Pixel-Ratio
    expect(q.sharp).toBe(false);
    for (let i = 0; i < 200; i++) q.update(1 / 30);
    expect(q.pixelRatio).toBeLessThan(2);
    expect(q.pixelRatio).toBeGreaterThanOrEqual(TUNING.render.minPixelRatio);
  });
  it('Anfangs-Ruckler zählen nicht (Schonfrist)', () => {
    const q = new AutoQuality(2);
    for (let i = 0; i < 40; i++) q.update(1 / 20); // 2 s Ruckeln beim Laden
    for (let i = 0; i < 300; i++) q.update(1 / 60);
    expect(q.pixelRatio).toBe(2);
  });
  it('bleibt bei 60 fps', () => {
    const q = new AutoQuality(2);
    for (let i = 0; i < 600; i++) q.update(1 / 60);
    expect(q.pixelRatio).toBe(2);
    expect(q.sharp).toBe(true);
  });
});

describe('Tuning', () => {
  it('16 Beats bei 150 BPM = 6,4 s', () => {
    expect(TUNING.chunk.beats * SECONDS_PER_BEAT).toBeCloseTo(6.4);
  });
});
