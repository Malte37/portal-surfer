// Pixel-Reich (A) und Glitch-Reich (B): dieselbe Voxel-Welt in zwei Dimensionen.
// A = sonnige Block-Landschaft (Gras, Erde, Wasser, Blumen). B = dieselben Formen zerfallen:
// schwarze Blöcke mit Neon-Kanten in Magenta/Cyan, Teile zucken (Glitch) oder schweben lose.
//   Baum ↔ Drahtgitter-Baum · Hügel ↔ Neon-Stufen · Haus ↔ hohles Rahmenhaus
//   Wasserfall ↔ Datenregen · Sonne ↔ schwarzes Loch · Pixel-Wal ↔ Gitter-Wal
// Alles aus Quadern (12 Dreiecke), daher viele Teile bei kleinem Budget.
import * as THREE from 'three';
import { PALETTE } from '../../config/palette';
import { SkinBuilder, rng, tf, type SkinDim } from '../../render/skin';
import { buildExtras } from './extras';
import type { ObstacleSkins, WagonSkins } from './WorldConfig';
import { wedgeGeo } from './pumpkinArt';

const D = PALETTE.danger;
const OL = 0.035; // Outline-Dicke für Hindernisse

// --- Farben ---
const A = {
  grass: 0x3bce5b,
  grassDark: 0x2a9a45,
  grassLight: 0x6fe07a,
  dirt: 0x8a5a32,
  dirtDark: 0x6a4224,
  stone: 0x8d93ad,
  stoneDark: 0x666c88,
  wood: 0x8a5a2e,
  woodDark: 0x5e3a1c,
  leaf: [0x2fb34f, 0x48d86a, 0x24994a],
  water: 0x3d8cff,
  foam: 0xd8f0ff,
  sand: 0xf2d38a,
  roof: 0xe8455a,
  window: 0xffe066,
  flower: [0xff4d6d, 0xffd93b, 0xffffff, 0x9b6bff],
  shroom: 0xe8384f,
  crystal: 0x5ff0ff,
  snow: 0xf4f8ff,
  whale: 0x3b6cff,
  whaleBelly: 0xb8d4ff,
};
const G = {
  black: 0x0d0814,
  dark: 0x1e0b30,
  mag: 0xe040ff,
  cyan: 0x38f6ff,
  white: 0xffffff,
};
const NEON = 0.06; // Neon-Kante der Glitch-Blöcke (nah)
const NEON_FAR = 0.12; // weit weg dicker, damit sie nicht verschwindet

/** Gruppe von Quadern mit gemeinsamer Transformation und Dimension. */
class Vox {
  constructor(
    readonly b: SkinBuilder,
    readonly G: THREE.Matrix4,
    readonly dim: SkinDim,
    /** Neon-Kantenfarbe (0 = normale dunkle Outline bzw. keine). */
    readonly neon = 0,
    readonly ol = 0,
  ) {}

  /** Quader, (x, z) = Mitte, y = Unterkante. */
  c(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, glow = 0, o: { sway?: number; rx?: number; ry?: number; rz?: number; ol?: number; neon?: number } = {}): void {
    const neon = o.neon ?? this.neon;
    const segZ = sz > 4 ? Math.ceil(sz / 4) : 1;
    this.b.add(
      new THREE.BoxGeometry(1, 1, 1, 1, 1, segZ),
      { color, glow, dim: this.dim, outline: o.ol ?? this.ol, outlineColor: neon || undefined, outlineGlow: neon ? 1 : 0, sway: o.sway ?? 0 },
      this.G.clone().multiply(tf(x, y + sy / 2, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, sx, sy, sz)),
    );
  }

  /** Vierseitige Pyramide (Pixel-Zacke), Spitze nach oben. */
  spike(x: number, y: number, z: number, s: number, color = D): void {
    this.b.add(new THREE.ConeGeometry(s * 0.5, s, 4), { color, glow: 1, dim: this.dim }, this.G.clone().multiply(tf(x, y + s / 2, z, 0, Math.PI / 4, 0)));
  }
}

const vox = (b: SkinBuilder, x: number, y: number, z: number, ry: number, s: number, dim: SkinDim, neon = 0, ol = 0): Vox =>
  new Vox(b, tf(x, y, z, 0, ry, 0, s, s, s), dim, neon, ol);

// ================= Kulisse: Bausteine (A und B an derselben Stelle) =================

function tree(b: SkinBuilder, x: number, z: number, s: number, r: () => number): void {
  const h = 1.6 + r() * 1.4;
  const a = vox(b, x, 0, z, 0, s, 0);
  a.c(0, 0, 0, 0.5, h, 0.5, A.wood);
  const lw = 2.0 + r() * 0.8;
  a.c(0, h - 0.2, 0, lw, 1.4, lw, A.leaf[Math.floor(r() * 3)]);
  a.c(0, h + 1.2, 0, lw * 0.6, 0.8, lw * 0.6, A.leaf[1]);
  a.c(lw * 0.4, h + 0.3, lw * 0.15, 0.7, 0.7, 0.7, A.leaf[2]);
  a.c(-lw * 0.35, h + 0.5, -lw * 0.3, 0.6, 0.6, 0.6, A.leaf[0]);
  if (r() < 0.5) a.c(lw * 0.2, h + 0.6, lw * 0.5, 0.3, 0.3, 0.3, A.flower[0], 0.2); // Frucht
  const g = vox(b, x, 0, z, 0, s, 1, G.mag, NEON_FAR);
  g.c(0, 0, 0, 0.5, h, 0.5, G.black);
  g.c(0.15, h - 0.1, 0, lw, 1.3, lw * 0.9, G.black, 0, { sway: 1 });
  g.c(-0.2, h + 1.5, 0.1, lw * 0.55, 0.7, lw * 0.55, G.black, 0, { neon: G.cyan });
  // lose Bruchstücke schweben
  g.c(lw * 0.7, h + 2.2, 0.2, 0.35, 0.35, 0.35, G.mag, 1, { sway: 1, ol: 0 });
  g.c(-lw * 0.6, h + 0.2, -0.4, 0.25, 0.25, 0.25, G.cyan, 1, { sway: 1, ol: 0 });
}

function flowers(b: SkinBuilder, x: number, z: number, r: () => number): void {
  const a = vox(b, x, 0, z, 0, 1, 0);
  const g = vox(b, x, 0, z, 0, 1, 1);
  for (let i = 0; i < 3; i++) {
    const fx = (r() - 0.5) * 1.2;
    const fz = (r() - 0.5) * 1.2;
    const h = 0.3 + r() * 0.35;
    a.c(fx, 0, fz, 0.08, h, 0.08, A.grassDark);
    a.c(fx, h, fz, 0.24, 0.24, 0.24, A.flower[Math.floor(r() * 4)], 0.25);
    g.c(fx, h + r() * 0.4, fz, 0.16, 0.16, 0.16, i % 2 ? G.mag : G.cyan, 1, { sway: 1 });
  }
}

function rock(b: SkinBuilder, x: number, z: number, s: number, r: () => number): void {
  const a = vox(b, x, 0, z, r() * 0.6, s, 0);
  a.c(0, 0, 0, 1.2, 0.8, 1.0, A.stone);
  a.c(0.35, 0.8, 0.1, 0.6, 0.4, 0.5, A.stoneDark);
  a.c(-0.4, 0, 0.45, 0.5, 0.35, 0.4, A.stoneDark);
  const g = vox(b, x, 0, z, r() * 0.6, s, 1, G.cyan, NEON_FAR);
  g.c(0, 0, 0, 1.2, 0.8, 1.0, G.black);
  g.c(0.35, 1.1, 0.1, 0.6, 0.4, 0.5, G.black, 0, { sway: 1 });
}

function shroom(b: SkinBuilder, x: number, z: number, s: number): void {
  const a = vox(b, x, 0, z, 0, s, 0);
  a.c(0, 0, 0, 0.35, 0.7, 0.35, 0xf4ead8);
  a.c(0, 0.7, 0, 1.1, 0.45, 1.1, A.shroom);
  a.c(0, 1.15, 0, 0.6, 0.2, 0.6, A.shroom);
  for (const [dx, dz] of [[0.3, 0.56], [-0.3, 0.56], [0.56, -0.2]]) a.c(dx, 0.85, dz, 0.2, 0.2, 0.02, 0xffffff);
  const g = vox(b, x, 0, z, 0, s, 1, G.mag, NEON_FAR);
  g.c(0, 0, 0, 0.35, 0.7, 0.35, G.black);
  g.c(0, 0.9, 0, 1.1, 0.45, 1.1, G.black, 0, { sway: 1 });
}

/** Stufenhügel: Erde mit Grasdeckel ↔ Neon-Stufen. */
function terrace(b: SkinBuilder, x: number, z: number, w: number, steps: number, r: () => number): void {
  const a = vox(b, x, 0, z, 0, 1, 0);
  const g = vox(b, x, 0, z, 0, 1, 1, G.mag, NEON_FAR);
  let y = -0.5;
  for (let i = 0; i < steps; i++) {
    const s = w * (1 - i * 0.26);
    const h = 1.2 + r() * 0.8;
    a.c(0, y, 0, s, h, s * 0.8, i % 2 ? A.dirt : A.dirtDark);
    a.c(0, y + h, 0, s + 0.04, 0.3, s * 0.8 + 0.04, A.grass);
    g.c(0, y, 0, s, h + 0.3, s * 0.8, G.black, 0, { neon: i % 2 ? G.cyan : G.mag });
    y += h + 0.3;
  }
  if (r() < 0.6) tree(b, x + (r() - 0.5) * 0.5, z, 0.9, r);
  else {
    // Kristall auf der Spitze ↔ Glitch-Würfel
    a.c(0, y, 0, 0.6, 1.2, 0.6, A.crystal, 0.9, { ry: 0.6 });
    g.c(0, y + 0.4, 0, 0.6, 0.6, 0.6, G.mag, 1, { ry: 0.6, sway: 1, ol: 0 });
  }
}

function house(b: SkinBuilder, x: number, z: number, ry: number, s: number): void {
  const a = vox(b, x, 0, z, ry, s, 0);
  a.c(0, 0, 0, 3, 2.2, 2.6, 0xe9d3a8);
  a.c(0, 0, 0, 3.1, 0.4, 2.7, A.stoneDark);
  for (const sx of [-1.45, 1.45]) a.c(sx, 0, 1.25, 0.22, 2.2, 0.22, A.woodDark);
  a.c(0, 2.2, 0, 3.4, 0.5, 3.0, A.roof);
  a.c(0, 2.7, 0, 2.4, 0.5, 2.2, A.roof);
  a.c(0, 3.2, 0, 1.3, 0.45, 1.4, 0xc23548);
  a.c(0.9, 2.9, -0.4, 0.4, 1.1, 0.4, A.stone);
  a.c(-0.6, 0, 1.31, 0.7, 1.3, 0.06, A.woodDark);
  a.c(0.7, 1.0, 1.31, 0.7, 0.6, 0.06, A.window, 1);
  const g = vox(b, x, 0, z, ry, s, 1, G.mag, NEON_FAR);
  g.c(0, 0, 0, 3, 2.2, 2.6, G.black);
  g.c(0.3, 2.5, 0.1, 3.4, 0.5, 3.0, G.black, 0, { sway: 1, neon: G.cyan });
  g.c(-0.2, 3.3, 0, 2.0, 0.45, 1.8, G.black, 0, { sway: 1 });
  g.c(0.7, 1.0, 1.31, 0.7, 0.6, 0.06, G.cyan, 1, { ol: 0 });
  g.c(-0.6, 0, 1.31, 0.7, 1.3, 0.06, G.mag, 1, { ol: 0 });
}

/** Schwebende Insel aus Schichten, mit Wasserfall ↔ zerbrochen, Datenregen. */
function island(b: SkinBuilder, x: number, y: number, z: number, w: number, side: number, r: () => number, seed: number): void {
  const a = vox(b, x, y, z, 0, 1, 0);
  const g = vox(b, x, y, z, 0, 1, 1, G.mag, NEON_FAR);
  a.c(0, -0.4, 0, w, 0.4, w * 0.85, A.grass);
  a.c(0, -2.0, 0, w * 0.92, 1.6, w * 0.8, A.dirt);
  a.c(0, -3.6, 0, w * 0.6, 1.6, w * 0.5, A.stoneDark);
  a.c(w * 0.08, -4.8, 0, w * 0.28, 1.2, w * 0.25, A.stone);
  g.c(0, -2.0, 0, w * 0.92, 2.0, w * 0.8, G.black);
  g.c(-w * 0.1, -4.2, 0.3, w * 0.5, 1.4, w * 0.4, G.black, 0, { sway: 1, neon: G.cyan });
  g.c(w * 0.3, -6.0, -0.2, w * 0.2, 0.8, w * 0.2, G.black, 0, { sway: 1 });
  // Wasserfall zur Straße hin ↔ Datenregen
  const wx = -side * w * 0.46;
  a.c(wx, -14, 0, 0.9, 14, 1.3, A.water, 0.55);
  a.c(wx, -0.42, 0, 1.0, 0.1, 1.5, A.foam, 0.6);
  for (let i = 0; i < 3; i++) g.c(wx, -3 - i * 4.5 - r() * 2, (i - 1) * 0.45, 0.18, 2.4, 0.18, G.cyan, 1, { sway: 1, ol: 0 });
  // Bebauung
  const n = 1 + Math.floor(r() * 2);
  for (let j = 0; j < n; j++) {
    const ox = x + (r() - 0.5) * w * 0.6;
    const oz = z + (r() - 0.5) * w * 0.5;
    if (r() < 0.55) tree(b, ox, oz, 1.2, rng(seed + j * 17));
    else house(b, ox, oz, side < 0 ? 0.6 : -0.6, 0.9);
  }
}

/** Torbogen über die Strecke: Blocksäulen mit Leuchtstein ↔ Neon-Rahmen. */
function blockArch(b: SkinBuilder, z: number): void {
  const a = vox(b, 0, 0, z, 0, 1, 0);
  const g = vox(b, 0, 0, z, 0, 1, 1, G.mag, NEON);
  for (const sx of [-5.1, 5.1]) {
    for (let i = 0; i < 5; i++) a.c(sx, i * 1.2, 0, 1.1, 1.2, 1.1, i % 2 ? A.stone : A.stoneDark);
    a.c(sx, 6, 0, 1.3, 0.3, 1.3, A.grass);
    g.c(sx, 0, 0, 1.1, 6, 1.1, G.black);
  }
  for (let i = -4; i <= 4; i++) a.c(i * 1.15, 6.2, 0, 1.15, 1.0, 1.0, i % 2 ? A.stone : A.stoneDark);
  a.c(0, 5.6, 0.45, 1.0, 1.0, 0.3, A.crystal, 1, { rz: Math.PI / 4 });
  g.c(0, 6.2, 0, 10.4, 1.0, 1.0, G.black, 0, { neon: G.cyan });
  g.c(0, 5.6, 0.45, 1.0, 1.0, 0.3, G.mag, 1, { rz: Math.PI / 4, sway: 1, ol: 0 });
  g.c(-3.0, 7.4, 0, 1.0, 0.5, 0.8, G.black, 0, { sway: 1 });
}


// ================= Wahrzeichen (Block 1 und 3) =================
// Über der Strecke bleibt alles über 8 m (höchster Sprung ≈ 5,5 m).

/** Pixel-Burg: Mauern mit Zinnen, vier Türme, Fahnen, leuchtendes Tor ↔ Drahtgitter-Burg, die in Würfel zerfällt. */
function pixelCastle(b: SkinBuilder, z: number, side: number): void {
  const X = side * 15;
  const a = vox(b, X, 0, z, side < 0 ? 0.3 : -0.3, 1, 0);
  const g = vox(b, X, 0, z, side < 0 ? 0.3 : -0.3, 1, 1, G.mag, NEON_FAR);
  const W = 12;
  const H = 6;
  // Mauern + Zinnen
  a.c(0, 0, 0, W, H, 7, A.stone);
  for (let i = 0; i < 7; i++) a.c(-W / 2 + 0.6 + i * ((W - 1.2) / 6), H, 3.2, 0.9, 0.9, 0.6, A.stoneDark);
  g.c(0, 0, 0, W, H, 7, G.black, 0, { neon: G.cyan });
  for (let i = 0; i < 7; i++) g.c(-W / 2 + 0.6 + i * ((W - 1.2) / 6), H + 0.4 + (i % 2) * 0.6, 3.2, 0.9, 0.9, 0.6, G.black, 0, { sway: 1 });
  // Tor mit Leuchtportal
  a.c(0, 0, 3.52, 3, 4, 0.1, A.woodDark);
  a.c(0, 0.3, 3.56, 2.2, 3.2, 0.1, A.crystal, 1);
  g.c(0, 0.3, 3.56, 2.2, 3.2, 0.1, G.mag, 1, { ol: 0 });
  // Türme
  for (const [tx, tz, h] of [[-W / 2, 3.5, 11], [W / 2, 3.5, 9], [-W / 2 + 2, -3.5, 13], [W / 2 - 2, -3.5, 10]] as const) {
    a.c(tx, 0, tz, 2.6, h, 2.6, A.stoneDark);
    a.c(tx, h, tz, 3.2, 0.6, 3.2, A.stone);
    a.c(tx, h + 0.6, tz, 2.2, 1.4, 2.2, A.roof);
    a.c(tx, h + 2, tz, 1.2, 1, 1.2, A.roof);
    a.c(tx, h + 3, tz, 0.14, 2.2, 0.14, A.woodDark);
    a.c(tx + 0.6, h + 4.4, tz, 1.1, 0.7, 0.08, h > 10 ? A.flower[0] : A.flower[1], 0.6, { sway: 1 });
    for (let k = 0; k < 2; k++) a.c(tx, 3 + k * 3, tz + 1.32, 0.5, 0.8, 0.06, A.window, 1);
    // B: Türme zerfallen nach oben in schwebende Würfel
    g.c(tx, 0, tz, 2.6, h * 0.7, 2.6, G.black, 0, { neon: G.mag });
    for (let k = 0; k < 4; k++) g.c(tx + ((k % 2) - 0.5) * 1.4, h * 0.7 + 0.8 + k * 1.4, tz, 1 - k * 0.15, 1 - k * 0.15, 1 - k * 0.15, k % 2 ? G.cyan : G.mag, 1, { sway: 1, ol: 0 });
  }
  // Pixel-Drache auf der Mauer ↔ Glitch-Schatten
  a.c(2, H + 0.9, 0, 2.6, 1.2, 1.2, 0x4fbf5a);
  a.c(3.6, H + 1.6, 0, 1.2, 1, 1, 0x4fbf5a);
  a.c(4.1, H + 1.9, 0.52, 0.25, 0.25, 0.06, 0xffffff, 1, { ol: 0 });
  a.c(1.2, H + 2.1, 0, 1.6, 0.2, 2.6, 0x2f9a45, 0, { sway: 1 });
  a.c(0.4, H + 1.2, 0, 1.2, 0.5, 0.5, 0x4fbf5a);
  g.c(2, H + 0.9, 0, 2.6, 1.2, 1.2, G.black, 0, { neon: G.mag, sway: 1 });
  g.c(4.1, H + 1.9, 0.52, 0.25, 0.25, 0.06, G.cyan, 1, { ol: 0 });
}

/** Schwebende Insel-Brücke über der Straße, Wasserfall stürzt neben der Fahrbahn herab ↔ zerbrochene Datenbrücke mit Datenregen. */
function islandBridge(b: SkinBuilder, z: number): void {
  const Y = 9.5;
  const a = vox(b, 0, Y, z, 0, 1, 0);
  const g = vox(b, 0, Y, z, 0, 1, 1, G.mag, NEON);
  // Brückenkörper: Gras oben, Erde, hängende Steine
  a.c(0, 0, 0, 22, 0.6, 4, A.grass);
  a.c(0, -1.4, 0, 21, 1.4, 3.6, A.dirt);
  for (let i = -4; i <= 4; i++) a.c(i * 2.3, -2.2 - (i % 2 ? 0.5 : 0), 0, 1.6, 0.8 + (i % 2) * 0.5, 2.4, i % 2 ? A.stone : A.dirtDark);
  // Wasser fließt auf der Brücke, stürzt an beiden Enden herab (außerhalb der Fahrbahn)
  a.c(0, 0.6, 0, 20, 0.12, 1.2, A.water, 0.5);
  for (const sx of [-1, 1]) {
    a.c(sx * 10.2, -Y, 0, 1.4, Y + 0.6, 1.4, A.water, 0.55);
    a.c(sx * 10.2, -Y, 0, 3, 0.4, 3, A.foam, 0.6);
  }
  // Baum und Haus auf der Brücke
  a.c(-5, 0.6, 0, 0.5, 2.2, 0.5, A.wood);
  a.c(-5, 2.6, 0, 2.6, 1.6, 2.6, A.leaf[0]);
  a.c(-5, 4.1, 0, 1.6, 0.8, 1.6, A.leaf[1]);
  a.c(5, 0.6, 0, 2.6, 1.8, 2.2, 0xe9d3a8);
  a.c(5, 2.4, 0, 3, 0.5, 2.6, A.roof);
  a.c(5, 2.9, 0, 2, 0.5, 1.8, A.roof);
  a.c(5.6, 1.2, 1.12, 0.6, 0.5, 0.06, A.window, 1);
  // Lichtperlen unter der Brücke
  for (let i = -3; i <= 3; i++) a.c(i * 2.6, -0.3, 1.9, 0.3, 0.3, 0.3, A.window, 1, { ol: 0 });
  // B: Brücke in der Mitte gebrochen, Teile schweben auseinander, Datenregen statt Wasser
  for (const sx of [-1, 1]) {
    g.c(sx * 6, 0, 0, 9, 1.8, 3.6, G.black, 0, { neon: sx < 0 ? G.mag : G.cyan });
    g.c(sx * 1.4, 0.3, 0, 1.2, 1.2, 1.2, G.black, 0, { sway: 1 });
    for (let i = 0; i < 4; i++) g.c(sx * 10.2 + (i - 1.5) * 0.4, -2 - i * 2.2, (i % 2) * 0.5, 0.16, 1.6, 0.16, G.cyan, 1, { sway: 1, ol: 0 });
  }
  g.c(-5, 1.8, 0, 2.4, 2.4, 2.4, G.black, 0, { neon: G.cyan, sway: 1 });
  g.c(5, 1.8, 0, 2.6, 1.8, 2.2, G.black, 0, { neon: G.mag });
}

export function buildPixelScenery(seed: number, L: number): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const r = rng(seed * 7919 + 101);
  for (const side of [-1, 1]) {
    // Uferstreifen: Grasblöcke ↔ schwarzer Boden mit Neon-Saum
    const strip = vox(b, side * 5.65, -0.52, 0, 0, 1, 0);
    strip.c(0, 0, 0, 3.4, 0.5, L, A.grass);
    strip.c(-side * 1.62, -0.6, 0, 0.16, 0.6, L, A.dirtDark);
    const gs = vox(b, side * 5.65, -0.52, 0, 0, 1, 1);
    gs.c(0, 0, 0, 3.4, 0.5, L, G.dark);
    gs.c(-side * 1.6, 0.5, 0, 0.1, 0.04, L, G.cyan, 1);
    // Grasbüschel-Quader (Struktur, billig)
    for (let z = -L / 2 + 1; z < L / 2; z += 2.2) {
      if (r() < 0.7) strip.c((r() - 0.5) * 2.6, 0.5, z + r(), 0.5, 0.12, 0.5, r() < 0.5 ? A.grassLight : A.grassDark);
      if (r() < 0.25) gs.c((r() - 0.5) * 2.6, 0.5, z + r(), 0.4, 0.04, 0.4, G.mag, 1);
    }

    // Nahe Objekte am Rand
    for (let z = -L / 2 + 2 + r() * 3; z < L / 2 - 1; z += 4.5 + r() * 4) {
      const x = side * (5.1 + r() * 1.7);
      const k = r();
      if (k < 0.32) tree(b, x + side * 0.6, z, 0.8 + r() * 0.3, r);
      else if (k < 0.55) flowers(b, x, z, r);
      else if (k < 0.75) rock(b, x, z, 0.8 + r() * 0.5, r);
      else shroom(b, x, z, 0.8 + r() * 0.5);
    }

    // Stufenhügel hinter dem Ufer
    for (let i = 0; i < 2; i++) {
      if (r() < 0.25 || (seed === 1 && side > 0)) continue;
      const z = -L / 2 + (i + 0.5) * (L / 2) + (r() - 0.5) * 6;
      terrace(b, side * (10.5 + r() * 3), z, 4 + r() * 3, 2 + Math.floor(r() * 2), r);
    }

    // Schwebende Inseln
    const islands = seed === 1 && side > 0 ? 0 : 1 + (r() < 0.5 ? 1 : 0); // Platz für die Burg
    for (let i = 0; i < islands; i++) {
      const w = 5 + r() * 5;
      const ix = side * (17 + w * 0.6 + r() * 6);
      const iz = -L / 2 + (i + 0.5) * (L / islands) + (r() - 0.5) * 6;
      island(b, ix, 1.5 + r() * 5, iz, w, side, r, seed * 13 + i);
    }
  }
  // Wahrzeichen: Pixel-Burg (Block 1) und Insel-Brücke mit Wasserfall (Block 3)
  if (seed === 1) pixelCastle(b, -L * 0.15, 1);
  if (seed === 3) islandBridge(b, -L * 0.2);
  // Torbogen (jeder zweite Block)
  if (seed % 2 === 0) blockArch(b, -L * 0.2);
  // Schwebende Datenwürfel (Licht der anderen Dimension leckt durch)
  for (let i = 0; i < 3; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const x = side * (7 + r() * 10);
    const y = 3 + r() * 6;
    const z = (r() - 0.5) * L;
    const s = 0.5 + r() * 0.6;
    vox(b, x, y, z, r() * 3, s, 0).c(0, 0, 0, 1, 1, 1, G.mag, 1, { rx: 0.6, rz: 0.6 });
    vox(b, x, y, z, r() * 3, s, 1).c(0, 0, 0, 1, 1, 1, A.grass, 1, { rx: 0.6, rz: 0.6, sway: 1 });
  }
  return b.build();
}

// ================= Hindernisse (Hitbox bleibt gleich) =================

/** Gefahren-Sprache wie überall: pink-rote Leuchtkante mit Zacken (beide Dimensionen). */
function dangerBar(b: SkinBuilder, w: number, y: number, z: number, n: number): void {
  const v = new Vox(b, new THREE.Matrix4(), 2);
  v.c(0, y - 0.04, z, w, 0.08, 0.12, D, 1);
  for (let i = 0; i < n; i++) v.spike(-w / 2 + (i + 0.5) * (w / n), y + 0.03, z, 0.2);
}

function spikeRow(v: Vox, w: number, y: number, n: number, size: number): void {
  for (let i = 0; i < n; i++) v.spike(-w / 2 + (i + 0.5) * (w / n), y, 0, size);
}

/** Wütendes Pixel-Gesicht (Gefahrenfarbe) auf der Vorderseite z. */
function angryFace(v: Vox, y: number, z: number, s = 1): void {
  for (const sx of [-1, 1]) {
    v.c(sx * 0.38 * s, y, z, 0.26 * s, 0.26 * s, 0.06, D, 1, { ol: 0 });
    v.c(sx * 0.42 * s, y + 0.3 * s, z, 0.4 * s, 0.1 * s, 0.06, D, 1, { ol: 0, rz: sx * 0.35 });
  }
  for (let i = 0; i < 4; i++) v.c((-0.36 + i * 0.24) * s, y - 0.48 * s + (i % 2) * 0.1 * s, z, 0.2 * s, 0.12 * s, 0.06, D, 1, { ol: 0 });
}

export function buildPixelObstacles(o: { width: number; lowHeight: number; wallHeight: number; riftHeight: number }): ObstacleSkins {
  const W = o.width;

  // --- low 0: Block-Hecke mit Beeren ↔ Neon-Blockreihe ---
  const low0 = new SkinBuilder();
  {
    const a = vox(low0, 0, 0, 0, 0, 1, 0, 0, OL);
    for (const x of [-0.62, 0, 0.62]) a.c(x, 0, 0, 0.6, 0.58, 0.5, A.leaf[Math.abs(x) > 0.1 ? 0 : 1]);
    for (const x of [-0.75, -0.2, 0.4, 0.8]) a.c(x, 0.42, 0.26, 0.14, 0.14, 0.06, A.flower[0], 0.4, { ol: 0 });
    const g = vox(low0, 0, 0, 0, 0, 1, 1, G.mag, OL * 1.5);
    for (const x of [-0.62, 0, 0.62]) g.c(x, x === 0 ? 0.04 : 0, 0, 0.58, 0.56, 0.5, G.black, 0, { sway: x === 0 ? 1 : 0 });
  }
  dangerBar(low0, W, 0.04, 0.3, 6);

  // --- low 1: niedrige Steinmauer ↔ zerbrochene Mauer ---
  const low1 = new SkinBuilder();
  {
    const a = vox(low1, 0, 0, 0, 0, 1, 0, 0, OL);
    for (let i = 0; i < 4; i++) a.c(-0.72 + i * 0.48, 0, 0, 0.46, 0.3, 0.5, i % 2 ? A.stone : A.stoneDark);
    for (let i = 0; i < 3; i++) a.c(-0.48 + i * 0.48, 0.3, 0, 0.46, 0.28, 0.5, i % 2 ? A.stoneDark : A.stone);
    a.c(0.6, 0.58, 0, 0.3, 0.1, 0.4, A.grass, 0, { ol: 0 });
    const g = vox(low1, 0, 0, 0, 0, 1, 1, G.cyan, OL * 1.5);
    for (let i = 0; i < 4; i++) g.c(-0.72 + i * 0.48, 0, 0, 0.46, 0.3, 0.5, G.black);
    for (let i = 0; i < 3; i++) g.c(-0.48 + i * 0.48, 0.32, 0, 0.46, 0.26, 0.5, G.black, 0, { sway: i === 1 ? 1 : 0 });
  }
  dangerBar(low1, W, 0.04, 0.3, 6);

  // --- low 2: Kristallzaun ↔ Glitch-Splitter ---
  const low2 = new SkinBuilder();
  {
    const a = vox(low2, 0, 0, 0, 0, 1, 0, 0, OL);
    a.c(0, 0, 0, 1.8, 0.16, 0.45, A.stoneDark);
    for (let i = 0; i < 5; i++) a.c(-0.72 + i * 0.36, 0.08, 0, 0.26, 0.36 + (i % 2) * 0.12, 0.26, A.crystal, 0.7, { ry: Math.PI / 4 });
    const g = vox(low2, 0, 0, 0, 0, 1, 1, G.mag, OL * 1.5);
    g.c(0, 0, 0, 1.8, 0.16, 0.45, G.black);
    for (let i = 0; i < 5; i++) g.c(-0.72 + i * 0.36, 0.1, 0, 0.24, 0.34 + (i % 2) * 0.12, 0.24, G.dark, 0.3, { ry: Math.PI / 4, sway: i % 2 });
  }
  dangerBar(low2, W, 0.04, 0.3, 6);

  // --- low 3: Holzzaun ↔ Neon-Gitter ---
  const low3 = new SkinBuilder();
  {
    const a = vox(low3, 0, 0, 0, 0, 1, 0, 0, OL);
    for (const x of [-0.8, 0, 0.8]) a.c(x, 0, 0, 0.18, 0.6, 0.18, A.woodDark);
    for (const y of [0.16, 0.4]) a.c(0, y, 0.02, 1.8, 0.12, 0.08, A.wood);
    const g = vox(low3, 0, 0, 0, 0, 1, 1, G.cyan, OL * 1.5);
    for (const x of [-0.8, 0, 0.8]) g.c(x, 0, 0, 0.18, 0.6, 0.18, G.black);
    for (const y of [0.16, 0.4]) g.c(0, y, 0.02, 1.8, 0.1, 0.06, G.mag, 1, { ol: 0 });
  }
  dangerBar(low3, W, 0.04, 0.3, 6);

  // --- wall 0: Block-Golem mit wütendem Gesicht ↔ Neon-Golem ---
  const wall0 = new SkinBuilder();
  {
    const a = vox(wall0, 0, 0, 0, 0, 1, 0, 0, OL);
    a.c(0, 0, 0, 1.8, 1.0, 0.6, A.stoneDark);
    a.c(0, 1.0, 0, 1.7, 1.0, 0.6, A.stone);
    a.c(0, 2.0, 0, 1.6, 0.95, 0.6, A.stoneDark);
    a.c(0.55, 2.95, 0, 0.5, 0.2, 0.5, A.grass, 0, { ol: 0 });
    angryFace(a, 1.95, 0.31);
    spikeRow(a, 1.5, 2.95, 4, 0.36);
    const g = vox(wall0, 0, 0, 0, 0, 1, 1, G.mag, OL * 1.5);
    g.c(0, 0, 0, 1.8, 1.0, 0.6, G.black);
    g.c(0.06, 1.02, 0, 1.7, 0.96, 0.6, G.black, 0, { neon: G.cyan });
    g.c(-0.04, 2.02, 0, 1.6, 0.93, 0.6, G.black, 0, { sway: 1 });
    angryFace(g, 1.95, 0.31);
    spikeRow(g, 1.5, 2.95, 4, 0.36);
  }

  // --- wall 1: Kistenstapel ↔ Glitch-Kisten ---
  const wall1 = new SkinBuilder();
  {
    const a = vox(wall1, 0, 0, 0, 0, 1, 0, 0, OL);
    const crate = (x: number, y: number, s: number): void => {
      a.c(x, y, 0, s, s, 0.6, A.wood);
      a.c(x, y + s * 0.44, 0.31, s, s * 0.12, 0.04, A.woodDark, 0, { ol: 0 });
      a.c(x, y + s * 0.02, 0.31, s, s * 0.1, 0.04, A.woodDark, 0, { ol: 0 });
      a.c(x, y + s * 0.5, 0.32, s * 1.2, s * 0.1, 0.04, A.woodDark, 0, { ol: 0, rz: 0.78 });
    };
    crate(-0.45, 0, 0.9);
    crate(0.45, 0, 0.9);
    crate(0, 0.9, 1.0);
    crate(0.1, 1.9, 1.0);
    a.c(0.1, 2.3, 0.33, 0.9, 0.16, 0.04, D, 1, { ol: 0 });
    spikeRow(a, 1.0, 2.9, 3, 0.36);
    const g = vox(wall1, 0, 0, 0, 0, 1, 1, G.cyan, OL * 1.5);
    g.c(-0.45, 0, 0, 0.9, 0.9, 0.6, G.black);
    g.c(0.45, 0, 0, 0.9, 0.9, 0.6, G.black, 0, { neon: G.mag });
    g.c(0, 0.9, 0, 1.0, 1.0, 0.6, G.black, 0, { sway: 1 });
    g.c(0.1, 1.9, 0, 1.0, 1.0, 0.6, G.black, 0, { neon: G.mag });
    g.c(0.1, 2.3, 0.33, 0.9, 0.16, 0.04, D, 1, { ol: 0 });
    spikeRow(g, 1.0, 2.9, 3, 0.36);
  }

  // --- wall 2: Monolith mit Leuchtrunen ↔ Neon-Rahmen ---
  const wall2 = new SkinBuilder();
  {
    const a = vox(wall2, 0, 0, 0, 0, 1, 0, 0, OL);
    a.c(0, 0, 0, 1.9, 0.3, 0.7, A.stone);
    a.c(0, 0.3, 0, 1.6, 2.6, 0.55, 0x3a3f5a);
    const r = rng(9);
    for (let i = 0; i < 6; i++) a.c(-0.5 + (i % 3) * 0.5, 0.8 + Math.floor(i / 3) * 0.9 + r() * 0.2, 0.28, 0.22, 0.22, 0.04, A.crystal, 1, { ol: 0 });
    a.c(0, 0.5, 0.28, 1.4, 0.12, 0.04, D, 1, { ol: 0 });
    spikeRow(a, 1.4, 2.9, 4, 0.36);
    const g = vox(wall2, 0, 0, 0, 0, 1, 1, G.mag, OL * 1.5);
    g.c(0, 0, 0, 1.9, 0.3, 0.7, G.black);
    g.c(0, 0.3, 0, 1.6, 2.6, 0.55, G.black, 0, { neon: G.cyan });
    for (let i = 0; i < 4; i++) g.c(-0.45 + (i % 2) * 0.9, 1.0 + Math.floor(i / 2) * 1.0, 0.29, 0.3, 0.08, 0.04, G.mag, 1, { ol: 0, sway: 1 });
    g.c(0, 0.5, 0.28, 1.4, 0.12, 0.04, D, 1, { ol: 0 });
    spikeRow(g, 1.4, 2.9, 4, 0.36);
  }

  // --- mover: Riesen-Würfelkopf ↔ Neon-Schädelwürfel ---
  const mover = new SkinBuilder();
  {
    const a = vox(mover, 0, 0, 0, 0, 1, 0, 0, OL);
    a.c(0, 0, 0, 1.0, 0.9, 0.6, A.dirtDark);
    a.c(0, 0.9, 0, 1.7, 1.6, 1.0, A.grass);
    a.c(0, 2.5, 0, 1.8, 0.35, 1.1, A.grassDark);
    angryFace(a, 1.75, 0.51, 1.2);
    spikeRow(a, 1.0, 2.85, 3, 0.4);
    const g = vox(mover, 0, 0, 0, 0, 1, 1, G.mag, OL * 1.5);
    g.c(0, 0, 0, 1.0, 0.9, 0.6, G.black);
    g.c(0, 0.9, 0, 1.7, 1.6, 1.0, G.black, 0, { neon: G.cyan });
    g.c(0.1, 2.55, 0, 1.6, 0.3, 1.0, G.black, 0, { sway: 1 });
    angryFace(g, 1.75, 0.51, 1.2);
    spikeRow(g, 1.0, 2.85, 3, 0.4);
  }

  // --- riftwall: Blocktor (Membran bleibt eigenes Mesh) ---
  const rift = new SkinBuilder();
  const RW = 7.6;
  const RH = o.riftHeight;
  {
    const a = vox(rift, 0, 0, 0, 0, 1, 0, 0, OL);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) a.c((sx * RW) / 2, (i * RH) / 4, 0, 0.6, RH / 4, 0.6, i % 2 ? A.stone : A.stoneDark);
      a.c((sx * RW) / 2, RH, 0, 0.8, 0.3, 0.8, A.grass);
    }
    for (let i = 0; i < 7; i++) a.c(-RW / 2 + 0.55 + i * ((RW - 1.1) / 6), RH + 0.3, 0, 1.0, 0.5, 0.5, i % 2 ? A.stone : A.stoneDark);
    a.c(0, RH + 0.15, 0.3, 0.6, 0.6, 0.2, A.crystal, 1, { rz: Math.PI / 4 });
    spikeRow(a, RW - 0.4, RH - 0.05, 9, 0.45);
    const g = vox(rift, 0, 0, 0, 0, 1, 1, G.mag, OL * 1.5);
    for (const sx of [-1, 1]) g.c((sx * RW) / 2, 0, 0, 0.6, RH, 0.6, G.black, 0, { neon: sx < 0 ? G.mag : G.cyan });
    g.c(0, RH + 0.3, 0, RW, 0.5, 0.5, G.black);
    g.c(-1.5, RH + 0.9, 0, 1.0, 0.4, 0.4, G.black, 0, { sway: 1 });
    spikeRow(g, RW - 0.4, RH - 0.05, 9, 0.45);
  }

  // --- tentacle: Pixel-Schlange liegt quer ↔ Neon-Schlange ---
  const tent = new SkinBuilder();
  for (const dim of [0, 1] as const) {
    const v = new Vox(tent, new THREE.Matrix4(), dim, dim === 1 ? G.mag : 0, dim === 1 ? OL * 1.5 : OL);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = -1.5 + t * 2.7;
      const y = Math.max(0, t - 0.7) * 2.2;
      const s = 0.6 * (1 - t) + 0.28;
      const col = dim === 0 ? (i % 2 ? 0x8a3cc0 : 0xb15ae8) : G.black;
      v.c(x, y, 0, s * 1.05, s, s, col, dim === 1 ? 0 : 0.15, { sway: dim === 1 && i % 3 === 1 ? 1 : 0 });
      // Rückenzacken in Gefahrenfarbe
      if (i < n - 1) v.c(x, y + s, 0, s * 0.3, s * 0.3, s * 0.3, D, 1, { ol: 0, ry: Math.PI / 4 });
    }
    // Kopf mit Augen
    v.c(1.35, 0.6, 0.2, 0.12, 0.12, 0.04, dim === 0 ? 0xffffff : G.cyan, 1, { ol: 0 });
  }

  const lowV = [low0.build(), low1.build(), low2.build(), low3.build()];
  const wallV = [wall0.build(), wall1.build(), wall2.build()];
  return { low: lowV[0], wall: wallV[0], lowVariants: lowV, wallVariants: wallV, mover: mover.build(), riftFrame: rift.build(), ...buildExtras('pixel'), tentacle: tent.build() };
}

// ================= Waggons: Pixel-Lore ↔ Glitch-Zug =================

export function buildPixelWagons(o: { height: number; carLength: number; rampLength: number }): WagonSkins {
  const H = o.height;
  const L = o.carLength;
  const lime = PALETTE.boost;
  const car = new SkinBuilder();
  {
    const a = vox(car, 0, 0, 0, 0, 1, 0, 0, OL);
    a.c(0, 0.25, 0, 1.7, 0.25, L - 0.4, 0x3a3a48);
    for (const sz of [-L / 2 + 1.3, -L / 2 + 2.6, L / 2 - 2.6, L / 2 - 1.3]) {
      for (const sx of [-0.8, 0.8]) {
        a.c(sx, 0.04, sz, 0.2, 0.62, 0.62, 0x2a2a33, 0, { ol: 0 });
        a.c(sx * 1.06, 0.26, sz, 0.06, 0.2, 0.2, A.window, 0.9, { ol: 0 });
      }
    }
    a.c(0, 0.5, 0, 1.8, H - 0.62, L - 0.6, 0x2d6bff);
    a.c(0, 0.5, 0, 1.84, 0.3, L - 0.55, 0x1d4bc0, 0, { ol: 0 });
    // Dach: helle Bretter mit Leuchtkanten (von oben gut lesbar)
    a.c(0, H - 0.12, 0, 1.92, 0.12, L - 0.4, 0xdfe8ff);
    for (let z = -L / 2 + 0.8; z < L / 2 - 0.4; z += 0.9) a.c(0, H, z, 1.8, 0.015, 0.05, 0x9fb0d8, 0, { ol: 0 });
    for (const sx of [-0.9, 0.9]) a.c(sx, H, 0, 0.06, 0.04, L - 0.5, A.grass, 0.9, { ol: 0 });
    for (const sx of [-1, 1]) {
      for (const z of [-3, -1, 1, 3]) a.c(sx * 0.91, 1.05, z * (L / 9), 0.05, 0.55, 0.9, A.window, 1, { ol: 0 });
    }
    for (const sz of [-1, 1]) {
      a.c(0, 0.72, sz * (L / 2 - 0.28), 1.6, 0.12, 0.06, D, 1, { ol: 0 });
      a.c(0, 1.2, sz * (L / 2 - 0.28), 0.5, 0.5, 0.06, A.grass, 0.6, { ol: 0 });
    }
  }
  {
    const g = vox(car, 0, 0, 0, 0, 1, 1, G.mag, OL * 1.5);
    g.c(0, 0.25, 0, 1.7, 0.25, L - 0.4, G.black);
    for (const sz of [-L / 2 + 1.3, L / 2 - 1.3]) for (const sx of [-0.8, 0.8]) g.c(sx, 0.04, sz, 0.2, 0.62, 0.62, G.black, 0, { neon: G.cyan });
    g.c(0, 0.5, 0, 1.8, H - 0.62, L - 0.6, G.black);
    g.c(0, H - 0.12, 0, 1.92, 0.12, L - 0.4, G.dark, 0, { neon: G.cyan });
    for (const sx of [-0.9, 0.9]) g.c(sx, H, 0, 0.06, 0.04, L - 0.5, G.cyan, 1, { ol: 0 });
    for (const sx of [-1, 1]) for (const z of [-3, 1]) g.c(sx * 0.91, 1.05, z * (L / 9), 0.05, 0.55, 1.6, G.mag, 1, { ol: 0, sway: 1 });
    for (const sz of [-1, 1]) g.c(0, 0.72, sz * (L / 2 - 0.28), 1.6, 0.12, 0.06, D, 1, { ol: 0 });
  }
  const ramp = new SkinBuilder();
  const RL = o.rampLength;
  const slope = Math.atan2(H, RL);
  const len = Math.hypot(H, RL);
  ramp.add(wedgeGeo(1.8, H, RL), { color: A.dirt, dim: 0, outline: OL });
  ramp.add(wedgeGeo(1.8, H, RL), { color: G.black, dim: 1, outline: OL * 1.5, outlineColor: G.mag, outlineGlow: 1 });
  {
    // Stufen-Optik: Grasstreifen ↔ Neonstreifen
    const a = new Vox(ramp, new THREE.Matrix4(), 0);
    const g = new Vox(ramp, new THREE.Matrix4(), 1);
    for (let i = 0; i < 7; i++) {
      const f = (i + 0.5) / 7;
      a.c(0, H * (1 - f) - 0.01, -RL / 2 + f * RL, 1.84, 0.06, 0.6, i % 2 ? A.grass : A.grassDark, 0, { rx: slope });
      if (i % 2) g.c(0, H * (1 - f) - 0.01, -RL / 2 + f * RL, 1.84, 0.04, 0.12, G.cyan, 1, { rx: slope });
    }
  }
  // Lime-Kanten und Pfeile: „hier rauf“ (beide Dimensionen)
  const lv = new Vox(ramp, new THREE.Matrix4(), 2);
  for (const sx of [-0.92, 0.92]) lv.c(sx, H / 2 + 0.015, 0, 0.09, 0.09, len, lime, 1, { rx: slope });
  for (const f of [0.2, 0.5, 0.8]) {
    const z = RL / 2 - f * RL;
    const y = H * f + 0.05;
    for (const sx of [-1, 1]) lv.c(sx * 0.25, y, z + 0.15, 0.6, 0.06, 0.14, lime, 1, { rx: slope, ry: sx * 0.6 });
  }
  return { car: car.build(), ramp: ramp.build() };
}

// ================= Horizont =================

/** Block-Berge, Pixel-Sonne, Riesen-Pixel-Wal ↔ Neon-Berge, schwarzes Loch, Gitter-Wal. */
export function buildPixelBackdrop(): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const r = rng(777);
  // Stufen-Berge
  for (let i = 0; i < 12; i++) {
    const x = -125 + i * 22 + r() * 10;
    const h = 16 + r() * 22;
    const w = 24 + r() * 18;
    const steps = 4;
    const a = vox(b, x, -8, i % 2 ? 4 : 0, 0, 1, 0);
    const g = vox(b, x, -8, i % 2 ? 4 : 0, 0, 1, 1, i % 3 ? G.mag : G.cyan, 0.5);
    for (let s = 0; s < steps; s++) {
      const k = 1 - s / steps;
      const sh = h / steps;
      const col = s === steps - 1 ? A.snow : i % 2 ? 0x4f7fd8 : 0x5d8fe6;
      a.c(0, s * sh, 0, w * k, sh, 3, col);
      g.c(0, s * sh, 0, w * k, sh, 3, G.black);
    }
  }
  // Pixel-Sonne (Position wie die Strahlen in Backdrop) ↔ schwarzes Loch mit Neon-Rahmen
  const mx = 24;
  const my = 46;
  const sun = vox(b, mx, my, -10, 0, 1, 0);
  sun.c(0, -9, 0, 18, 18, 0.5, 0xfff2a0, 1);
  sun.c(0, -11, -0.3, 22, 22, 0.4, 0xffd35a, 0.8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    sun.c(Math.cos(a) * 15, Math.sin(a) * 15 - 1.2, -0.5, 2.4, 2.4, 0.4, 0xffe27a, 0.9, { rz: a });
  }
  const hole = vox(b, mx, my, -10, 0, 1, 1, G.mag, 0.9);
  hole.c(0, -9, 0, 18, 18, 0.5, G.black);
  hole.c(0, -11.5, -0.4, 23, 23, 0.3, G.dark, 0.3, { neon: G.cyan });
  for (let i = 0; i < 10; i++) hole.c((r() - 0.5) * 26, (r() - 0.5) * 26 - 1, 0.5, 1.2, 1.2, 0.3, i % 2 ? G.mag : G.cyan, 1, { ol: 0, sway: 1 });
  // Riesen-Pixel-Wal am Himmel ↔ Gitter-Wal
  const cx = -30;
  const cy = 24;
  const wa = vox(b, cx, cy, -4, 0, 1, 0);
  wa.c(0, 0, 0, 26, 9, 6, A.whale);
  wa.c(-1, -2.5, 0.5, 22, 3, 6, A.whaleBelly);
  wa.c(14, 1, 0, 5, 6, 5, A.whale);
  wa.c(-14, 2, 0, 4, 4, 4, A.whale);
  wa.c(-18, 4, 0, 4, 2, 3, A.whale, 0, { rz: 0.5 });
  wa.c(-18, 0, 0, 4, 2, 3, A.whale, 0, { rz: -0.5 });
  wa.c(9, 4, 3.2, 1.6, 1.6, 0.3, 0xffffff, 0.5);
  wa.c(9.3, 4.3, 3.4, 0.8, 0.8, 0.3, 0x101020);
  wa.c(2, -3.5, 3, 5, 1.2, 1, 0x2d55d0, 0, { rz: -0.4 });
  for (let i = 0; i < 4; i++) wa.c(10 - i * 1.4, 9.5 + i * 1.2, 0, 0.8, 0.8, 0.8, A.foam, 0.7);
  const wg = vox(b, cx, cy, -4, 0, 1, 1, G.cyan, 0.6);
  wg.c(0, 0, 0, 26, 9, 6, G.black);
  wg.c(14, 1, 0, 5, 6, 5, G.black, 0, { neon: G.mag });
  wg.c(-15, 2, 0, 4, 4, 4, G.black, 0, { sway: 1 });
  wg.c(-19.5, 2, 0, 3, 5, 3, G.black, 0, { sway: 1, neon: G.mag });
  wg.c(9, 4, 3.2, 1.6, 1.6, 0.3, G.mag, 1, { ol: 0 });
  for (let i = 0; i < 6; i++) wg.c((r() - 0.5) * 30, (r() - 0.5) * 12, 3, 1.4, 1.4, 1, i % 2 ? G.mag : G.cyan, 1, { ol: 0, sway: 1 });
  return b.build();
}
