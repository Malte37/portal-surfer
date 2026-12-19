// Kürbis-Nacht – „Mitternachts-Kurier“. d-Moll (harmonisch), 150 BPM.
// A: verzerrte Orgel, Säge-Lead, rollender Bass. B: Glockenspiel, Chiptune-Bass und -Lead.
import type { SongDef } from './SongDef';

export const PUMPKIN_SONG: SongDef = {
  id: 'pumpkin',
  bpm: 150,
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
};
