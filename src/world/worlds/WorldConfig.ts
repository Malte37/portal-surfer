// Typ-Definition einer Welt (Farben pro Dimension, später Skins/Deko/Song).

export interface DimColors {
  sky: number;
  fog: number;
  road: number;
  line: number;
  edge: number;
  /** Farbe der Geist-Umrisse, wenn man diese Dimension von der anderen aus sieht. */
  ghost: number;
  jet: number;
  hemiSky: number;
  hemiGround: number;
}

export interface WorldConfig {
  id: string;
  name: string;
  A: DimColors;
  B: DimColors;
}
