// Glättet die Bildzeit: Safari rundet Zeitstempel auf ganze Millisekunden (16, 17, 17 …), das lässt bei hohem
// Tempo alles leicht zittern. Gleichmäßige Bilder bekommen eine gleichmäßige Zeit, echte Aussetzer bleiben erhalten.
export class FramePacer {
  private avg = 0;
  /** Differenz zwischen echter und ausgegebener Zeit – wird sanft abgebaut, nichts geht verloren. */
  private debt = 0;

  reset(): void {
    this.avg = this.debt = 0;
  }

  next(raw: number): number {
    if (!this.avg || Math.abs(raw - this.avg) > this.avg * 0.25) {
      // Aussetzer oder neue Bildrate: echte Zeit nehmen; der Mittelwert zieht nur nach, wenn es so bleibt
      this.avg = this.avg ? this.avg + (raw - this.avg) * 0.2 : raw;
      return raw;
    }
    this.avg += (raw - this.avg) * 0.05;
    this.debt += raw - this.avg;
    const fix = this.debt * 0.05;
    this.debt -= fix;
    return this.avg + fix;
  }
}
