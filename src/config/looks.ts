// Umkleide: Anzüge, Kopfschmuck und Bretter für Split. Nur Optik – Trefferfläche und Fahrverhalten bleiben gleich.
// Alles ist von Anfang an frei wählbar. Düsen und Brettkante behalten immer die Farbe der Dimension (Spielsignal), deshalb sind sie nicht wählbar.

export type SuitId = 'split' | 'blossom' | 'forest' | 'ocean' | 'lava' | 'mono' | 'royal' | 'aurora';
export type HoodId = 'tails' | 'cat' | 'horns' | 'phones' | 'bunny' | 'crown';
export type BoardId = 'arrow' | 'wave' | 'manta' | 'bolt' | 'pixel' | 'saucer';

export interface Item<T extends string> {
  id: T;
  name: string;
}

export interface SuitDef extends Item<SuitId> {
  /** Helle und dunkle Körperhälfte, je mit Schattenton. */
  light: number;
  lightShade: number;
  dark: number;
  darkShade: number;
  /** Zwei Leuchtfarben (Schal, Bündchen, Augen …). */
  glowA: number;
  glowB: number;
  glove: number;
  gloveLight: number;
}

export interface BoardDef extends Item<BoardId> {
  /** Umriss der rechten Hälfte [x, z] von der Nase (−z) bis zum Heck, erster und letzter Punkt auf der Mitte. */
  shape: readonly (readonly [number, number])[];
  /** Länge der Leuchtnaht (m). */
  seam: number;
  /** Seitenfinnen [x, z] oder keine. */
  fin?: readonly [number, number];
  /** Leuchtpunkte auf dem Deck (rechte Hälfte). */
  lights?: readonly (readonly [number, number])[];
}

export const SUITS: readonly SuitDef[] = [
  { id: 'split', name: 'Zwielicht', light: 0xfff2df, lightShade: 0xe2c9b4, dark: 0x4a35b4, darkShade: 0x2f2184, glowA: 0xff8a1e, glowB: 0x32d8ff, glove: 0x2b2068, gloveLight: 0x4a3c96 },
  { id: 'blossom', name: 'Kirschblüte', light: 0xffdce8, lightShade: 0xeba6c4, dark: 0x9c2458, darkShade: 0x6a1540, glowA: 0xff5c9e, glowB: 0xffd166, glove: 0x5c1238, gloveLight: 0x8f2f5e },
  { id: 'forest', name: 'Waldgeist', light: 0xe8f7d4, lightShade: 0xb6d694, dark: 0x1f6f54, darkShade: 0x124a38, glowA: 0xffb52e, glowB: 0x5dffb0, glove: 0x0f3d30, gloveLight: 0x2a6a55 },
  { id: 'ocean', name: 'Tiefsee', light: 0xd6f3ff, lightShade: 0x96cbe6, dark: 0x12408a, darkShade: 0x0b285c, glowA: 0xff6f91, glowB: 0x2ee6d6, glove: 0x08204a, gloveLight: 0x24508c },
  { id: 'mono', name: 'Schachbrett', light: 0xf6f6fa, lightShade: 0xbfc2ce, dark: 0x23232e, darkShade: 0x14141b, glowA: 0xffe600, glowB: 0xffffff, glove: 0x101016, gloveLight: 0x3a3a48 },
  { id: 'lava', name: 'Lava', light: 0xffa85c, lightShade: 0xdc7230, dark: 0x4a1424, darkShade: 0x2c0c18, glowA: 0xff3d2e, glowB: 0xffd23a, glove: 0x240a14, gloveLight: 0x5c2030 },
  { id: 'royal', name: 'Goldrausch', light: 0xffdf7e, lightShade: 0xd6a02e, dark: 0x5c1a96, darkShade: 0x3a0f64, glowA: 0xffd23a, glowB: 0xd0a6ff, glove: 0x300c54, gloveLight: 0x6a2ea0 },
  { id: 'aurora', name: 'Polarlicht', light: 0xb4ffe6, lightShade: 0x74d6be, dark: 0x532e9c, darkShade: 0x351b6c, glowA: 0xff5cf0, glowB: 0x7cff4f, glove: 0x2a1458, gloveLight: 0x5a3c9c },
];

export const HOODS: readonly Item<HoodId>[] = [
  { id: 'tails', name: 'Zipfel' },
  { id: 'cat', name: 'Katze' },
  { id: 'horns', name: 'Hörner' },
  { id: 'phones', name: 'Kopfhörer' },
  { id: 'bunny', name: 'Hase' },
  { id: 'crown', name: 'Krone' },
];

export const BOARDS: readonly BoardDef[] = [
  { id: 'arrow', name: 'Pfeil', seam: 1.5, fin: [0.35, 0.74], shape: [[0, -1.12], [0.2, -0.86], [0.33, -0.45], [0.36, 0.1], [0.4, 0.62], [0.34, 0.98], [0.16, 0.8], [0, 0.7]] },
  { id: 'wave', name: 'Welle', seam: 1.7, fin: [0.27, 0.72], shape: [[0, -1.2], [0.12, -1.13], [0.24, -0.94], [0.33, -0.62], [0.385, -0.2], [0.39, 0.25], [0.35, 0.65], [0.26, 0.92], [0.13, 1.03], [0, 1.05]] },
  { id: 'manta', name: 'Rochen', seam: 1.35, lights: [[0.3, -0.3], [0.42, -0.02], [0.5, 0.28]], shape: [[0, -0.92], [0.1, -1.04], [0.2, -0.98], [0.24, -0.7], [0.42, -0.4], [0.66, 0.12], [0.76, 0.46], [0.5, 0.4], [0.34, 0.56], [0.24, 0.9], [0.1, 0.92], [0, 0.86]] },
  { id: 'bolt', name: 'Blitz', seam: 1.4, fin: [0.3, 0.78], shape: [[0, -1.26], [0.26, -0.6], [0.44, -0.66], [0.3, -0.12], [0.5, -0.14], [0.33, 0.36], [0.5, 0.4], [0.3, 1.06], [0.16, 0.8], [0, 0.94]] },
  { id: 'pixel', name: 'Pixel', seam: 1.3, lights: [[0.27, -0.6], [0.36, 0.5]], shape: [[0, -1.1], [0.12, -1.1], [0.12, -0.92], [0.24, -0.92], [0.24, -0.7], [0.36, -0.7], [0.36, -0.2], [0.46, -0.2], [0.46, 0.7], [0.34, 0.7], [0.34, 0.92], [0.2, 0.92], [0.2, 0.74], [0, 0.74]] },
  { id: 'saucer', name: 'Untertasse', seam: 1.2, lights: [[0.22, -0.74], [0.47, -0.45], [0.6, 0], [0.47, 0.45], [0.22, 0.74]], shape: [[0, -0.95], [0.27, -0.89], [0.5, -0.69], [0.66, -0.36], [0.71, 0], [0.66, 0.36], [0.5, 0.69], [0.27, 0.89], [0, 0.95]] },
];

export interface Look {
  suit: SuitId;
  hood: HoodId;
  board: BoardId;
}

export type Slot = keyof Look;

export const CATALOG: { readonly [K in Slot]: readonly Item<Look[K]>[] } = { suit: SUITS, hood: HOODS, board: BOARDS };

export const DEFAULT_LOOK: Look = { suit: 'split', hood: 'tails', board: 'arrow' };

/** Gespeichertes Aussehen prüfen: Unbekanntes fällt auf den Standard zurück. */
export function cleanLook(l: Partial<Look> | undefined): Look {
  const pick = <K extends Slot>(slot: K): Look[K] => CATALOG[slot].find((x) => x.id === l?.[slot])?.id ?? DEFAULT_LOOK[slot];
  return { suit: pick('suit'), hood: pick('hood'), board: pick('board') };
}
