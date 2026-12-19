// Touch/Pointer → tap / swipeL / swipeR / swipeUp / swipeDown. Reine Logik, testbar.
import { TUNING } from '../config/tuning';

export type Gesture = 'tap' | 'swipeL' | 'swipeR' | 'swipeUp' | 'swipeDown';

interface TouchState {
  x: number;
  y: number;
  t: number;
  maxMove: number;
  done: boolean; // Wisch schon ausgelöst
}

export class Gestures {
  private touches = new Map<number, TouchState>();

  constructor(private readonly emit: (g: Gesture) => void) {}

  start(id: number, x: number, y: number, t: number): void {
    this.touches.set(id, { x, y, t, maxMove: 0, done: false });
  }

  move(id: number, x: number, y: number, t: number): void {
    const s = this.touches.get(id);
    if (!s || s.done) return;
    const dx = x - s.x;
    const dy = y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > s.maxMove) s.maxMove = d;
    // Wisch schon während der Bewegung auslösen
    if (d >= TUNING.input.swipeMinDist && t - s.t <= TUNING.input.swipeMaxTime) {
      s.done = true;
      if (Math.abs(dx) > Math.abs(dy)) this.emit(dx < 0 ? 'swipeL' : 'swipeR');
      else this.emit(dy < 0 ? 'swipeUp' : 'swipeDown');
    }
  }

  end(id: number, x: number, y: number, t: number): void {
    const s = this.touches.get(id);
    if (!s) return;
    this.move(id, x, y, t);
    this.touches.delete(id);
    if (s.done) return;
    if (t - s.t <= TUNING.input.tapMaxTime && s.maxMove <= TUNING.input.tapMaxMove) this.emit('tap');
  }

  cancel(id: number): void {
    this.touches.delete(id);
  }

  /** Hängt die Erkennung an ein DOM-Element (Pointer Events, mehrere Finger). */
  attach(el: HTMLElement): void {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.start(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    });
    el.addEventListener('pointermove', (e) => this.move(e.pointerId, e.clientX, e.clientY, e.timeStamp));
    el.addEventListener('pointerup', (e) => this.end(e.pointerId, e.clientX, e.clientY, e.timeStamp));
    el.addEventListener('pointercancel', (e) => this.cancel(e.pointerId));
  }
}
