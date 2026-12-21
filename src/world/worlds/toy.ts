// Spielzeugzimmer: A = winzig auf der Rennbahn im Kinderzimmer bei Tag, B = dasselbe Zimmer nachts – Monster unterm Bett.
import type { WorldConfig } from './WorldConfig';
import { buildToyBackdrop, buildToyObstacles, buildToyScenery, buildToyWagons } from './toyArt';

export const TOY: WorldConfig = {
  id: 'toy',
  name: 'Spielzeugzimmer',
  nameB: 'Monster unterm Bett',
  style: 3,
  art: { scenery: buildToyScenery, obstacles: buildToyObstacles, wagons: buildToyWagons, backdrop: buildToyBackdrop },
  // Bunt bleiben: Kulisse kaum beruhigen
  calm: { sat: 0.92, dim: 0.92 },
  // A: Konfetti-Glitzer, B: Schleim-Funken
  particles: [0xffc93c, 0x7cff4f],
  A: {
    sky: 0x9fd8ff,
    fog: 0xffe6c4,
    road: 0xff7a2a,
    line: 0xfff6e8,
    edge: 0xffc93c,
    ghost: 0x2f7de1,
    jet: 0x2f7de1,
    hemiSky: 0xfff4e0,
    hemiGround: 0xc98f58,
    pool: 0xfff0b0,
    rim: 0xffffff,
    glow: 0xfff0b0,
    night: 0,
    rail: [0xe8413c, 0xfff6e8],
  },
  B: {
    sky: 0x0c0c26,
    fog: 0x34347a,
    road: 0x34306a,
    line: 0x8a7aff,
    edge: 0x3a9a2a,
    ghost: 0x7cff4f,
    jet: 0x7cff4f,
    hemiSky: 0x9aaaf0,
    hemiGround: 0x34305a,
    pool: 0xa8b8ff,
    rim: 0xa8c0ff,
    glow: 0x6a80ff,
    night: 1,
    rail: [0x2a2a5a, 0x7cff4f],
  },
};
