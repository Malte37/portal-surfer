// Song-Format: gleiche Akkorde und Rhythmen für A und B, nur die Instrumente unterscheiden sich.

/** Ein Takt = 16 Sechzehntel. Melodie in Achteln: Note, null = Pause, '~' = vorherige Note halten. */
export type MelodyBar = (string | null)[];

/** Eine Song-Variation (pro Runde eine andere): eigene Akkorde, Melodien, Bass und Groove. */
export interface SongPart {
  name: string;
  /** Akkordtöne pro Takt (8 Takte, tiefste zuerst). */
  chords: string[][];
  /** Basston pro Takt. */
  roots: string[];
  /** Zwei Melodien à 8 Takte × 8 Achtel (erste und zweite Hälfte des Höhepunkts). */
  leads: MelodyBar[][];
  /** Bassmuster A und B: 16 Schritte, 'R' Grundton, 'O' Oktave, 'F' Quinte, null Pause. */
  bassA: (string | null)[];
  bassB: (string | null)[];
  /** Akkord-Stabs: Schritt → Notenlänge. */
  stabs: Record<number, string>;
  /** Groove: Kick- und Snare-Schritte (0–15). */
  kick: number[];
  snare: number[];
  /** Finale: Hats auf jedem Sechzehntel, offene Hats auf den Offbeats. */
  drive?: boolean;
  /** Ostinato (Spieluhr-Riff): 16 Schritte, Index in [Akkordtöne +12 …, oberster Ton +24]. */
  riff?: number[];
  /** Strophe für Einstieg, Aufbau und Portal-Pause (sonst gelten die Refrain-Akkorde überall). */
  verse?: { chords: string[][]; roots: string[]; lead: MelodyBar[] };
}

export interface SongDef {
  id: string;
  bpm: number;
  /** Instrumente: Orgel/Glockenspiel (Kürbis), Chiptune (Pixel), Spieluhr (Uhrwerk), Spielzeug (Kinderzimmer) , Wüste (Laute, Handtrommeln ↔ Unterwasser), Dschungel (Marimba, Panflöte ↔ Harfe, Horn, Chor) oder Nexus (Gitarren, Blech ↔ Orgel, Chor, Glocke). */
  style?: 'organ' | 'chip' | 'box' | 'toy' | 'desert' | 'jungle' | 'nexus';
  /** Variation 0 = Runde 1, danach wechseln 1 und 2 ab. */
  parts: SongPart[];
}

export interface NoteEvent {
  step: number; // 0..127 im 8-Takt-Zyklus (Sechzehntel)
  note: string;
  /** Länge in Sechzehnteln. */
  len: number;
}

/** Melodie (Achtel) in Noten-Ereignisse mit Länge umrechnen. */
export function melodyEvents(bars: MelodyBar[]): NoteEvent[] {
  const flat = bars.flat();
  const out: NoteEvent[] = [];
  for (let i = 0; i < flat.length; i++) {
    const n = flat[i];
    if (!n || n === '~') continue;
    let len = 1;
    while (i + len < flat.length && flat[i + len] === '~') len++;
    out.push({ step: i * 2, note: n, len: len * 2 });
  }
  return out;
}

const NOTE_INDEX: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

/** Note um Halbtöne verschieben ("D2", 12 → "D3"). */
export function transpose(note: string, semis: number): string {
  const m = /^([A-G][b#]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`Ungültige Note ${note}`);
  const midi = NOTE_INDEX[m[1]] + (Number(m[2]) + 1) * 12 + semis;
  return `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}
