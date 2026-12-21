// Uhrwerk-Stadt – „Das Herz der Uhr“. d-Moll harmonisch (A-Dur als Dominante = mystisch), 150 BPM.
// Herzstück ist ein Spieluhr-Ostinato (Riff), das von Anfang an läuft wie ein aufgezogenes Uhrwerk –
// darüber ein Hook mit punktierten Sprüngen. A: Spieluhr + Glas-Lead, Säge-Bass, Ticken, Turmglocke.
// B (Rost): dieselben Noten auf Kalimba und gehauchter Flöte, alles leiert (Bandschwankung), Windspiel.
// Teil 1 „Aufziehen“: episch i–VI–VII–V. Teil 2 „Unruh“: phrygisch (Es-Dur über d), gebrochener Beat.
// Teil 3 „Glockenturm“: Hymne in F-Dur, kippt am Ende nach A-Dur zurück.
import type { SongDef } from './SongDef';

export const CLOCKWORK_SONG: SongDef = {
  id: 'clockwork',
  bpm: 150,
  style: 'box',
  parts: [
    {
      name: 'Aufziehen',
      // Dm – B♭ – C – A | Dm – B♭ – Gm – A7
      chords: [
        ['D3', 'F3', 'A3', 'D4'],
        ['Bb2', 'D3', 'F3', 'Bb3'],
        ['C3', 'E3', 'G3', 'C4'],
        ['A2', 'C#3', 'E3', 'A3'],
        ['D3', 'F3', 'A3', 'D4'],
        ['Bb2', 'D3', 'F3', 'Bb3'],
        ['G2', 'Bb2', 'D3', 'G3'],
        ['A2', 'C#3', 'E3', 'G3'],
      ],
      roots: ['D2', 'Bb1', 'C2', 'A1', 'D2', 'Bb1', 'G1', 'A1'],
      leads: [
        [
          ['D6', '~', 'A5', 'D6', 'E6', 'F6', '~', 'E6'],
          ['D6', '~', '~', 'A5', '~', 'F5', 'G5', 'A5'],
          ['G5', '~', 'C6', '~', 'E6', '~', 'D6', 'C6'],
          ['C#6', '~', '~', '~', 'E6', '~', 'A6', '~'],
          ['A6', '~', 'F6', 'D6', '~', 'A5', 'D6', 'F6'],
          ['G6', '~', 'F6', '~', 'D6', '~', 'Bb5', 'D6'],
          ['G6', '~', 'A6', '~', 'Bb6', '~', 'A6', 'G6'],
          ['A6', '~', '~', '~', 'C#6', '~', 'E6', '~'],
        ],
        [
          ['F6', 'E6', 'D6', 'A5', '~', 'D6', 'F6', 'A6'],
          ['G6', '~', 'F6', 'D6', '~', 'Bb5', 'D6', 'F6'],
          ['E6', '~', 'G6', '~', 'C7', '~', 'G6', 'E6'],
          ['F6', '~', 'E6', '~', 'C#6', '~', 'A5', '~'],
          ['D6', '~', 'A6', '~', 'G6', 'F6', 'E6', 'F6'],
          ['D6', '~', '~', '~', 'F6', '~', 'Bb6', '~'],
          ['A6', '~', 'G6', '~', 'F6', '~', 'E6', '~'],
          ['E6', '~', '~', '~', 'C#6', '~', 'A5', '~'],
        ],
      ],
      verse: {
        // Dm – Dm/C – B♭maj7 – A | Dm – Dm/C – E♭ (neapolitanisch) – A7
        chords: [
          ['D3', 'F3', 'A3', 'D4'],
          ['C3', 'F3', 'A3', 'D4'],
          ['Bb2', 'D3', 'F3', 'A3'],
          ['A2', 'C#3', 'E3', 'A3'],
          ['D3', 'F3', 'A3', 'D4'],
          ['C3', 'F3', 'A3', 'D4'],
          ['Eb3', 'G3', 'Bb3', 'Eb4'],
          ['A2', 'C#3', 'E3', 'G3'],
        ],
        roots: ['D2', 'C2', 'Bb1', 'A1', 'D2', 'C2', 'Eb2', 'A1'],
        lead: [
          ['D5', '~', 'F5', '~', 'E5', '~', 'A4', '~'],
          ['D5', '~', 'F5', '~', 'G5', '~', 'A5', '~'],
          ['F5', '~', '~', 'E5', 'D5', '~', '~', '~'],
          ['C#5', '~', '~', '~', 'E5', '~', '~', '~'],
          ['D5', '~', 'F5', '~', 'E5', '~', 'A4', '~'],
          ['D5', '~', 'F5', '~', 'A5', '~', 'C6', '~'],
          ['Bb5', '~', '~', 'A5', 'G5', '~', '~', '~'],
          ['A5', '~', '~', '~', '~', '~', null, null],
        ],
      },
      // Uhrwerk-Ostinato: oben schlägt der Spitzenton, unten pendelt der Grundton
      riff: [4, 0, 2, 0, 3, 0, 2, 0, 4, 0, 2, 0, 3, 0, 1, 0],
      bassA: ['R', null, 'R', 'O', null, 'R', null, 'F', 'R', null, 'R', 'O', null, 'R', 'O', null],
      bassB: ['R', null, null, 'R', null, null, 'O', null, 'R', null, null, 'R', null, null, 'F', null],
      stabs: { 0: '2n' },
      kick: [0, 4, 8, 12],
      snare: [4, 12],
    },
    {
      name: 'Unruh',
      // Dm – E♭ – Dm – C | B♭ – A – E♭ – A7 (phrygisch, dunkel)
      chords: [
        ['D3', 'F3', 'A3', 'D4'],
        ['Eb3', 'G3', 'Bb3', 'Eb4'],
        ['D3', 'F3', 'A3', 'D4'],
        ['C3', 'E3', 'G3', 'C4'],
        ['Bb2', 'D3', 'F3', 'Bb3'],
        ['A2', 'C#3', 'E3', 'A3'],
        ['Eb3', 'G3', 'Bb3', 'Eb4'],
        ['A2', 'C#3', 'E3', 'G3'],
      ],
      roots: ['D2', 'Eb2', 'D2', 'C2', 'Bb1', 'A1', 'Eb2', 'A1'],
      leads: [
        [
          ['D6', '~', '~', 'A5', '~', 'D6', 'Eb6', 'D6'],
          ['Bb5', '~', '~', 'G5', '~', 'Bb5', 'D6', 'Eb6'],
          ['F6', '~', '~', 'D6', '~', 'A5', 'F6', 'E6'],
          ['E6', '~', 'D6', '~', 'C6', '~', 'G5', '~'],
          ['D6', '~', '~', 'Bb5', '~', 'F6', '~', 'D6'],
          ['C#6', '~', '~', 'E6', '~', 'A6', '~', 'G6'],
          ['G6', '~', 'F6', 'Eb6', '~', 'D6', 'Bb5', '~'],
          ['A5', '~', '~', '~', 'C#6', '~', 'E6', '~'],
        ],
        [
          ['A6', '~', 'G6', 'F6', '~', 'E6', 'F6', 'D6'],
          ['Eb6', '~', 'D6', 'Bb5', '~', 'G5', 'Bb5', 'Eb6'],
          ['D6', '~', 'A5', 'F5', '~', 'A5', 'D6', 'F6'],
          ['G6', '~', 'E6', 'C6', '~', 'E6', 'G6', '~'],
          ['F6', '~', 'D6', 'Bb5', '~', 'D6', 'F6', 'Bb6'],
          ['A6', '~', '~', '~', 'E6', '~', 'C#6', '~'],
          ['Eb6', '~', 'G6', '~', 'Bb6', '~', 'A6', 'G6'],
          ['A6', '~', '~', '~', '~', '~', null, null],
        ],
      ],
      verse: {
        chords: [
          ['D3', 'F3', 'A3', 'D4'],
          ['Eb3', 'G3', 'Bb3', 'Eb4'],
          ['D3', 'F3', 'A3', 'D4'],
          ['Eb3', 'G3', 'Bb3', 'Eb4'],
          ['Bb2', 'D3', 'F3', 'Bb3'],
          ['A2', 'C#3', 'E3', 'A3'],
          ['G2', 'Bb2', 'D3', 'G3'],
          ['A2', 'C#3', 'E3', 'G3'],
        ],
        roots: ['D2', 'Eb2', 'D2', 'Eb2', 'Bb1', 'A1', 'G1', 'A1'],
        lead: [
          ['D5', '~', '~', '~', 'Eb5', '~', 'D5', '~'],
          ['G5', '~', '~', '~', 'F5', '~', 'Eb5', '~'],
          ['D5', '~', '~', '~', 'A4', '~', 'D5', '~'],
          ['Bb4', '~', '~', '~', '~', '~', null, null],
          ['F5', '~', '~', '~', 'D5', '~', 'Bb4', '~'],
          ['C#5', '~', '~', '~', 'E5', '~', 'A5', '~'],
          ['G5', '~', '~', '~', 'F5', '~', 'D5', 'Bb4'],
          ['A4', '~', '~', '~', '~', '~', null, null],
        ],
      },
      // Unruhig: springt zwischen Grundton und Spitze, im Achtel versetzt
      riff: [0, 2, 4, 2, 0, 3, 4, 3, 0, 2, 4, 2, 1, 3, 4, 3],
      bassA: ['R', null, null, 'R', null, null, 'O', null, null, 'R', null, 'F', 'O', null, 'R', null],
      bassB: ['R', null, null, null, 'F', null, null, null, 'R', null, null, null, 'O', null, null, null],
      stabs: { 0: '2n' },
      // Gebrochener Beat
      kick: [0, 3, 6, 10],
      snare: [4, 12],
    },
    {
      name: 'Glockenturm',
      // F – C – Dm – B♭ | F – C – B♭ – A (Hymne, kippt zurück nach d-Moll)
      chords: [
        ['F3', 'A3', 'C4', 'F4'],
        ['C3', 'E3', 'G3', 'C4'],
        ['D3', 'F3', 'A3', 'D4'],
        ['Bb2', 'D3', 'F3', 'Bb3'],
        ['F3', 'A3', 'C4', 'F4'],
        ['C3', 'E3', 'G3', 'C4'],
        ['Bb2', 'D3', 'F3', 'Bb3'],
        ['A2', 'C#3', 'E3', 'A3'],
      ],
      roots: ['F1', 'C2', 'D2', 'Bb1', 'F1', 'C2', 'Bb1', 'A1'],
      leads: [
        [
          ['C6', '~', 'F6', '~', 'G6', '~', 'A6', '~'],
          ['G6', '~', '~', 'E6', '~', 'C6', '~', '~'],
          ['A6', '~', 'G6', '~', 'F6', '~', 'E6', 'F6'],
          ['D6', '~', '~', '~', 'F6', '~', '~', '~'],
          ['C6', '~', 'F6', '~', 'G6', '~', 'A6', 'C7'],
          ['C7', '~', 'Bb6', '~', 'A6', '~', 'G6', '~'],
          ['F6', '~', 'G6', '~', 'A6', '~', 'Bb6', '~'],
          ['A6', '~', '~', '~', 'C#6', '~', 'E6', '~'],
        ],
        [
          ['A6', 'G6', 'F6', 'C6', '~', 'F6', 'A6', 'C7'],
          ['C7', '~', 'G6', '~', 'E6', '~', 'G6', '~'],
          ['F6', '~', 'A6', '~', 'D7', '~', 'C7', 'A6'],
          ['Bb6', '~', '~', '~', 'A6', '~', 'F6', '~'],
          ['A6', '~', 'C7', '~', 'A6', '~', 'F6', '~'],
          ['G6', '~', 'E6', '~', 'C6', '~', 'E6', 'G6'],
          ['Bb6', '~', 'A6', '~', 'G6', '~', 'F6', '~'],
          ['E6', '~', '~', '~', 'C#6', '~', 'A5', '~'],
        ],
      ],
      verse: {
        // Andalusisch: Dm – C – B♭ – A, zweimal, Melodie steigt
        chords: [
          ['D3', 'F3', 'A3', 'D4'],
          ['C3', 'E3', 'G3', 'C4'],
          ['Bb2', 'D3', 'F3', 'Bb3'],
          ['A2', 'C#3', 'E3', 'A3'],
          ['D3', 'F3', 'A3', 'D4'],
          ['C3', 'E3', 'G3', 'C4'],
          ['Bb2', 'D3', 'F3', 'Bb3'],
          ['A2', 'C#3', 'E3', 'G3'],
        ],
        roots: ['D2', 'C2', 'Bb1', 'A1', 'D2', 'C2', 'Bb1', 'A1'],
        lead: [
          ['A4', '~', 'D5', '~', 'F5', '~', 'E5', 'D5'],
          ['E5', '~', '~', '~', 'C5', '~', 'G4', '~'],
          ['F5', '~', '~', 'D5', '~', 'Bb4', '~', '~'],
          ['C#5', '~', '~', '~', 'A4', '~', '~', '~'],
          ['D5', '~', 'F5', '~', 'A5', '~', 'G5', 'F5'],
          ['G5', '~', '~', '~', 'E5', '~', 'C5', '~'],
          ['D5', '~', 'F5', '~', 'Bb5', '~', 'A5', 'G5'],
          ['A5', '~', '~', '~', '~', '~', null, null],
        ],
      },
      // Glockenspiel-Kaskade: rauf und runter wie ein Turmglockenspiel
      riff: [0, 1, 2, 4, 2, 1, 0, 1, 2, 4, 3, 2, 4, 3, 2, 1],
      bassA: ['R', null, 'O', 'R', null, 'R', 'O', null, 'R', null, 'O', 'R', null, 'R', 'F', 'O'],
      bassB: ['R', null, null, 'R', null, null, 'O', null, 'R', null, null, 'R', null, 'F', null, null],
      stabs: { 0: '2n' },
      kick: [0, 4, 8, 12],
      snare: [4, 12],
      drive: true,
    },
  ],
};
