// Schleuse vor dem Ausgang: Klänge, die nur ab und zu vorkommen, sind nur eingesteckt, solange sie klingen.
// Ein stiller, aber verbundener Synthesizer rechnet sonst dauerhaft mit.
import type * as ToneNS from 'tone';

export class Gate {
  readonly input: ToneNS.Gain;
  private open = false;
  private until = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly t: typeof ToneNS,
    private readonly out: ToneNS.InputNode,
    /** Ausklingen nach der letzten Note (s). */
    private readonly tail: number,
  ) {
    this.input = new t.Gain(1);
  }

  /** Offen halten bis time (Audio-Uhr) plus Ausklang. */
  wake(time: number): void {
    this.until = Math.max(this.until, time + this.tail);
    if (this.open) return;
    this.open = true;
    this.input.connect(this.out);
    this.watch();
  }

  private watch(): void {
    // Bei angehaltener Audio-Uhr (Pause) einfach später noch einmal nachsehen
    const left = Math.max(0.5, this.until - this.t.immediate());
    this.timer ??= setTimeout(() => {
      this.timer = null;
      if (this.t.immediate() < this.until) return this.watch();
      this.open = false;
      this.input.disconnect();
    }, left * 1000);
  }

  /** Diese Instrumente öffnen die Schleuse beim Spielen von selbst. */
  guard(...synths: unknown[]): void {
    for (const s of synths as { triggerAttackRelease: (...a: unknown[]) => unknown }[]) {
      const at = s instanceof this.t.NoiseSynth ? 1 : 2;
      const play = s.triggerAttackRelease.bind(s);
      s.triggerAttackRelease = (...a) => {
        this.wake((a[at] as number) + this.t.Time(a[at - 1] as number).toSeconds());
        return play(...a);
      };
    }
  }
}
