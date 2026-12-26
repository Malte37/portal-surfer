// Kollision: Spur + Höhe + Dimension. Reine Logik.
import { TUNING } from '../config/tuning';

export type Dim = 'A' | 'B';
export type DimTag = Dim | 'both';
export type ObstacleType = 'low' | 'wall' | 'gap' | 'riftwall' | 'mover' | 'tentacle' | 'gear' | 'marble' | 'seesaw' | 'trap' | 'claw' | 'long' | 'dancer' | 'sweep' | 'laser' | 'cut' | 'wave' | 'meteor';

export interface ObstacleData {
  type: ObstacleType;
  /** Bitmaske der Spuren (1 = links, 2 = Mitte, 4 = rechts). */
  lanes: number;
  dim: DimTag;
  /** Mittelpunkt in z (Spieler steht bei 0, Hindernisse kommen von −z). */
  z: number;
  /** Länge in z (m). */
  length: number;
  /** Besondere Spur: Öffnung (Zahnrad, Krallenschlag), Landung (Flummi), tiefes Ende (Wippe), Sprung-Spur (Stachelfalle). */
  gearLane?: number;
}

export interface PlayerProbe {
  lane: number;
  y: number;
}

export const otherDim = (d: Dim): Dim => (d === 'A' ? 'B' : 'A');
export const inDim = (o: ObstacleData, d: Dim): boolean => o.dim === 'both' || o.dim === d;

export function obstacleLength(type: ObstacleType, gapLength = 0): number {
  if (type === 'low') return TUNING.obstacles.lowDepth;
  if (type === 'tentacle') return TUNING.obstacles.tentacleDepth;
  if (type === 'wall' || type === 'mover') return TUNING.obstacles.wallDepth;
  if (type === 'riftwall') return TUNING.obstacles.riftDepth;
  if (type === 'gear') return TUNING.obstacles.gearDepth;
  if (type === 'marble') return TUNING.obstacles.marbleDepth;
  if (type === 'seesaw') return TUNING.obstacles.seesawDepth;
  if (type === 'trap') return TUNING.obstacles.trapDepth;
  if (type === 'claw') return TUNING.obstacles.clawDepth;
  if (type === 'long') return TUNING.obstacles.longLength;
  if (type === 'dancer') return TUNING.obstacles.dancerDepth;
  if (type === 'sweep') return TUNING.obstacles.sweepDepth;
  if (type === 'cut') return TUNING.obstacles.cutDepth;
  if (type === 'wave') return TUNING.obstacles.waveDepth;
  if (type === 'meteor') return TUNING.obstacles.meteorDepth;
  // gap, laser: so lang wie im Abschnitt angegeben
  return gapLength;
}

/** Trifft das Hindernis den Spieler in Dimension d? */
export function collides(p: PlayerProbe, o: ObstacleData, d: Dim): boolean {
  if (!inDim(o, d)) return false;
  if ((o.lanes & (1 << p.lane)) === 0) return false;
  const half = o.length / 2;
  if (o.type === 'gap') {
    // Board-Mitte über der Lücke und am Boden → Sturz
    const l = TUNING.player.gapLenience;
    return p.y <= 0.001 && o.z - half + l < 0 && o.z + half - l > 0;
  }
  const hl = TUNING.player.halfLength;
  if (o.z - half >= hl || o.z + half <= -hl) return false;
  // Armschwung: der Arm liegt flach über allen Spuren
  if (o.type === 'low' || o.type === 'tentacle' || o.type === 'sweep' || o.type === 'cut' || o.type === 'wave') return p.y < TUNING.obstacles.lowHeight;
  // Riesenrad: reicht bis in den Himmel (lanes = alle Spuren außer der Öffnung)
  if (o.type === 'gear') return true;
  // Flummi: springt höher als jeder Sprung – in seiner Spur nie überspringbar
  if (o.type === 'marble') return true;
  // Wippe: Mitte (Sockel + Platte) immer zu, tiefes Ende überspringbar (lanes = Mitte + tiefe Spur)
  if (o.type === 'seesaw') return p.lane === 1 || p.y < TUNING.obstacles.lowHeight;
  // Stachelfalle: in der Sprung-Spur nur niedrige Stacheln, sonst mannshoch
  if (o.type === 'trap') return p.y < (p.lane === o.gearLane ? TUNING.obstacles.lowHeight : TUNING.obstacles.wallHeight);
  // Krallenschlag: reicht bis in den Himmel, nur die freie Spur ist offen (in beiden Dimensionen dieselbe)
  if (o.type === 'claw') return p.lane !== o.gearLane;
  // Augenstrahl: in seiner Spur hilft kein Sprung
  if (o.type === 'laser') return true;
  // Rampensprung trägt über Wände hinweg
  if (o.type === 'riftwall') return p.y < TUNING.obstacles.riftHeight;
  return p.y < TUNING.obstacles.wallHeight;
}

/** Ist der Spieler an seiner jetzigen Stelle in Dimension d frei? */
export function isFree(p: PlayerProbe, list: readonly ObstacleData[], d: Dim): boolean {
  for (let i = 0; i < list.length; i++) if (collides(p, list[i], d)) return false;
  return true;
}
