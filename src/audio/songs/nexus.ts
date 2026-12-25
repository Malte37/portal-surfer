// Nexus – „Der Verschlinger“. Endkampf: d-Moll harmonisch und phrygisch, 150 BPM.
// A (Leere): verzerrte Gitarren im Galopp, Streicher-Staccato, Blechbläser. B (Supernova): dieselben Noten mit
// Kirchenorgel (Toccata), Chor, Glocke und Riesentrommeln.
// Teil 1 „Erwachen“: d-Moll mit neapolitanischem Es-Dur. Teil 2 „Der Zorn“: e-Phrygisch, Schlag auf Schlag.
// Teil 3 „Letzter Kampf“: Die Hooks aller sechs Welten kehren nacheinander zurück.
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
      chords: [DM, DM, BB, A, DM, EB, GM, A],
      roots: ['D2', 'D2', 'Bb1', 'A1', 'D2', 'Eb2', 'G1', 'A1'],
      leads: [
        [
          ['D5', '~', '~', 'A5', '~', '~', 'G5', 'F5'],
          ['E5', '~', 'F5', '~', 'D5', '~', 'A4', '~'],
          ['D5', '~', '~', 'Bb5', '~', '~', 'A5', 'G5'],
          ['A5', '~', '~', '~', 'C#6', '~', 'E6', '~'],
          ['F6', '~', '~', 'D6', '~', '~', 'A5', 'D6'],
          ['Eb6', '~', '~', 'Bb5', '~', '~', 'G5', 'Bb5'],
          ['D6', '~', 'Bb5', '~', 'G5', '~', 'Bb5', 'D6'],
          ['C#6', '~', '~', '~', 'A5', '~', 'C#6', 'E6'],
        ],
        [
          ['F6', '~', 'E6', 'D6', '~', 'A5', 'D6', 'E6'],
          ['F6', '~', 'G6', '~', 'F6', '~', 'D6', '~'],
          ['D6', '~', '~', 'F6', '~', '~', 'D6', 'Bb5'],
          ['C#6', '~', 'E6', '~', 'A6', '~', '~', '~'],
          ['A6', '~', '~', 'F6', '~', '~', 'D6', 'F6'],
          ['G6', '~', '~', 'Eb6', '~', '~', 'Bb5', 'Eb6'],
          ['D6', '~', 'G5', '~', 'Bb5', '~', 'D6', 'G6'],
          ['A5', '~', '~', '~', '~', '~', null, null],
        ],
      ],
      verse: {
        chords: [DM, BB, DM, A, DM, BB, EB, A],
        roots: ['D2', 'Bb1', 'D2', 'A1', 'D2', 'Bb1', 'Eb2', 'A1'],
        lead: [
          ['D4', '~', '~', '~', 'A4', '~', '~', 'G4'],
          ['F4', '~', '~', '~', 'D4', '~', '~', '~'],
          ['D4', '~', '~', '~', 'F4', '~', '~', 'A4'],
          ['C#5', '~', '~', '~', 'A4', '~', '~', '~'],
          ['D5', '~', '~', 'A4', '~', '~', 'F4', 'A4'],
          ['Bb4', '~', '~', '~', 'D5', '~', '~', '~'],
          ['Eb5', '~', '~', '~', 'Bb4', '~', 'G4', '~'],
          ['A4', '~', '~', '~', '~', '~', null, null],
        ],
      },
      // Toccata: Wechselnoten gegen den gehaltenen oberen Ton
      riff: [3, 0, 3, 1, 3, 2, 3, 1, 4, 3, 2, 3, 1, 3, 2, 1],
      // Galopp: lang–kurz–kurz
      bassA: ['R', null, 'R', 'R', 'R', null, 'R', 'R', 'R', null, 'R', 'R', 'O', null, 'F', 'F'],
      bassB: ['R', null, null, 'R', null, null, 'R', null, 'R', null, null, 'F', null, null, 'O', null],
      stabs: { 0: '4n' },
      kick: [0, 4, 6, 8, 12, 14],
      snare: [4, 12],
      drive: true,
    },
    {
      name: 'Der Zorn',
      chords: [EM, F, EM, C, EM, F, AM, B7],
      roots: ['E2', 'F1', 'E2', 'C2', 'E2', 'F1', 'A1', 'B1'],
      leads: [
        [
          ['E5', 'E5', '~', 'B5', '~', 'G5', 'E5', '~'],
          ['F5', '~', '~', 'C6', '~', '~', 'A5', 'F5'],
          ['E5', 'E5', '~', 'B5', '~', 'E6', 'D6', 'B5'],
          ['C6', '~', '~', '~', 'G5', '~', 'E5', '~'],
          ['E6', '~', 'B5', '~', 'G5', '~', 'B5', 'E6'],
          ['F6', '~', '~', 'C6', '~', '~', 'A5', 'C6'],
          ['E6', '~', 'C6', '~', 'A5', '~', 'C6', 'E6'],
          ['D#6', '~', '~', '~', 'B5', '~', 'F#5', '~'],
        ],
        [
          ['B5', '~', 'E6', '~', 'G6', '~', 'F#6', 'E6'],
          ['F6', '~', '~', 'A5', '~', '~', 'C6', 'F6'],
          ['G6', '~', 'E6', '~', 'B5', '~', 'E6', 'G6'],
          ['E6', '~', '~', '~', 'C6', '~', 'G5', '~'],
          ['E6', 'E6', '~', 'B5', '~', 'E6', 'G6', '~'],
          ['A6', '~', '~', 'F6', '~', '~', 'C6', 'F6'],
          ['E6', '~', 'A5', '~', 'C6', '~', 'E6', 'A6'],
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
      riff: [0, 3, 0, 2, 0, 3, 0, 4, 0, 3, 0, 2, 4, 3, 2, 1],
      bassA: ['R', 'R', null, 'R', 'R', null, 'R', 'R', 'R', 'R', null, 'R', 'O', null, 'F', null],
      bassB: ['R', null, 'R', null, null, 'R', null, null, 'R', null, 'R', null, 'F', null, 'O', null],
      stabs: { 0: '4n' },
      kick: [0, 3, 6, 8, 11, 14],
      snare: [4, 12],
      drive: true,
    },
    {
      name: 'Letzter Kampf',
      // Kürbis – Pixel – Uhrwerk – Spielzeug | Wüste – Dschungel – und der Verschlinger selbst
      chords: [DM, F, DM, G, D, DM, BB, A],
      roots: ['D2', 'F1', 'D2', 'G1', 'D2', 'D2', 'Bb1', 'A1'],
      leads: [
        [
          ['A5', '~', 'D6', '~', 'F6', '~', 'E6', 'D6'],
          ['C6', '~', 'A5', '~', 'G5', 'A5', '~', 'C6'],
          ['D6', '~', 'A5', 'D6', 'E6', 'F6', '~', 'E6'],
          ['D6', '~', 'B5', 'G5', 'B5', 'D6', 'G6', '~'],
          ['D5', '~', 'Eb5', 'F#5', '~', 'G5', 'A5', '~'],
          ['D5', '~', 'F5', '~', 'A5', '~', 'G5', 'F5'],
          ['D6', '~', '~', 'Bb5', '~', '~', 'F6', 'D6'],
          ['C#6', '~', '~', '~', 'E6', '~', 'A6', '~'],
        ],
        [
          ['A6', '~', '~', 'F6', '~', '~', 'D6', 'F6'],
          ['C6', '~', '~', 'F6', '~', '~', 'A6', 'F6'],
          ['D6', '~', 'E6', 'F6', '~', 'A6', '~', 'F6'],
          ['G6', '~', 'D6', '~', 'B5', '~', 'D6', 'G6'],
          ['F#6', '~', '~', 'D6', '~', '~', 'A5', 'D6'],
          ['F6', '~', '~', 'D6', '~', '~', 'A5', 'D6'],
          ['Bb5', '~', 'D6', '~', 'F6', '~', 'D6', 'Bb5'],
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
      bassA: ['R', null, 'R', 'R', 'R', null, 'R', 'R', 'O', null, 'R', 'R', 'F', null, 'F', 'F'],
      bassB: ['R', null, null, 'R', null, null, 'O', null, 'R', null, null, 'R', null, null, 'F', null],
      stabs: { 0: '4n' },
      kick: [0, 2, 4, 6, 8, 10, 12, 14],
      snare: [4, 12],
      drive: true,
    },
  ],
};
