import { describe, it, expect } from 'vitest';
import { Gestures, type Gesture } from '../src/input/Gestures';

function setup(): { g: Gestures; out: Gesture[] } {
  const out: Gesture[] = [];
  return { g: new Gestures((x) => out.push(x)), out };
}

describe('Gestures', () => {
  it('erkennt einen Tipp', () => {
    const { g, out } = setup();
    g.start(1, 100, 100, 0);
    g.end(1, 102, 101, 120);
    expect(out).toEqual(['tap']);
  });

  it('kein Tipp bei zu langem Halten', () => {
    const { g, out } = setup();
    g.start(1, 100, 100, 0);
    g.end(1, 100, 100, 400);
    expect(out).toEqual([]);
  });

  it('erkennt alle vier Wischrichtungen', () => {
    const { g, out } = setup();
    const swipe = (id: number, dx: number, dy: number): void => {
      g.start(id, 200, 200, 0);
      g.move(id, 200 + dx, 200 + dy, 80);
      g.end(id, 200 + dx, 200 + dy, 100);
    };
    swipe(1, -50, 5);
    swipe(2, 50, -5);
    swipe(3, 4, -60);
    swipe(4, -4, 60);
    expect(out).toEqual(['swipeL', 'swipeR', 'swipeUp', 'swipeDown']);
  });

  it('löst schon während der Bewegung aus, nur einmal pro Berührung', () => {
    const { g, out } = setup();
    g.start(1, 0, 0, 0);
    g.move(1, 15, 0, 30);
    expect(out).toEqual([]);
    g.move(1, 35, 0, 50);
    expect(out).toEqual(['swipeR']);
    g.move(1, 120, 0, 90);
    g.end(1, 120, 0, 100);
    expect(out).toEqual(['swipeR']);
  });

  it('langsame Bewegung ist kein Wisch', () => {
    const { g, out } = setup();
    g.start(1, 0, 0, 0);
    g.move(1, 50, 0, 500);
    g.end(1, 50, 0, 520);
    expect(out).toEqual([]);
  });

  it('wertet mehrere Finger einzeln aus', () => {
    const { g, out } = setup();
    g.start(1, 0, 0, 0);
    g.start(2, 300, 300, 10);
    g.move(1, -40, 0, 60);
    g.end(2, 300, 300, 90);
    g.end(1, -40, 0, 100);
    expect(out).toEqual(['swipeL', 'tap']);
  });
});
