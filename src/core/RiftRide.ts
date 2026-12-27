// Fahrplan durch den Riss: Sog → Eintauchen → Schweben → Katapult in die nächste Welt. Reine Rechnung in Beats.
// Das Tempo ändert sich stark, der Weg stimmt am Ende trotzdem auf den Zentimeter (Hindernisse bleiben im Takt).
import { TUNING } from '../config/tuning';

const R = TUNING.rift;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const smooth = (x: number): number => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

/** off: kein Riss · ahead: steht vor dem Board · inside: ringsum nur Riss-Raum · exit: der Ausgang reißt auf. */
export type RiftMode = 'off' | 'ahead' | 'inside' | 'exit';

/** Fläche unter einer stückweise linearen Kurve bis x (Knoten [x, y], davor und danach 0). */
export function area(knots: readonly (readonly [number, number])[], x: number): number {
  let sum = 0;
  for (let i = 1; i < knots.length; i++) {
    const [x0, y0] = knots[i - 1];
    const [x1, y1] = knots[i];
    if (x <= x0) break;
    const u = Math.min(x, x1) - x0;
    sum += y0 * u + ((y1 - y0) * u * u) / (2 * (x1 - x0));
  }
  return sum;
}

export class RiftRide {
  mode: RiftMode = 'off';
  enter = 0;
  exit = 0;
  /** Eingang bzw. Ausgang: Abstand (m, − = vor dem Board) und Öffnung (1 = normale Größe). */
  z = -999;
  open = 0;
  /** Tempo der Lichtstreifen (m/s) und 0..1: wie ruhig es gerade ist. */
  flow = 0;
  calm = 0;
  /** 0..1: Sog vor dem Eingang bzw. Schub vor dem Ausgang. */
  pull = 0;
  launch = 0;
  private metres = 1;
  private readonly knots: [number, number][] = Array.from({ length: 6 }, () => [0, 0]);

  /** Eintauchen und Austritt (Beats), Meter pro Beat davor und danach. */
  begin(enter: number, exit: number, metresIn: number, metresOut: number): void {
    this.enter = enter;
    this.exit = exit;
    this.metres = metresIn;
    this.mode = 'ahead';
    const up = R.pullPeak * metresIn;
    const kick = R.kick * metresOut;
    const hold = exit - R.push - (enter + R.brake);
    // Was Sog und Katapult zu weit fahren, wird im Riss (unsichtbar) wieder eingespart
    const slow = -((up * (R.pullBeats + R.brake) + kick * (R.push + R.settle)) / 2) / (R.brake / 2 + hold + R.push / 2);
    const xs = [enter - R.pullBeats, enter, enter + R.brake, exit - R.push, exit, exit + R.settle];
    const ys = [0, up, slow, slow, kick, 0];
    for (let i = 0; i < 6; i++) {
      this.knots[i][0] = xs[i];
      this.knots[i][1] = ys[i];
    }
  }

  stop(): void {
    this.mode = 'off';
    this.calm = this.pull = this.launch = this.flow = 0;
    this.knots[5][0] = -1e9;
  }

  /** So viele Meter ist die Welt der Musik voraus (+) oder hinterher (−). */
  offset(beat: number): number {
    return beat >= this.knots[5][0] ? 0 : area(this.knots, beat);
  }

  /** Alles für diesen Moment ausrechnen. */
  update(beat: number): void {
    if (this.mode === 'off') return;
    const inB = beat - this.enter;
    const left = this.exit - beat;
    this.pull = clamp01(1 + inB / R.pullBeats) * (inB < 0 ? 1 : 1 - clamp01(inB / R.brake));
    this.launch = left > 0 ? clamp01(1 - left / R.launch) ** 2 : 1 - clamp01(-left / R.settle);
    if (inB < 0) {
      this.mode = 'ahead';
      this.z = inB * this.metres - (this.offset(this.enter) - this.offset(beat));
      this.open = R.openFar + (R.openNear - R.openFar) * smooth(1 + this.z / R.openFrom);
      this.calm = 0;
      this.flow = R.flowIn * (0.4 + 0.6 * this.pull);
    } else {
      const brake = smooth(inB / R.brake);
      this.calm = brake * (1 - smooth(this.launch * 1.6));
      this.flow = R.flowIn * (1 - brake) + R.flowSlow * brake + (R.flowOut - R.flowSlow) * this.launch;
      this.mode = left <= 0 ? 'off' : left < R.exitSeen ? 'exit' : 'inside';
      const w = clamp01(left / R.exitSeen);
      this.z = -R.exitFar * w;
      this.open = 0.1 + 1.1 * smooth((1 - w) * 1.7);
    }
    this.open *= this.gulp(this.z);
  }

  /** Kurz vor dem Durchtritt reißt er weit auf und füllt das ganze Bild. */
  gulp(z: number): number {
    return 1 + (R.gulp - 1) * smooth((z + R.gulpFrom) / (R.gulpFrom - 1));
  }
}
