// Nexus: das Finale. Trümmer aller Welten treiben über der Leere, am Horizont wartet der Verschlinger.
// A = kalte Leere mit Sternenglas, B = Supernova: alles verkohlt, durch die Risse bricht geschmolzenes Licht.
// Signatur-Hindernis: Krallenschlag – im Beat stoßen zwei von drei Krallen zu, je Dimension ist eine andere Spur frei.
import type { WorldConfig } from './WorldConfig';
import { buildNexusBackdrop, buildNexusObstacles, buildNexusScenery, buildNexusWagons } from './nexusArt';

export const NEXUS: WorldConfig = {
  id: 'nexus',
  name: 'Nexus',
  nameB: 'Supernova',
  boss: 'DER VERSCHLINGER',
  sun: [0, 40],
  style: 6,
  art: { scenery: buildNexusScenery, obstacles: buildNexusObstacles, wagons: buildNexusWagons, backdrop: buildNexusBackdrop },
  calm: { sat: 0.95, dim: 0.9 },
  // A: Sternenstaub, B: Funkenflug
  particles: [0x8fd8ff, 0xffb040],
  A: {
    sky: 0x080420,
    fog: 0x3a1f8a,
    road: 0x2c2470,
    line: 0x6fe8ff,
    edge: 0x36c8ff,
    ghost: 0x5ff0ff,
    jet: 0x5ff0ff,
    hemiSky: 0xc4b8ff,
    hemiGround: 0x3a2a90,
    pool: 0x8a7cff,
    rim: 0x8fe8ff,
    glow: 0x8a5cff,
    night: 1,
    rail: [0x3a2a90, 0x6fe8ff],
  },
  B: {
    sky: 0x3a0612,
    fog: 0xd85a20,
    road: 0x33211f,
    line: 0xffc860,
    edge: 0xffa028,
    ghost: 0xffb63a,
    jet: 0xffb63a,
    hemiSky: 0xffe2b0,
    hemiGround: 0x6a2a18,
    pool: 0xff9a40,
    rim: 0xffd890,
    glow: 0xffd070,
    night: 0.7,
    rail: [0x4a2a20, 0xffc860],
  },
};
