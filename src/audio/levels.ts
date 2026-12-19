// Musik-Intensität: Stufe 0 (Intro) … 4 (alles). Steigt mit Takten im Run und mit der Kombo.
// 0 Kick + Pad · 1 + Bass + Hats · 2 + Snare + Stabs · 3 + Arpeggio · 4 + Melodie

/** bar: Takt seit Run-Start; combo: aktuelle Kombo. */
export function LEVEL_FOR(bar: number, combo: number): number {
  const byTime = bar < 2 ? 0 : bar < 4 ? 1 : bar < 8 ? 2 : bar < 16 ? 3 : 4;
  const byCombo = combo >= 4 ? 4 : combo >= 2 ? 3 : 0;
  return Math.max(byTime, byCombo);
}
