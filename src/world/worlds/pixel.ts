// Pixel-Reich: A = bunte Voxel-Welt bei Tag, B = dieselbe Welt zerfallend als Glitch (Schwarz/Magenta).
import type { WorldConfig } from './WorldConfig';
import { buildPixelBackdrop, buildPixelObstacles, buildPixelScenery, buildPixelWagons } from './pixelArt';

export const PIXEL: WorldConfig = {
  id: 'pixel',
  name: 'Pixel-Reich',
  nameB: 'Glitch-Nacht',
  style: 1,
  art: { scenery: buildPixelScenery, obstacles: buildPixelObstacles, wagons: buildPixelWagons, backdrop: buildPixelBackdrop },
  calm: { sat: 1.0, dim: 0.95 },
  A: {
    sky: 0x2d6bff,
    fog: 0x7fb4ff,
    road: 0x2a3f86,
    line: 0xffffff,
    edge: 0x3bce5b,
    ghost: 0x6dff8a,
    jet: 0x4dd2ff,
    hemiSky: 0xa8c8f0,
    hemiGround: 0x3b7a3a,
    pool: 0xfff3a0,
    rim: 0xffffff,
    glow: 0xbfe0ff,
    night: 0,
    rail: [0xffd21a, 0xc8560f],
  },
  B: {
    sky: 0x05010a,
    fog: 0x4a0f70,
    road: 0x0b0710,
    line: 0x38f6ff,
    edge: 0xe040ff,
    ghost: 0xff4df0,
    jet: 0xe040ff,
    hemiSky: 0x9a6aff,
    hemiGround: 0x120018,
    pool: 0xc040ff,
    rim: 0x38f6ff,
    glow: 0xd030e0,
    night: 1,
    rail: [0x38f6ff, 0xe040ff],
  },
};
