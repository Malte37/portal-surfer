// Instrumentengruppe einer Welt in einer Dimension. Nur die hörbare Gruppe ist eingesteckt und spielt –
// alles andere kostet auf dem iPhone dauerhaft Rechenzeit und Akku. Noten der stummen Gruppe werden gemerkt
// und beim Umschalten ab der aktuellen Stelle weitergespielt, der Song läuft also nahtlos durch.
import type * as ToneNS from 'tone';

type T = typeof ToneNS;
type Trigger = (...args: unknown[]) => unknown;

interface Playable {
  triggerAttackRelease: Trigger;
  setNote?: Trigger;
  get(): object;
}

interface Pending {
  id: number;
  call: Trigger;
  args: unknown[];
  /** Stelle der Zeit in args (Rauschen hat keine Tonhöhe). */
  at: number;
  time: number;
  end: number;
  /** Kann mitten im Ton einsteigen (Flächen, Melodien); gezupfte Klänge nicht. */
  holds: boolean;
}

export class Rack {
  readonly bus: ToneNS.Gain;
  readonly delay: ToneNS.Gain;
  readonly reverb: ToneNS.Gain;
  private on = false;
  private plugged = false;
  private offAt = 0;
  private readonly pending: Pending[] = [];
  private synths = 0;

  constructor(
    private readonly t: T,
    private readonly outs: { bus: ToneNS.InputNode; delay: ToneNS.InputNode; reverb: ToneNS.InputNode },
    /** Lautstärke-Ausgleich zwischen den Welten. */
    trim = 1,
  ) {
    this.bus = new t.Gain(trim);
    this.delay = new t.Gain(trim);
    this.reverb = new t.Gain(trim);
  }

  add(...list: unknown[]): void {
    for (const s of list as Playable[]) {
      const id = this.synths++;
      const at = s instanceof this.t.NoiseSynth ? 1 : 2;
      const env = (s.get() as { envelope?: { sustain?: number } }).envelope;
      const holds = (env?.sustain ?? 0) > 0.3;
      const play = s.triggerAttackRelease.bind(s);
      s.triggerAttackRelease = (...args) => {
        if (this.on) return play(...args);
        const time = args[at] as number;
        const end = time + this.t.Time(args[at - 1] as number).toSeconds();
        this.pending.push({ id, call: play, args, at, time, end, holds });
        return s;
      };
      if (!s.setNote) continue;
      const glide = s.setNote.bind(s);
      s.setNote = (...args) => {
        if (this.on) return glide(...args);
        this.pending.push({ id: -1, call: glide, args, at: 1, time: args[1] as number, end: args[1] as number, holds: false });
        return s;
      };
    }
  }

  get active(): boolean {
    return this.on;
  }

  /** Ab jetzt hörbar: einstecken und offene Noten nachholen. */
  open(now: number): void {
    if (this.on) return;
    this.on = true;
    this.plug(true);
    const soon = now + 0.012;
    const held = new Map<number, Pending>();
    for (const p of this.pending) if (p.time <= soon && p.holds && p.end - soon > 0.1) held.set(p.time * 1000 + p.id, p);
    for (const p of held.values()) this.replay(p, soon);
    for (const p of this.pending) if (p.time > soon) this.replay(p, p.time);
    this.pending.length = 0;
  }

  private replay(p: Pending, time: number): void {
    const args = p.args.slice();
    args[p.at] = time;
    if (time !== p.time) args[p.at - 1] = p.end - time;
    try {
      p.call(...args);
    } catch {
      // Eine verpasste Note ist egal
    }
  }

  /** Nicht mehr hörbar: spielt nichts Neues, wird nach dem Ausklingen ausgesteckt. */
  close(now: number, tail: number): void {
    if (!this.on) return;
    this.on = false;
    this.offAt = now + tail;
  }

  /** Aufräumen: ausgeklungene Gruppe ausstecken, verstrichene Noten vergessen. */
  update(now: number): void {
    if (this.on) return;
    if (this.plugged && now > this.offAt) this.plug(false);
    let n = 0;
    for (const p of this.pending) if (p.end > now) this.pending[n++] = p;
    this.pending.length = n;
  }

  reset(): void {
    this.pending.length = 0;
  }

  private plug(on: boolean): void {
    if (on === this.plugged) return;
    this.plugged = on;
    for (const k of ['bus', 'delay', 'reverb'] as const) {
      if (on) this[k].connect(this.outs[k]);
      else this[k].disconnect();
    }
  }
}
