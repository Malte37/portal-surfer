import { describe, expect, it } from 'vitest';
import portal from '../src/content/chunks/any_portal.json';
import { TUNING } from '../src/config/tuning';
import { RiftRide } from '../src/core/RiftRide';

const R = TUNING.rift;
const item = portal.items.find((i) => i.type === 'portal')!;
const ENTER = 100 + item.beat;
const EXIT = 100 + portal.beats;

function ride(mIn: number, mOut: number): RiftRide {
  const r = new RiftRide();
  r.begin(ENTER, EXIT, mIn, mOut);
  return r;
}

describe('Riss zwischen den Welten', () => {
  it('am Ende stimmt der Weg wieder, die Strecke fährt nie rückwärts', () => {
    for (const s of [18, 26, 34, 44, 48]) for (const up of [0, 2, 5]) {
      const mIn = 0.4 * s;
      const mOut = 0.4 * (s + up);
      const r = ride(mIn, mOut);
      expect(r.offset(ENTER - R.pullBeats)).toBeCloseTo(0, 6);
      expect(r.offset(EXIT + R.settle - 1e-6)).toBeCloseTo(0, 3);
      expect(r.offset(EXIT + 5)).toBe(0);
      const d = 0.02;
      for (let b = ENTER - 3; b < EXIT + 3; b += d) {
        const nominal = (b + d / 2 < EXIT ? mIn : mOut) * d;
        expect(nominal + r.offset(b + d) - r.offset(b), `bei Beat ${b - ENTER}, ${s} m/s`).toBeGreaterThan(0);
      }
    }
  });
  it('ist vorbei, bevor im neuen Abschnitt etwas kommt', () => {
    expect(R.settle).toBeLessThanOrEqual(2);
    const last = Math.max(...portal.items.filter((i) => i.type === 'ring').map((i) => i.beat));
    expect(item.beat - R.pullBeats).toBeGreaterThan(last);
  });
  it('Ablauf: heranziehen, schweben, katapultieren', () => {
    const r = ride(8, 9);
    const seen: string[] = [];
    let prevZ = -Infinity;
    for (let b = ENTER - 8; b < EXIT + 0.1; b += 0.05) {
      r.update(b);
      if (seen[seen.length - 1] !== r.mode) {
        seen.push(r.mode);
        prevZ = -Infinity;
      }
      if (r.mode === 'ahead' || r.mode === 'exit') {
        expect(r.z).toBeGreaterThanOrEqual(prevZ);
        prevZ = r.z;
      }
    }
    expect(seen).toEqual(['ahead', 'inside', 'exit', 'off']);
    r.begin(ENTER, EXIT, 8, 9);
    r.update(ENTER - 1e-3);
    expect(r.z).toBeCloseTo(0, 1);
    expect(r.open).toBeGreaterThan(R.gulp * 0.95);
    const fast = r.flow;
    r.update((ENTER + EXIT) / 2);
    expect(r.calm).toBeGreaterThan(0.9);
    expect(r.flow).toBeLessThan(fast * 0.15);
    r.update(EXIT - 1e-3);
    expect(r.calm).toBe(0);
    expect(r.flow).toBeGreaterThan(fast);
  });
  it('schweben dauert spürbar lang', () => {
    const r = ride(8, 9);
    let calm = 0;
    for (let b = ENTER; b < EXIT; b += 0.01) {
      r.update(b);
      if (r.calm > 0.6) calm += 0.01;
    }
    expect(calm * 0.4).toBeGreaterThan(1);
  });
});
