// Uhrwerk-Stadt: A = Messing-Stadt bei Nacht (Zahnräder ticken), B = dieselbe Stadt 1000 Jahre später im Abendlicht (Rost, Moos, still).
import type { WorldConfig } from './WorldConfig';
import { buildClockworkBackdrop, buildClockworkObstacles, buildClockworkScenery, buildClockworkWagons } from './clockworkArt';

export const CLOCKWORK: WorldConfig = {
  id: 'clockwork',
  name: 'Uhrwerk-Stadt',
  style: 2,
  art: { scenery: buildClockworkScenery, obstacles: buildClockworkObstacles, wagons: buildClockworkWagons, backdrop: buildClockworkBackdrop },
  // Bis die eigenen Abschnitte kommen: Abschnitte der Kürbis-Nacht mitbenutzen
  borrow: 'pumpkin',
  // Kulisse kaum beruhigen: die Wahrzeichen sollen leuchten
  calm: { sat: 0.9, dim: 0.9 },
  // A: Messing-Funken, B: goldene Pollen im Abendlicht
  particles: [0xffc45a, 0xfff0a0],
  A: {
    sky: 0x0e1730,
    fog: 0x1b2a4a,
    road: 0x1e2a48,
    line: 0xffd98a,
    edge: 0xd9a441,
    ghost: 0xffc45a,
    jet: 0xffb84a,
    hemiSky: 0x8fa0d8,
    hemiGround: 0x1b2a4a,
    pool: 0xffc26a,
    rim: 0xffc45a,
    night: 1,
    rail: [0xd9a441, 0x6a3a12],
  },
  B: {
    sky: 0xe8915a,
    fog: 0xffd49a,
    road: 0x6a5040,
    line: 0xfff0c8,
    edge: 0x8fcf4a,
    ghost: 0x9fe05a,
    jet: 0x9fe05a,
    hemiSky: 0xffe2b8,
    hemiGround: 0x7a9a58,
    pool: 0xffe0a0,
    rim: 0xffd08a,
    night: 0,
    rail: [0xb5582a, 0x4f7a3a],
  },
};
