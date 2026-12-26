// Typ-Definition einer Welt: Farben pro Dimension, Bauplan der Optik (Skins), Stil der Shader.
import type * as THREE from 'three';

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
  /** Lichtkegel der Pfosten auf der Fahrbahn. */
  pool: number;
  /** Randlicht der Comic-Skins. */
  rim: number;
  /** Schein um Mond/Sonne am Himmel. */
  glow: number;
  /** 1 = Nacht (Sterne), 0 = Tag (Wolken). */
  night: number;
  /** Grind-Rail: Grundfarbe und Streifen (Kürbis: Spirale, Pixel: Blöcke). */
  rail: [number, number];
}

export interface ObstacleSkins {
  low: THREE.BufferGeometry;
  wall: THREE.BufferGeometry;
  /** Weitere Aussehen mit gleicher Hitbox (Index 0 = low/wall). */
  lowVariants: THREE.BufferGeometry[];
  wallVariants: THREE.BufferGeometry[];
  mover: THREE.BufferGeometry;
  riftFrame: THREE.BufferGeometry;
  tentacle: THREE.BufferGeometry;
  /** Riesen-Zahnrad (nur Uhrwerk): Mitte = Achse, Öffnung zeigt nach unten (−y). */
  gear?: THREE.BufferGeometry;
  /** Flummi (nur Spielzeugzimmer): Mitte = Ballmitte. */
  marble?: THREE.BufferGeometry;
  /** Wippe (nur Kipp-Wüste): Mitte = Drehpunkt, Platte liegt waagerecht entlang x, Sockel darunter separat. */
  seesaw?: THREE.BufferGeometry;
  /** Sockel der Wippe (steht still). */
  seesawBase?: THREE.BufferGeometry;
  /** Stachelfalle (nur Dschungel): ein Stachelbündel für eine Spur (steht auf y = 0) und die Bodenplatte über alle Spuren. */
  trap?: THREE.BufferGeometry;
  trapBase?: THREE.BufferGeometry;
  /** Krallenschlag (nur Nexus): eine Riesenkralle, Spitze auf y = 0. */
  claw?: THREE.BufferGeometry;
  /** Langes Hindernis (tuning.obstacles.longLength), Mitte bei z = 0. */
  long?: THREE.BufferGeometry;
  /** Tänzer: lustige Figur, steht auf y = 0 und schaut nach +z. */
  dancer?: THREE.BufferGeometry;
  /** Armschwung (nur Nexus): Arm liegt entlang +x, Drehpunkt (Ellbogen) im Ursprung. */
  sweep?: THREE.BufferGeometry;
  /** Meteor (nur Nexus): Trümmerbrocken, steht auf y = 0. */
  meteor?: THREE.BufferGeometry;
  /** Das lange Hindernis ist ein Augenstrahl (Nexus). */
  beamLong?: boolean;
  /** Mover ist eine Kugel und rollt. */
  moverRolls?: boolean;
}

export interface WagonSkins {
  /** Ein Wagen, Länge L (z von −L/2 bis +L/2), Dach auf Höhe H. */
  car: THREE.BufferGeometry;
  /** Auffahrrampe: Länge RL, hinten (−z) auf Dachhöhe, vorne (+z) am Boden. */
  ramp: THREE.BufferGeometry;
}

/** Baut die Geometrien einer Welt (beide Dimensionen in einer Geometrie). */
export interface WorldArt {
  scenery(seed: number, L: number): THREE.BufferGeometry;
  obstacles(o: { width: number; lowHeight: number; wallHeight: number; riftHeight: number }): ObstacleSkins;
  wagons(o: { height: number; carLength: number; rampLength: number }): WagonSkins;
  backdrop(): THREE.BufferGeometry;
}

export interface WorldConfig {
  id: string;
  name: string;
  /** Name der B-Dimension (Welten-Menü). */
  nameB: string;
  /** Shader-Stil: 0 = Kürbis-Nacht (rund, nass), 1 = Pixel-Reich (Voxel, Glitch), 2 = Uhrwerk (Metall, ticken), 3 = Spielzeug (Plastik, Schleim), 4 = Wüste (Sand, Wasser), 5 = Dschungel-Tempel (Stein mit Moos, Gold), 6 = Nexus (Sternenglas, geschmolzene Risse, Boss). */
  style: number;
  A: DimColors;
  B: DimColors;
  art: WorldArt;
  /** Kulisse beruhigen: Sättigung und Helligkeit (Standard aus tuning.render). */
  calm?: { sat: number; dim: number };
  /** Farbe der schwebenden Teilchen [A, B] (Standard: Randfarben). */
  particles?: [number, number];
  /** Farbe der Splitter [in A, in B] (Standard: Düsenfarbe der anderen Dimension). */
  shard?: [number, number];
  /** Strecke rollt wie eine Schraube (nur Optik, Kipp-Wüste). */
  roll?: boolean;
  /** Endgegner: Name für die Lebensleiste. Die Welt kommt im freien Spiel als Finale nach allen anderen. */
  boss?: string;
  /** Mitte des Himmelskörpers am Horizont [x, y] (Standard 24, 44). */
  sun?: [number, number];
  /** Solange die Welt zu wenige eigene Abschnitte hat, leiht sie sich diese. */
  borrow?: string;
}
