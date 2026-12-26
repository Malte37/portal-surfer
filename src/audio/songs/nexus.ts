// Nexus – „Der Verschlinger“. Endkampf in d-Moll, 150 BPM: spannend, aber mystisch und episch.
// Beide Dimensionen spielen dieselbe Melodie. A (Leere): Chor, Streicher, Harfe, tiefes Blech. B (Supernova):
// Kirchenorgel, Chor, Horn, Glocke. Ein Thema trägt alle drei Teile und wächst mit dem Kampf.
import type { SongDef } from './SongDef';

const DM = ['D3', 'F3', 'A3', 'D4'];
const BB = ['Bb2', 'D3', 'F3', 'Bb3'];
const A = ['A2', 'C#3', 'E3', 'A3'];
const EB = ['Eb3', 'G3', 'Bb3', 'Eb4'];
const GM = ['G2', 'Bb2', 'D3', 'G3'];
const G = ['G2', 'B2', 'D3', 'G3'];
const F = ['F2', 'A2', 'C3', 'F3'];
const D = ['D3', 'F#3', 'A3', 'D4'];
const EM = ['E3', 'G3', 'B3', 'E4'];
const C = ['C3', 'E3', 'G3', 'C4'];
const AM = ['A2', 'C3', 'E3', 'A3'];
const B7 = ['B2', 'D#3', 'F#3', 'B3'];

export const NEXUS_SONG: SongDef = {
  id: 'nexus',
  bpm: 150,
  style: 'nexus',
  parts: [
    {
      name: 'Erwachen',
      // Das Thema: Quintsprung nach oben, langsam zurück. Halbes Tempo im Schlagzeug, weit und geheimnisvoll
      chords: [DM, BB, F, C, GM, DM, EB, A],
      roots: ['D2', 'Bb1', 'F1', 'C2', 'G1', 'D2', 'Eb2', 'A1'],
      leads: [
        [
          ['D5', '~', '~', 'A5', '~', '~', '~', 'G5'],
          ['F5', '~', '~', 'D5', '~', '~', '~', '~'],
          ['F5', '~', '~', 'C6', '~', '~', '~', 'Bb5'],
          ['G5', '~', '~', '~', 'E5', '~', 'G5', '~'],
          ['Bb5', '~', '~', 'D6', '~', '~', 'C6', 'Bb5'],
          ['A5', '~', '~', 'F5', '~', '~', '~', 'A5'],
          ['Bb5', '~', '~', 'G5', '~', '~', 'Eb6', '~'],
          ['C#6', '~', '~', '~', 'E6', '~', '~', '~'],
        ],
        [
          ['D6', '~', '~', '~', 'A5', '~', 'D6', '~'],
          ['F6', '~', '~', '~', 'D6', '~', '~', '~'],
          ['C6', '~', '~', '~', 'F6', '~', 'E6', 'D6'],
          ['E6', '~', '~', '~', 'C6', '~', '~', '~'],
          ['D6', '~', '~', 'Bb5', '~', '~', 'G5', 'Bb5'],
          ['A5', '~', '~', 'D6', '~', '~', 'F6', '~'],
          ['G6', '~', '~', 'Eb6', '~', '~', 'Bb5', '~'],
          ['A5', '~', '~', '~', 'C#6', '~', null, null],
        ],
      ],
      verse: {
        chords: [DM, DM, BB, BB, GM, GM, EB, A],
        roots: ['D2', 'D2', 'Bb1', 'Bb1', 'G1', 'G1', 'Eb2', 'A1'],
        lead: [
          ['D4', '~', '~', '~', '~', '~', 'E4', 'F4'],
          ['A4', '~', '~', '~', '~', '~', '~', '~'],
          ['Bb4', '~', '~', '~', 'A4', '~', 'F4', '~'],
          ['D4', '~', '~', '~', '~', '~', '~', '~'],
          ['G4', '~', '~', '~', '~', '~', 'A4', 'Bb4'],
          ['D5', '~', '~', '~', '~', '~', 'Bb4', '~'],
          ['G4', '~', '~', '~', 'Bb4', '~', 'Eb5', '~'],
          ['C#5', '~', '~', '~', '~', '~', null, null],
        ],
      },
      riff: [0, 2, 3, 2, 4, 2, 3, 2, 0, 2, 3, 2, 4, 3, 2, 1],
      bassA: ['R', null, null, 'R', null, null, 'R', null, 'R', null, null, 'R', null, null, 'F', null],
      bassB: ['R', null, null, null, null, null, 'R', null, 'R', null, null, null, null, null, 'O', null],
      stabs: { 0: '4n' },
      kick: [0, 6, 10],
      snare: [8],
    },
    {
      name: 'Der Zorn',
      // Das Thema wird zum Marsch in e-Moll, der Bass treibt
      chords: [EM, C, G, D, EM, C, AM, B7],
      roots: ['E2', 'C2', 'G1', 'D2', 'E2', 'C2', 'A1', 'B1'],
      leads: [
        [
          ['E5', '~', 'B5', '~', '~', '~', 'A5', 'G5'],
          ['G5', '~', 'E5', '~', '~', '~', '~', '~'],
          ['B5', '~', 'D6', '~', '~', '~', 'C6', 'B5'],
          ['A5', '~', 'F#5', '~', '~', '~', 'A5', '~'],
          ['B5', '~', 'E6', '~', '~', '~', 'D6', 'B5'],
          ['C6', '~', '~', '~', 'G5', '~', 'E5', '~'],
          ['A5', '~', 'C6', '~', 'E6', '~', 'C6', '~'],
          ['D#6', '~', '~', '~', '~', '~', 'B5', '~'],
        ],
        [
          ['E6', '~', '~', 'B5', '~', '~', 'G5', 'B5'],
          ['C6', '~', '~', 'E6', '~', '~', '~', '~'],
          ['D6', '~', '~', 'B5', '~', '~', 'D6', '~'],
          ['A5', '~', '~', '~', 'F#5', '~', 'A5', '~'],
          ['E6', '~', '~', 'G6', '~', '~', 'F#6', 'E6'],
          ['G6', '~', '~', '~', 'E6', '~', '~', '~'],
          ['E6', '~', 'C6', '~', 'A5', '~', 'C6', '~'],
          ['B5', '~', '~', '~', '~', '~', null, null],
        ],
      ],
      verse: {
        chords: [EM, C, EM, B7, EM, F, AM, B7],
        roots: ['E2', 'C2', 'E2', 'B1', 'E2', 'F1', 'A1', 'B1'],
        lead: [
          ['E4', '~', '~', '~', 'B4', '~', '~', 'A4'],
          ['G4', '~', '~', '~', 'E4', '~', '~', '~'],
          ['B4', '~', '~', '~', 'E5', '~', '~', 'D5'],
          ['D#5', '~', '~', '~', 'B4', '~', '~', '~'],
          ['E5', '~', '~', 'B4', '~', '~', 'G4', 'B4'],
          ['C5', '~', '~', '~', 'A4', '~', '~', '~'],
          ['E5', '~', '~', '~', 'C5', '~', 'A4', '~'],
          ['B4', '~', '~', '~', '~', '~', null, null],
        ],
      },
      riff: [0, 3, 2, 3, 4, 3, 2, 3, 0, 3, 2, 3, 4, 3, 2, 1],
      bassA: ['R', null, 'R', null, 'R', null, 'R', null, 'R', null, 'R', null, 'O', null, 'F', null],
      bassB: ['R', null, null, 'R', null, null, 'R', null, 'R', null, null, 'R', null, null, 'O', null],
      stabs: { 0: '4n' },
      kick: [0, 4, 8, 12],
      snare: [4, 12],
    },
    {
      name: 'Letzter Kampf',
      // Das Thema kehrt eine Oktave höher zurück, volles Orchester
      chords: [DM, BB, F, C, DM, BB, GM, A],
      roots: ['D2', 'Bb1', 'F1', 'C2', 'D2', 'Bb1', 'G1', 'A1'],
      leads: [
        [
          ['D6', '~', '~', 'A5', '~', '~', 'D6', 'E6'],
          ['F6', '~', '~', '~', 'D6', '~', '~', '~'],
          ['F6', '~', '~', 'C6', '~', '~', '~', 'F6'],
          ['E6', '~', '~', '~', 'G6', '~', 'E6', '~'],
          ['F6', '~', '~', 'D6', '~', '~', 'A5', 'D6'],
          ['D6', '~', '~', 'Bb5', '~', '~', 'F5', 'Bb5'],
          ['Bb5', '~', '~', 'D6', '~', '~', 'G6', '~'],
          ['E6', '~', '~', '~', 'C#6', '~', '~', '~'],
        ],
        [
          ['D5', '~', '~', 'A5', '~', '~', '~', 'G5'],
          ['F5', '~', '~', 'D5', '~', '~', '~', '~'],
          ['F5', '~', '~', 'C6', '~', '~', '~', 'Bb5'],
          ['G5', '~', '~', '~', 'E5', '~', 'G5', '~'],
          ['A5', '~', '~', 'D6', '~', '~', '~', 'E6'],
          ['F6', '~', '~', 'D6', '~', '~', 'Bb5', '~'],
          ['G5', '~', 'Bb5', '~', 'D6', '~', 'G6', '~'],
          ['A5', '~', '~', '~', '~', '~', null, null],
        ],
      ],
      verse: {
        chords: [DM, C, BB, A, DM, GM, EB, A],
        roots: ['D2', 'C2', 'Bb1', 'A1', 'D2', 'G1', 'Eb2', 'A1'],
        lead: [
          ['D5', '~', '~', '~', 'A4', '~', '~', 'D5'],
          ['E5', '~', '~', '~', 'C5', '~', '~', '~'],
          ['D5', '~', '~', '~', 'Bb4', '~', '~', 'D5'],
          ['C#5', '~', '~', '~', 'A4', '~', '~', '~'],
          ['F5', '~', '~', 'D5', '~', '~', 'A4', 'D5'],
          ['D5', '~', '~', '~', 'Bb4', '~', 'G4', '~'],
          ['Eb5', '~', '~', '~', 'G5', '~', 'Eb5', '~'],
          ['E5', '~', '~', '~', '~', '~', null, null],
        ],
      },
      riff: [0, 1, 2, 3, 4, 3, 2, 3, 0, 1, 2, 3, 4, 3, 4, 2],
      bassA: ['R', null, 'R', 'R', 'R', null, 'R', 'R', 'R', null, 'R', 'R', 'O', null, 'F', 'F'],
      bassB: ['R', null, null, 'R', null, null, 'O', null, 'R', null, null, 'R', null, null, 'F', null],
      stabs: { 0: '4n' },
      kick: [0, 4, 8, 12, 14],
      snare: [4, 12],
    },
  ],
};
