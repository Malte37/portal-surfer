// Kürbis-Nacht: A = Halloween-Stadt bei Nacht, B = Bonbon-Welt.
import { PALETTE } from '../../config/palette';
import type { WorldConfig } from './WorldConfig';
import { buildBackdrop, buildObstacleSkins, buildSceneryBlock, buildWagonSkins } from './pumpkinArt';

export const PUMPKIN: WorldConfig = {
  id: 'pumpkin',
  name: 'Kürbis-Nacht',
  nameB: 'Bonbon-Land',
  style: 0,
  art: { scenery: buildSceneryBlock, obstacles: buildObstacleSkins, wagons: buildWagonSkins, backdrop: buildBackdrop },
  A: {
    sky: 0x160826,
    fog: 0x5a2580,
    road: 0x241538,
    line: 0xb89cd8,
    edge: 0xff7b00,
    ghost: 0xff9a2e,
    jet: PALETTE.jetA,
    hemiSky: 0xb088ff,
    hemiGround: 0x200830,
    pool: 0xffa64a,
    rim: 0xff7b00,
    glow: 0xc85a3a,
    night: 1,
    rail: [0xffb21a, 0x8a2cff],
  },
  B: {
    sky: 0x8fd3f4,
    fog: 0xb9dcf0,
    road: 0xb7a2d9,
    line: 0xffffff,
    edge: 0xff9ad5,
    ghost: 0x5ff0ff,
    jet: PALETTE.jetB,
    hemiSky: 0xe8eeff,
    hemiGround: 0xd9a6cc,
    pool: 0xfff0f8,
    rim: 0x5ff0ff,
    glow: 0xffd0ea,
    night: 0,
    rail: [0xffffff, 0xff2a4a],
  },
};
