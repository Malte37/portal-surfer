import { describe, it, expect } from 'vitest';
import { Pool } from '../src/core/Pool';
import { Events } from '../src/core/Events';
import { FramePacer } from '../src/core/FramePacer';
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
  /** Simuliert ein Gerät: Bildzeit je nach Auflösung, sec Sekunden lang. */
  const play = (q: AutoQuality, sec: number, dt: (q: AutoQuality) => number): void => {
    for (let t = 0; t < sec; ) {
      const d = dt(q);
      q.update(d);
      t += d;
    }
  };
  it('begrenzt die Pixel-Ratio auf 2', () => {
    expect(new AutoQuality(3).pixelRatio).toBe(2);
  });
  it('senkt die Auflösung, wenn die Grafik zu schwer ist, und findet eine flüssige Stufe', () => {
    const q = new AutoQuality(3);
    const gpu = (a: AutoQuality): number => (a.scale > 0.85 ? 1 / 45 : 1 / 60);
    play(q, 12, gpu);
    expect(q.scale).toBeLessThan(0.85);
    expect(q.bloom).toBe(true);
    // schaltet hoch, merkt „zu früh“ und wartet dann immer länger: auf Dauer überwiegend flüssig
    let slow = 0;
    play(q, 180, (a) => (gpu(a) > 1 / 50 ? (slow++, gpu(a)) : gpu(a)));
    expect(slow / 45).toBeLessThan(12);
  });
  it('holt die volle Schärfe zurück, wenn wieder Luft ist', () => {
    const q = new AutoQuality(2);
    play(q, 10, () => 1 / 40);
    expect(q.pixelRatio).toBeLessThan(2);
    play(q, 120, () => 1 / 60);
    expect(q.pixelRatio).toBe(2);
    expect(q.bloom).toBe(true);
  });
  it('Stromsparmodus (feste 30 Bilder) macht das Bild nicht unscharf', () => {
    const q = new AutoQuality(3);
    play(q, 10, () => 1 / 30);
    expect(q.pixelRatio).toBe(2);
    play(q, 60, () => 1 / 30);
    expect(q.pixelRatio).toBe(2);
    expect(q.bloom).toBe(true);
  });
  it('Anfangs-Ruckler zählen nicht (Schonfrist)', () => {
    const q = new AutoQuality(2);
    for (let i = 0; i < 40; i++) q.update(1 / 20); // 2 s Ruckeln beim Laden
    for (let i = 0; i < 300; i++) q.update(1 / 60);
    expect(q.pixelRatio).toBe(2);
  });
  it('bleibt bei 60 fps und bei einzelnen Aussetzern', () => {
    const q = new AutoQuality(2);
    for (let i = 0; i < 1200; i++) q.update(i % 90 === 0 ? 1 / 20 : 1 / 60);
    expect(q.pixelRatio).toBe(2);
  });
});

describe('FramePacer', () => {
  it('glättet gerundete Zeitstempel, ohne Zeit zu verlieren', () => {
    const p = new FramePacer();
    let raw = 0;
    let sum = 0;
    let min = 1;
    let max = 0;
    for (let i = 1; i <= 1200; i++) {
      const d = (Math.round((i * 1000) / 60) - Math.round(((i - 1) * 1000) / 60)) / 1000;
      const o = p.next(d);
      raw += d;
      sum += o;
      if (i > 200) {
        min = Math.min(min, o);
        max = Math.max(max, o);
      }
    }
    expect(max - min).toBeLessThan(0.00025); // vorher 1 ms
    expect(Math.abs(sum - raw)).toBeLessThan(0.005);
  });
  it('lässt echte Aussetzer durch', () => {
    const p = new FramePacer();
    for (let i = 0; i < 100; i++) p.next(1 / 60);
    expect(p.next(0.05)).toBe(0.05);
    expect(p.next(1 / 60)).toBeCloseTo(1 / 60, 2);
  });
});

describe('Tuning', () => {
  it('16 Beats bei 150 BPM = 6,4 s', () => {
    expect(TUNING.chunk.beats * SECONDS_PER_BEAT).toBeCloseTo(6.4);
  });
});
