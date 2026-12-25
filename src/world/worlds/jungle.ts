// Dschungel-Tempel: A = Ruinen im grünen Urwald, B = derselbe Tempel innen, voller Gold und Fallen.
// Signatur-Hindernis: Stachelfalle – im Beat schießen auf zwei Spuren Stacheln hoch, in der dritten springt man drüber.
import type { WorldConfig } from './WorldConfig';
import { buildJungleBackdrop, buildJungleObstacles, buildJungleScenery, buildJungleWagons } from './jungleArt';

export const JUNGLE: WorldConfig = {
  id: 'jungle',
  name: 'Dschungel-Tempel',
  nameB: 'Goldschatz-Falle',
  style: 5,
  art: { scenery: buildJungleScenery, obstacles: buildJungleObstacles, wagons: buildJungleWagons, backdrop: buildJungleBackdrop },
  calm: { sat: 1.05, dim: 1 },
  // A: Blütenpollen im Sonnenlicht, B: Goldstaub
  particles: [0xf2ff9a, 0xffd24a],
  A: {
    sky: 0x2fb8d8,
    fog: 0xbdf0b0,
    road: 0xcdb98a,
    line: 0xf6ffd8,
    edge: 0x1fd68a,
    ghost: 0x2fe08a,
    jet: 0x2fe08a,
    hemiSky: 0xf4ffe0,
    hemiGround: 0x7ab85a,
    pool: 0xfff0a8,
    rim: 0xf6ffc0,
    glow: 0xffee9a,
    night: 0,
    rail: [0x7a5236, 0x74cf4e],
  },
  B: {
    sky: 0x180830,
    fog: 0x5c2058,
    road: 0x7a2050,
    line: 0xffe8b0,
    edge: 0xe89020,
    ghost: 0xffc628,
    jet: 0xffc628,
    hemiSky: 0xffdca0,
    hemiGround: 0x5a2060,
    pool: 0xf08a40,
    rim: 0xffd070,
    glow: 0xd8602c,
    night: 1,
    rail: [0xc07a1a, 0xffe27a],
  },
};
