// Kipp-Wüste: A = surreale Sandwüste mit Dünen am Himmel und Riesensonne, B = dieselbe Wüste versunken im Meer.
// Twist: die Strecke rollt wie eine Schraube (nur Optik, Spuren bleiben gerade).
import type { WorldConfig } from './WorldConfig';
import { buildDesertBackdrop, buildDesertObstacles, buildDesertScenery, buildDesertWagons } from './desertArt';

export const DESERT: WorldConfig = {
  id: 'desert',
  name: 'Kipp-Wüste',
  nameB: 'Versunkene Wüste',
  style: 4,
  roll: true,
  art: { scenery: buildDesertScenery, obstacles: buildDesertObstacles, wagons: buildDesertWagons, backdrop: buildDesertBackdrop },
  calm: { sat: 0.9, dim: 0.92 },
  // A: Sandkörner im Wind, B: Luftblasen
  particles: [0xffcf8e, 0xbff8ff],
  A: {
    sky: 0xff9a6a,
    fog: 0xffcf9a,
    road: 0xe0905a,
    line: 0xfff0d8,
    edge: 0xe83f9b,
    ghost: 0xe83f9b,
    jet: 0xe83f9b,
    hemiSky: 0xfff0d8,
    hemiGround: 0xd08048,
    pool: 0xffd890,
    rim: 0xfff4e0,
    glow: 0xffd070,
    night: 0,
    rail: [0xe83f9b, 0xffcf8e],
  },
  B: {
    sky: 0x0b3d91,
    fog: 0x1a6aa6,
    road: 0x3a6a8e,
    line: 0x2ee6d6,
    edge: 0x2ee6d6,
    ghost: 0x2ee6d6,
    jet: 0x2ee6d6,
    hemiSky: 0x8adcf0,
    hemiGround: 0x1a3a6a,
    pool: 0x7af0e8,
    rim: 0xa0f0ff,
    glow: 0x30c0d8,
    night: 1,
    rail: [0x0b3d91, 0x2ee6d6],
  },
};
