// Kipp-Wüste – „Lied der Sandschraube“. Hidschas-Tonleiter (phrygisch-dominant): kleine Sekunde, große Terz – klingt nach Wüste, 150 BPM.
// A (Wüste): gezupfte Laute spielt das Ostinato, Handtrommeln im Maqsum-Rhythmus, Rohrflöte singt die Melodie, Bordun-Fläche.
// B (versunken): dieselben Noten unter Wasser – Glocken statt Laute, Luftblasen statt Trommeln, Walgesang als Melodie, alles dumpfer.
// Teil 1 „Karawane“: D-Hidschas, D – E♭ – Cm – D. Teil 2 „Versunkener Tempel“: G-Hidschas, ruhiger, dunkler.
// Teil 3 „Sandsturm“: A-Hidschas, treibend, Finale.
import type { SongDef } from './SongDef';

export const DESERT_SONG: SongDef = {
  id: 'desert',
  bpm: 150,
  style: 'desert',
  parts: [
    {
      name: 'Karawane',
      // D – E♭ – Cm – D | Gm – E♭ – Cm – D7
      chords: [
        ['D3', 'F#3', 'A3', 'D4'],
        ['Eb3', 'G3', 'Bb3', 'Eb4'],
        ['C3', 'Eb3', 'G3', 'C4'],
        ['D3', 'F#3', 'A3', 'D4'],
        ['G2', 'Bb2', 'D3', 'G3'],
        ['Eb3', 'G3', 'Bb3', 'Eb4'],
        ['C3', 'Eb3', 'G3', 'C4'],
        ['D3', 'F#3', 'A3', 'C4'],
      ],
      roots: ['D2', 'Eb2', 'C2', 'D2', 'G1', 'Eb2', 'C2', 'D2'],
      leads: [
        [
          ['D5', '~', 'Eb5', 'F#5', '~', 'G5', 'A5', '~'],
          ['Bb5', '~', 'A5', 'G5', '~', 'F#5', 'G5', '~'],
          ['G5', '~', 'Eb5', '~', 'C5', '~', 'Eb5', 'G5'],
          ['F#5', '~', '~', '~', 'Eb5', '~', 'D5', '~'],
          ['D5', '~', 'G5', '~', 'Bb5', '~', 'A5', 'G5'],
          ['G5', '~', 'Bb5', '~', 'Eb6', '~', 'D6', 'C6'],
          ['C6', '~', 'Bb5', 'A5', '~', 'G5', 'F#5', 'G5'],
          ['A5', '~', '~', '~', 'F#5', '~', 'Eb5', 'D5'],
        ],
        [
          ['A5', '~', 'D6', '~', 'Eb6', '~', 'D6', 'A5'],
          ['G5', '~', 'Bb5', '~', 'Eb6', '~', 'D6', 'Bb5'],
          ['C6', '~', '~', 'G5', '~', 'Eb6', 'D6', 'C6'],
          ['D6', '~', '~', '~', 'F#5', '~', 'A5', '~'],
          ['G5', '~', 'Bb5', 'D6', '~', 'G6', 'F#6', 'D6'],
          ['Eb6', '~', 'D6', '~', 'Bb5', '~', 'G5', 'Bb5'],
          ['A5', '~', 'G5', '~', 'F#5', '~', 'Eb5', '~'],
          ['D5', '~', '~', '~', '~', '~', null, null],
        ],
      ],
      verse: {
        // D – Cm – D – E♭ | Gm – Cm – E♭ – D
        chords: [
          ['D3', 'F#3', 'A3', 'D4'],
          ['C3', 'Eb3', 'G3', 'C4'],
          ['D3', 'F#3', 'A3', 'D4'],
          ['Eb3', 'G3', 'Bb3', 'Eb4'],
          ['G2', 'Bb2', 'D3', 'G3'],
          ['C3', 'Eb3', 'G3', 'C4'],
          ['Eb3', 'G3', 'Bb3', 'Eb4'],
          ['D3', 'F#3', 'A3', 'D4'],
        ],
        roots: ['D2', 'C2', 'D2', 'Eb2', 'G1', 'C2', 'Eb2', 'D2'],
        lead: [
          ['A4', '~', '~', '~', 'F#4', '~', 'G4', 'A4'],
          ['G4', '~', '~', '~', 'Eb4', '~', '~', '~'],
          ['F#4', '~', 'A4', '~', 'D5', '~', 'C5', 'A4'],
          ['Bb4', '~', '~', '~', 'G4', '~', '~', '~'],
          ['D4', '~', 'G4', '~', 'Bb4', '~', 'A4', 'G4'],
          ['Eb4', '~', 'G4', '~', 'C5', '~', 'Bb4', 'A4'],
          ['G4', '~', 'Bb4', '~', 'Eb5', '~', 'D5', 'C5'],
          ['D5', '~', '~', '~', '~', '~', null, null],
        ],
      },
      // Laute: wiegt sich hin und her wie ein Kamel
      riff: [0, 0, 1, 2, 1, 0, 4, 3, 2, 1, 2, 3, 4, 3, 2, 1],
      bassA: ['R', null, null, 'R', null, null, 'O', null, 'R', null, 'F', null, 'R', null, 'O', null],
      bassB: ['R', null, null, null, null, null, 'R', null, 'R', null, null, null, null, null, 'F', null],
      stabs: { 0: '2n' },
      kick: [0, 6, 8],
      snare: [4, 12],
    },
    {
      name: 'Versunkener Tempel',
      // G – A♭ – Fm – G | Cm – A♭ – Fm – G7
      chords: [
        ['G2', 'B2', 'D3', 'G3'],
        ['Ab2', 'C3', 'Eb3', 'Ab3'],
        ['F2', 'Ab2', 'C3', 'F3'],
        ['G2', 'B2', 'D3', 'G3'],
        ['C3', 'Eb3', 'G3', 'C4'],
        ['Ab2', 'C3', 'Eb3', 'Ab3'],
        ['F2', 'Ab2', 'C3', 'F3'],
        ['G2', 'B2', 'D3', 'F3'],
      ],
      roots: ['G1', 'Ab1', 'F1', 'G1', 'C2', 'Ab1', 'F1', 'G1'],
      leads: [
        [
          ['G5', '~', '~', 'Ab5', '~', 'B5', 'C6', '~'],
          ['C6', '~', 'Ab5', '~', 'Eb5', '~', 'Ab5', 'C6'],
          ['Ab5', '~', 'G5', 'F5', '~', 'Eb5', 'F5', '~'],
          ['G5', '~', '~', '~', 'D5', '~', 'B4', '~'],
          ['C5', '~', 'Eb5', '~', 'G5', '~', 'C6', 'Bb5'],
          ['Ab5', '~', 'C6', '~', 'Eb6', '~', 'D6', 'C6'],
          ['C6', '~', 'Ab5', '~', 'F5', '~', 'Ab5', 'B5'],
          ['C6', '~', 'B5', '~', '~', '~', 'G5', '~'],
        ],
        [
          ['D6', '~', 'C6', 'B5', '~', 'Ab5', 'B5', '~'],
          ['C6', '~', 'Eb6', '~', '~', 'C6', 'Ab5', '~'],
          ['F6', '~', 'Eb6', '~', 'C6', '~', 'Ab5', '~'],
          ['B5', '~', '~', '~', 'G5', '~', '~', '~'],
          ['G5', '~', 'C6', '~', 'Eb6', '~', 'G6', 'F6'],
          ['Eb6', '~', 'C6', '~', 'Ab5', '~', 'C6', 'Eb6'],
          ['D6', '~', 'C6', 'B5', '~', 'Ab5', 'G5', 'F5'],
          ['G5', '~', '~', '~', '~', '~', null, null],
        ],
      ],
      verse: {
        // G – Fm – A♭ – G | Cm – Fm – A♭ – G7
        chords: [
          ['G2', 'B2', 'D3', 'G3'],
          ['F2', 'Ab2', 'C3', 'F3'],
          ['Ab2', 'C3', 'Eb3', 'Ab3'],
          ['G2', 'B2', 'D3', 'G3'],
          ['C3', 'Eb3', 'G3', 'C4'],
          ['F2', 'Ab2', 'C3', 'F3'],
          ['Ab2', 'C3', 'Eb3', 'Ab3'],
          ['G2', 'B2', 'D3', 'F3'],
        ],
        roots: ['G1', 'F1', 'Ab1', 'G1', 'C2', 'F1', 'Ab1', 'G1'],
        lead: [
          ['D4', '~', 'G4', '~', 'B4', '~', '~', '~'],
          ['C5', '~', 'Ab4', '~', 'F4', '~', '~', '~'],
          ['Eb4', '~', 'Ab4', '~', 'C5', '~', 'B4', 'Ab4'],
          ['B4', '~', '~', '~', 'G4', '~', '~', '~'],
          ['G4', '~', 'C5', '~', 'Eb5', '~', 'D5', 'C5'],
          ['Ab4', '~', '~', '~', 'F4', '~', '~', '~'],
          ['Eb4', '~', 'Ab4', '~', 'C5', '~', 'Eb5', 'D5'],
          ['B4', '~', '~', '~', '~', '~', null, null],
        ],
      },
      // Steigt in Wellen auf und fällt zurück
      riff: [0, 2, 1, 3, 0, 2, 4, 2, 0, 2, 1, 3, 4, 3, 2, 1],
      bassA: ['R', null, null, null, 'F', null, 'R', null, null, 'R', null, null, 'O', null, 'F', null],
      bassB: ['R', null, null, null, null, null, null, null, 'R', null, null, null, 'F', null, null, null],
      stabs: { 0: '2n' },
      kick: [0, 6, 10],
      snare: [4, 12],
    },
    {
      name: 'Sandsturm',
      // A – B♭ – Gm – A | Dm – B♭ – Gm – A7
      chords: [
        ['A2', 'C#3', 'E3', 'A3'],
        ['Bb2', 'D3', 'F3', 'Bb3'],
        ['G2', 'Bb2', 'D3', 'G3'],
        ['A2', 'C#3', 'E3', 'A3'],
        ['D3', 'F3', 'A3', 'D4'],
        ['Bb2', 'D3', 'F3', 'Bb3'],
        ['G2', 'Bb2', 'D3', 'G3'],
        ['A2', 'C#3', 'E3', 'G3'],
      ],
      roots: ['A1', 'Bb1', 'G1', 'A1', 'D2', 'Bb1', 'G1', 'A1'],
      leads: [
        [
          ['E5', '~', 'A5', '~', 'Bb5', '~', 'C#6', '~'],
          ['D6', '~', '~', 'C#6', '~', 'Bb5', 'A5', '~'],
          ['G5', '~', 'Bb5', '~', 'D6', '~', 'Bb5', 'G5'],
          ['A5', '~', '~', '~', 'E5', '~', 'C#5', '~'],
          ['D5', '~', 'F5', '~', 'A5', '~', 'D6', '~'],
          ['F6', '~', 'D6', '~', 'Bb5', '~', 'D6', 'F6'],
          ['E6', '~', 'D6', '~', 'C#6', '~', 'Bb5', 'A5'],
          ['A5', '~', '~', '~', '~', '~', 'G5', '~'],
        ],
        [
          ['A5', '~', 'C#6', 'E6', '~', 'A6', 'G6', 'E6'],
          ['F6', '~', 'D6', '~', 'Bb5', '~', 'D6', 'F6'],
          ['G6', '~', '~', 'F6', '~', 'D6', 'Bb5', 'D6'],
          ['C#6', '~', '~', '~', 'E6', '~', '~', '~'],
          ['F6', '~', 'E6', 'D6', '~', 'A5', 'D6', 'F6'],
          ['D6', '~', 'Bb5', '~', 'F5', '~', 'Bb5', 'D6'],
          ['C#6', '~', 'Bb5', '~', 'A5', '~', 'G5', 'F5'],
          ['E5', '~', '~', '~', '~', '~', null, null],
        ],
      ],
      verse: {
        // Dm – B♭ – A – A | Dm – Gm – B♭ – A7
        chords: [
          ['D3', 'F3', 'A3', 'D4'],
          ['Bb2', 'D3', 'F3', 'Bb3'],
          ['A2', 'C#3', 'E3', 'A3'],
          ['A2', 'C#3', 'E3', 'A3'],
          ['D3', 'F3', 'A3', 'D4'],
          ['G2', 'Bb2', 'D3', 'G3'],
          ['Bb2', 'D3', 'F3', 'Bb3'],
          ['A2', 'C#3', 'E3', 'G3'],
        ],
        roots: ['D2', 'Bb1', 'A1', 'A1', 'D2', 'G1', 'Bb1', 'A1'],
        lead: [
          ['D4', '~', 'F4', '~', 'A4', '~', 'G4', 'F4'],
          ['F4', '~', '~', '~', 'D4', '~', '~', '~'],
          ['E4', '~', 'A4', '~', 'C#5', '~', 'Bb4', 'A4'],
          ['A4', '~', '~', '~', '~', '~', 'E4', '~'],
          ['F4', '~', 'A4', '~', 'D5', '~', 'C5', 'A4'],
          ['Bb4', '~', '~', '~', 'G4', '~', '~', '~'],
          ['F4', '~', 'Bb4', '~', 'D5', '~', 'C#5', 'Bb4'],
          ['A4', '~', '~', '~', '~', '~', null, null],
        ],
      },
      // Sturm: fällt herab und reißt wieder hoch
      riff: [4, 3, 2, 0, 4, 3, 2, 0, 1, 2, 3, 4, 3, 2, 1, 2],
      bassA: ['R', null, 'O', null, 'R', 'R', 'O', null, 'R', null, 'O', null, 'R', 'F', 'O', 'F'],
      bassB: ['R', null, null, 'R', null, null, 'R', null, 'R', null, null, 'R', null, null, 'O', null],
      stabs: { 0: '2n' },
      kick: [0, 4, 8, 12],
      snare: [4, 12],
      drive: true,
    },
  ],
};
