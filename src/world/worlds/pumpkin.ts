// Kürbis-Nacht: A = Halloween-Stadt bei Nacht, B = Bonbon-Welt.
import { PALETTE } from '../../config/palette';
import type { WorldConfig } from './WorldConfig';

export const PUMPKIN: WorldConfig = {
  id: 'pumpkin',
  name: 'Kürbis-Nacht',
  A: {
    sky: 0x160826,
    fog: 0x2a0f4a,
    road: 0x241538,
    line: 0xb89cd8,
    edge: 0xff7b00,
    ghost: 0xff9a2e,
    jet: PALETTE.jetA,
    hemiSky: 0xb088ff,
    hemiGround: 0x200830,
  },
  B: {
    sky: 0x8fd3f4,
    fog: 0xd4eefa,
    road: 0xd9c6f5,
    line: 0xffffff,
    edge: 0xff9ad5,
    ghost: 0x5ff0ff,
    jet: PALETTE.jetB,
    hemiSky: 0xffffff,
    hemiGround: 0xffc6ea,
  },
};
