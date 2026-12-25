// Feste Farben (weltübergreifend) und Dimensions-Grundtöne.

export const PALETTE = {
  danger: 0xff2e63,
  boost: 0xb6ff00,
  rail: 0xffe600,
  jetA: 0xff7b00, // Düse in Dimension A (warm)
  jetB: 0x3fe8ff, // Düse in Dimension B (kalt)
  background: 0x0a0614,
} as const;

/** Farben pro Welt und Dimension (Primär/Sekundär). */
export const WORLD_COLORS = {
  pumpkin: { A: [0x2a0f4a, 0xff7b00], B: [0xffd6f0, 0x7ee8fa] },
  pixel: { A: [0x3bce5b, 0x2d6bff], B: [0x000000, 0xff00ff] },
  desert: { A: [0xff8a3d, 0xe83f9b], B: [0x0b3d91, 0x2ee6d6] },
  jungle: { A: [0x1f9e5a, 0xd8b26e], B: [0xffc628, 0x7a1020] },
  nexus: { A: [0x3a1f8a, 0x5ff0ff], B: [0xffb63a, 0x4a0a10] },
} as const;

export type WorldId = keyof typeof WORLD_COLORS;
