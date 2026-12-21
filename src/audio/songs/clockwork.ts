// Uhrwerk-Stadt – „Das Herz der Uhr“. d-Moll mit mystischen Farben, 150 BPM (gleiches Tempo wie alle Songs).
// A: Spieluhr-Melodie (FM-Glöckchen mit Echo), Harfen-Arpeggien, tickende Uhr, Turmglocke, warme Streicher.
// B: dieselbe Melodie 1000 Jahre später – leiernde Kalimba (Bandschwankung), Abendstreicher, Windspiel; die Uhr steht still.
// Mystik über Akkordfarben: lydische #11 über B-Dur, neapolitanisches Es-Dur, Moll-Subdominante (b-Moll) vor dem Schluss.
// Teil 1 „Aufziehen“: Halbzeit-Groove, sehnsüchtig. Teil 2 „Unruh“: phrygisch, drängend. Teil 3 „Glockenturm“: Hymne in F-Dur.
import type { SongDef } from './SongDef';

export const CLOCKWORK_SONG: SongDef = {
  id: 'clockwork',
  bpm: 150,
  style: 'box',
  parts: [
    {
      name: 'Aufziehen',
      // Dm9 – B♭maj7 – Fmaj7 – C/E – Gm9 – B♭maj7♯11 – A7sus4 – A7
      chords: [
        ['D3', 'F3', 'A3', 'E4'],
        ['Bb2', 'D3', 'F3', 'A3'],
        ['F2', 'C3', 'E3', 'A3'],
        ['E2', 'C3', 'G3', 'D4'],
        ['G2', 'Bb2', 'D3', 'A3'],
        ['Bb2', 'D3', 'F3', 'E4'],
        ['A2', 'D3', 'E3', 'G3'],
        ['A2', 'C#3', 'E3', 'G3'],
      ],
      roots: ['D2', 'Bb1', 'F1', 'E1', 'G1', 'Bb1', 'A1', 'A1'],
      leads: [
        [
          ['A5', '~', '~', 'E5', 'F5', '~', 'A5', 'D6'],
          ['C6', '~', '~', 'A5', 'F5', '~', 'D5', '~'],
          ['E5', '~', '~', 'F5', 'A5', '~', 'C6', 'E6'],
          ['D6', '~', '~', '~', 'G5', '~', '~', '~'],
          ['A5', '~', '~', 'Bb5', 'D6', '~', 'F6', '~'],
          ['E6', '~', '~', 'D6', 'A5', '~', 'F5', '~'],
          ['D6', '~', '~', '~', 'E5', '~', 'A5', '~'],
          ['C#6', '~', '~', '~', '~', '~', null, null],
        ],
        [
          ['D6', '~', 'E6', 'F6', '~', 'E6', 'D6', 'A5'],
          ['F6', '~', '~', 'D6', '~', 'C6', 'A5', '~'],
          ['C6', '~', 'E6', '~', 'A6', '~', 'G6', 'E6'],
          ['G6', '~', '~', '~', 'E6', 'D6', 'C6', '~'],
          ['D6', '~', 'Bb5', '~', 'A5', '~', 'G5', 'A5'],
          ['Bb5', '~', 'D6', '~', 'E6', '~', 'F6', '~'],
          ['E6', '~', 'D6', '~', 'A5', '~', 'E6', '~'],
          ['C#6', '~', '~', '~', 'E6', '~', 'A6', '~'],
        ],
      ],
      verse: {
        // Lamento-Bass: Dm – Dm/C – B♭maj7 – A7 – Gm – Dm/F – E♭maj7 (neapolitanisch) – A7
        chords: [
          ['D3', 'F3', 'A3', 'E4'],
          ['C3', 'F3', 'A3', 'D4'],
          ['Bb2', 'D3', 'F3', 'A3'],
          ['A2', 'C#3', 'E3', 'G3'],
          ['G2', 'Bb2', 'D3', 'F3'],
          ['F2', 'A2', 'D3', 'F3'],
          ['Eb3', 'G3', 'Bb3', 'D4'],
          ['A2', 'C#3', 'E3', 'G3'],
        ],
        roots: ['D2', 'C2', 'Bb1', 'A1', 'G1', 'F1', 'Eb2', 'A1'],
        lead: [
          ['A4', '~', '~', '~', 'D5', '~', 'E5', '~'],
          ['F5', '~', '~', '~', 'E5', '~', 'D5', '~'],
          ['D5', '~', '~', '~', 'C5', '~', 'A4', '~'],
          ['E5', '~', '~', '~', '~', '~', null, null],
          ['D5', '~', '~', '~', 'Bb4', '~', 'G4', '~'],
          ['A4', '~', '~', '~', 'F4', '~', 'A4', 'D5'],
          ['G5', '~', '~', '~', 'F5', '~', 'D5', '~'],
          ['C#5', '~', '~', '~', '~', '~', null, null],
        ],
      },
      // 3-3-2: wiegender Bass wie ein Pendel
      bassA: ['R', null, null, 'F', null, null, 'O', null, 'R', null, null, 'F', null, 'O', null, null],
      bassB: ['R', null, null, null, null, null, 'F', null, 'R', null, null, null, 'O', null, null, null],
      stabs: { 0: '2n' },
      // Halbzeit: Snare nur auf der Drei
      kick: [0, 10],
      snare: [8],
    },
    {
      name: 'Unruh',
      // Dm(add9) – E♭maj7 – C(add9) – Dm7 – B♭maj7 – Gm7 – E♭maj7♯11 – A7(♭9)
      chords: [
        ['D3', 'A3', 'E4', 'F4'],
        ['Eb3', 'G3', 'Bb3', 'D4'],
        ['C3', 'G3', 'D4', 'E4'],
        ['D3', 'F3', 'A3', 'C4'],
        ['Bb2', 'F3', 'A3', 'D4'],
        ['G2', 'D3', 'F3', 'Bb3'],
        ['Eb3', 'Bb3', 'D4', 'A4'],
        ['A2', 'C#3', 'G3', 'Bb3'],
      ],
      roots: ['D2', 'Eb2', 'C2', 'D2', 'Bb1', 'G1', 'Eb2', 'A1'],
      leads: [
        [
          ['D6', '~', 'A5', '~', 'F6', '~', 'E6', 'D6'],
          ['Eb6', '~', '~', 'D6', 'Bb5', '~', 'G5', '~'],
          ['E6', '~', 'D6', '~', 'C6', '~', 'G5', '~'],
          ['A5', '~', '~', '~', 'F5', '~', 'A5', 'C6'],
          ['D6', '~', '~', 'C6', 'A5', '~', 'F5', '~'],
          ['G5', '~', 'Bb5', '~', 'D6', '~', 'F6', '~'],
          ['G6', '~', '~', 'F6', 'D6', '~', 'A5', '~'],
          ['C#6', '~', '~', '~', 'Bb5', '~', 'A5', '~'],
        ],
        [
          ['A5', 'D6', 'E6', 'F6', '~', 'E6', 'D6', '~'],
          ['G6', '~', 'F6', 'Eb6', '~', 'D6', 'Bb5', '~'],
          ['C6', 'D6', 'E6', 'G6', '~', 'E6', 'D6', '~'],
          ['F6', '~', 'E6', '~', 'D6', '~', 'A5', '~'],
          ['F6', '~', '~', 'E6', 'D6', '~', 'A5', '~'],
          ['Bb5', '~', 'D6', '~', 'F6', '~', 'G6', '~'],
          ['A6', '~', '~', 'G6', '~', 'F6', 'D6', '~'],
          ['E6', '~', '~', '~', 'C#6', '~', 'A5', '~'],
        ],
      ],
      verse: {
        // Dorisch: Dm – F/C – G/B – B♭maj7 – Dm9 – F/C – E♭maj7 – A
        chords: [
          ['D3', 'F3', 'A3', 'D4'],
          ['C3', 'F3', 'A3', 'C4'],
          ['B2', 'D3', 'G3', 'B3'],
          ['Bb2', 'D3', 'F3', 'A3'],
          ['D3', 'F3', 'A3', 'E4'],
          ['C3', 'F3', 'A3', 'C4'],
          ['Eb3', 'G3', 'Bb3', 'D4'],
          ['A2', 'C#3', 'E3', 'A3'],
        ],
        roots: ['D2', 'C2', 'B1', 'Bb1', 'D2', 'C2', 'Eb2', 'A1'],
        lead: [
          ['D5', '~', '~', '~', 'A4', '~', '~', '~'],
          ['C5', '~', '~', '~', 'F5', '~', '~', '~'],
          ['D5', '~', '~', '~', 'B4', '~', 'G4', '~'],
          ['A4', '~', '~', '~', '~', '~', null, null],
          ['F5', '~', '~', '~', 'E5', '~', 'D5', '~'],
          ['A5', '~', '~', '~', 'F5', '~', 'C5', '~'],
          ['Bb4', '~', '~', '~', 'D5', '~', 'G5', '~'],
          ['E5', '~', '~', '~', 'C#5', '~', null, null],
        ],
      },
      bassA: ['R', null, 'R', null, null, 'F', null, 'O', 'R', null, 'R', null, null, 'O', null, 'F'],
      bassB: ['R', null, null, null, 'F', null, null, null, 'R', null, null, null, 'O', null, null, null],
      stabs: { 0: '2n' },
      // Unruhiger, gebrochener Beat
      kick: [0, 3, 8, 10],
      snare: [4, 12],
    },
    {
      name: 'Glockenturm',
      // Fmaj7 – C/E – Dm9 – B♭maj7 – F/A – Gm9 – B♭m6 (Moll-Subdominante) – C7sus4
      chords: [
        ['F2', 'C3', 'E3', 'A3'],
        ['E2', 'C3', 'G3', 'C4'],
        ['D3', 'F3', 'A3', 'E4'],
        ['Bb2', 'F3', 'A3', 'D4'],
        ['A2', 'F3', 'A3', 'C4'],
        ['G2', 'Bb2', 'D3', 'A3'],
        ['Bb2', 'Db3', 'F3', 'G3'],
        ['C3', 'F3', 'G3', 'Bb3'],
      ],
      roots: ['F1', 'E1', 'D2', 'Bb1', 'A1', 'G1', 'Bb1', 'C2'],
      leads: [
        [
          ['A5', '~', 'C6', '~', 'F6', '~', 'E6', '~'],
          ['G6', '~', 'E6', '~', 'C6', '~', '~', '~'],
          ['D6', '~', 'F6', '~', 'A6', '~', 'G6', 'F6'],
          ['F6', '~', '~', '~', 'D6', '~', '~', '~'],
          ['C6', '~', 'F6', '~', 'A6', '~', 'C7', '~'],
          ['Bb6', '~', 'A6', '~', 'G6', '~', 'D6', '~'],
          ['Db6', '~', 'F6', '~', 'G6', '~', 'F6', 'Db6'],
          ['C6', '~', '~', '~', '~', '~', null, 'C6'],
        ],
        [
          ['F6', '~', 'E6', 'F6', '~', 'A6', 'G6', '~'],
          ['E6', '~', 'C6', '~', 'G5', '~', 'C6', 'E6'],
          ['F6', '~', '~', 'E6', 'D6', '~', 'A5', '~'],
          ['Bb5', '~', 'D6', '~', 'F6', '~', 'A6', '~'],
          ['A6', '~', 'G6', 'F6', '~', 'C6', 'A5', 'C6'],
          ['D6', '~', '~', 'A5', '~', 'Bb5', 'D6', 'G6'],
          ['F6', '~', '~', '~', 'Db6', '~', 'Bb5', '~'],
          ['C6', '~', '~', '~', 'E6', '~', 'G6', '~'],
        ],
      ],
      verse: {
        // Dm – B♭maj7 – F – C, Dm – B♭maj7 – Gm7 – C7sus4: steigt zum Glockenturm hinauf
        chords: [
          ['D3', 'F3', 'A3', 'E4'],
          ['Bb2', 'D3', 'F3', 'A3'],
          ['F2', 'A2', 'C3', 'F3'],
          ['C3', 'E3', 'G3', 'D4'],
          ['D3', 'F3', 'A3', 'E4'],
          ['Bb2', 'D3', 'F3', 'A3'],
          ['G2', 'Bb2', 'D3', 'F3'],
          ['C3', 'F3', 'G3', 'Bb3'],
        ],
        roots: ['D2', 'Bb1', 'F1', 'C2', 'D2', 'Bb1', 'G1', 'C2'],
        lead: [
          ['A4', '~', '~', '~', 'D5', '~', 'F5', '~'],
          ['F5', '~', '~', '~', 'D5', '~', '~', '~'],
          ['C5', '~', '~', '~', 'F5', '~', 'A5', '~'],
          ['G5', '~', '~', '~', 'E5', '~', '~', '~'],
          ['A5', '~', '~', '~', 'F5', '~', 'D5', '~'],
          ['D6', '~', '~', '~', 'A5', '~', 'F5', '~'],
          ['G5', '~', '~', '~', 'Bb5', '~', 'D6', '~'],
          ['C6', '~', '~', '~', '~', '~', null, null],
        ],
      },
      bassA: ['R', null, 'O', null, 'R', null, 'O', null, 'R', null, 'O', null, 'R', 'O', 'F', 'O'],
      bassB: ['R', null, null, 'R', null, null, 'O', null, 'R', null, null, 'R', null, 'F', null, null],
      stabs: { 0: '2n' },
      kick: [0, 4, 8, 12],
      snare: [4, 12],
      drive: true,
    },
  ],
};
