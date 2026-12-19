// Kürbis-Nacht – „Mitternachts-Kurier“. d-Moll (harmonisch), 150 BPM.
// A: verzerrte Orgel, Säge-Lead, rollender Bass. B: Glockenspiel, Chiptune-Bass und -Lead.
// Drei Variationen: Runde 1 „Strophe“, Runde 2 „Gebrochener Beat“, Runde 3 „Finale“ (danach im Wechsel, höher).
import type { SongDef } from './SongDef';

export const PUMPKIN_SONG: SongDef = {
  id: 'pumpkin',
  bpm: 150,
  parts: [
    {
      name: 'Strophe',
      // i – VI – VII – V – i – VI – iv – V
      chords: [
        ['D3', 'F3', 'A3'],
        ['Bb2', 'D3', 'F3'],
        ['C3', 'E3', 'G3'],
        ['A2', 'C#3', 'E3'],
        ['D3', 'F3', 'A3'],
        ['Bb2', 'D3', 'F3'],
        ['G2', 'Bb2', 'D3'],
        ['A2', 'C#3', 'E3'],
      ],
      roots: ['D2', 'Bb1', 'C2', 'A1', 'D2', 'Bb1', 'G1', 'A1'],
      leads: [
        [
          ['A4', '~', 'D5', '~', 'F5', '~', 'E5', 'D5'],
          ['F5', '~', 'D5', '~', 'Bb4', '~', 'C5', 'D5'],
          ['E5', '~', 'C5', '~', 'G4', '~', 'A4', 'Bb4'],
          ['C#5', '~', 'E5', '~', 'A5', '~', 'G5', 'E5'],
          ['D5', '~', 'F5', 'A5', '~', 'G5', 'F5', 'E5'],
          ['D5', '~', 'Bb4', '~', 'F4', '~', 'G4', 'A4'],
          ['Bb4', '~', 'D5', '~', 'G5', '~', 'F5', 'D5'],
          ['E5', '~', 'C#5', '~', 'A4', '~', '~', '~'],
        ],
        [
          ['D5', 'F5', 'A5', '~', 'A5', 'G5', 'F5', '~'],
          ['F5', '~', 'D5', 'F5', '~', 'D5', 'Bb4', '~'],
          ['G5', '~', 'E5', 'G5', '~', 'E5', 'C5', '~'],
          ['E5', '~', 'C#5', 'E5', '~', 'A5', 'G5', 'E5'],
          ['F5', '~', 'A5', '~', 'D6', '~', 'C6', 'A5'],
          ['Bb5', '~', 'F5', '~', 'D5', '~', 'F5', '~'],
          ['G5', '~', 'Bb5', '~', 'A5', 'G5', 'F5', 'E5'],
          ['C#5', '~', 'E5', '~', 'A5', '~', '~', '~'],
        ],
      ],
      // A: galoppierender Bass zwischen den Kicks
      bassA: [null, null, 'R', 'O', null, null, 'R', 'R', null, null, 'R', 'O', null, 'R', 'R', 'F'],
      // B: hüpfender Chiptune-Oktavbass
      bassB: ['R', null, 'O', null, 'R', 'R', 'O', null, 'R', null, 'O', null, 'R', 'O', 'F', 'O'],
      // Synkopierte Stabs (3-3-4 + 2-4)
      stabs: { 0: '8n', 3: '16n', 6: '8n', 10: '8n', 12: '4n' },
      kick: [0, 4, 8, 12],
      snare: [4, 12],
    },
    {
      name: 'Gebrochener Beat',
      // i – iv – VII – III – VI – iv – V – V7
      chords: [
        ['D3', 'F3', 'A3'],
        ['G2', 'Bb2', 'D3'],
        ['C3', 'E3', 'G3'],
        ['F2', 'A2', 'C3'],
        ['Bb2', 'D3', 'F3'],
        ['G2', 'Bb2', 'D3'],
        ['A2', 'C#3', 'E3'],
        ['A2', 'C#3', 'G3'],
      ],
      roots: ['D2', 'G1', 'C2', 'F1', 'Bb1', 'G1', 'A1', 'A1'],
      leads: [
        [
          ['D5', '~', 'A4', 'D5', '~', 'F5', 'E5', 'D5'],
          ['Bb4', '~', 'D5', 'G5', '~', 'F5', 'D5', 'Bb4'],
          ['C5', '~', 'E5', 'G5', '~', 'E5', 'C5', 'E5'],
          ['F5', '~', '~', 'A5', '~', 'G5', 'F5', 'C5'],
          ['D5', '~', 'F5', 'Bb5', '~', 'A5', 'F5', 'D5'],
          ['G5', '~', 'F5', 'D5', '~', 'Bb4', 'D5', 'G5'],
          ['A5', '~', 'G5', 'E5', '~', 'C#5', 'E5', 'A5'],
          ['C#6', '~', '~', 'A5', '~', 'E5', '~', '~'],
        ],
        [
          ['F5', 'E5', 'D5', 'A5', '~', '~', 'F5', 'A5'],
          ['D6', '~', 'Bb5', 'G5', '~', '~', 'D5', 'G5'],
          ['E5', 'G5', 'C6', '~', 'G5', 'E5', 'C5', '~'],
          ['A5', '~', 'C6', 'A5', 'F5', '~', 'C5', 'F5'],
          ['Bb5', 'A5', 'F5', 'D5', 'F5', 'Bb5', '~', '~'],
          ['A5', 'G5', 'D5', 'Bb4', 'D5', 'G5', '~', '~'],
          ['E5', '~', 'A5', '~', 'C#6', '~', 'E6', '~'],
          ['D6', 'C#6', 'A5', 'E5', 'A5', '~', '~', '~'],
        ],
      ],
      // A: synkopierter, stotternder Bass
      bassA: ['R', null, null, 'R', null, null, 'O', null, 'R', null, 'R', null, null, 'O', null, 'F'],
      // B: Achtel-Arpeggio-Bass
      bassB: ['R', null, 'O', null, 'F', null, 'O', null, 'R', null, 'O', null, 'F', null, 'O', 'O'],
      stabs: { 0: '16n', 2: '16n', 7: '8n', 10: '16n', 14: '8n' },
      // Breakbeat: Kick auf 1, „und“ der 2, auf 3 – Snare auf 2 und 4
      kick: [0, 7, 10],
      snare: [4, 12],
    },
    {
      name: 'Finale',
      // i – VI – III – VII – iv – VI – V – V
      chords: [
        ['D3', 'F3', 'A3'],
        ['Bb2', 'D3', 'F3'],
        ['F2', 'A2', 'C3'],
        ['C3', 'E3', 'G3'],
        ['G2', 'Bb2', 'D3'],
        ['Bb2', 'D3', 'F3'],
        ['A2', 'C#3', 'E3'],
        ['A2', 'C#3', 'E3'],
      ],
      roots: ['D2', 'Bb1', 'F1', 'C2', 'G1', 'Bb1', 'A1', 'A1'],
      leads: [
        [
          ['A5', '~', '~', '~', 'D6', '~', 'C6', 'A5'],
          ['Bb5', '~', '~', '~', 'F5', '~', 'D5', 'F5'],
          ['A5', '~', '~', '~', 'C6', '~', 'A5', 'F5'],
          ['G5', '~', '~', '~', 'E5', '~', 'C5', 'E5'],
          ['D5', '~', 'G5', '~', 'Bb5', '~', 'D6', '~'],
          ['F6', '~', 'D6', '~', 'Bb5', '~', 'F5', '~'],
          ['E6', '~', 'C#6', '~', 'A5', '~', 'E5', '~'],
          ['A5', '~', '~', '~', '~', '~', '~', '~'],
        ],
        [
          ['D6', 'A5', 'F5', 'A5', 'D6', 'A5', 'F5', 'A5'],
          ['D6', 'Bb5', 'F5', 'Bb5', 'D6', 'Bb5', 'F5', 'Bb5'],
          ['C6', 'A5', 'F5', 'A5', 'C6', 'A5', 'F5', 'A5'],
          ['E6', 'C6', 'G5', 'C6', 'E6', 'C6', 'G5', 'C6'],
          ['D6', 'Bb5', 'G5', 'Bb5', 'D6', 'Bb5', 'G5', 'Bb5'],
          ['F6', 'D6', 'Bb5', 'D6', 'F6', 'D6', 'Bb5', 'D6'],
          ['E6', 'C#6', 'A5', 'C#6', 'E6', 'C#6', 'A5', 'C#6'],
          ['A6', '~', 'E6', '~', 'C#6', '~', 'A5', '~'],
        ],
      ],
      // A: rollende Sechzehntel-Galopp zwischen den Kicks
      bassA: [null, 'R', 'O', 'R', null, 'R', 'O', 'R', null, 'R', 'O', 'R', null, 'R', 'O', 'F'],
      bassB: ['R', null, 'O', 'R', null, 'O', 'R', null, 'O', 'R', null, 'O', 'R', 'O', 'F', 'O'],
      stabs: { 0: '4n', 6: '8n', 8: '8n', 14: '8n' },
      kick: [0, 4, 8, 12],
      snare: [4, 12],
      drive: true,
    },
  ],
};
