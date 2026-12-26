// Hindernisse in der Welt: Daten + Meshes aus Pools.
// Bildsprache: Pink-Rot + Zacken = Gefahr. Risse mit dem Licht der ANDEREN Dimension
// = „hier hilft ein Dimensionswechsel“. Hindernisse ohne Risse gibt es in beiden Dimensionen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config/palette';
import { SECONDS_PER_BEAT, TUNING } from '../config/tuning';
import { Pool } from '../core/Pool';
import { skinGhostMaterial, skinMaterial, skinView } from '../render/skin';
import { visibleDim } from '../render/materials';
import { gapMaterial, riftMembraneMaterial } from '../render/hazards';
import { bendMaterial, bendTree } from '../render/bend';
import { crestGeo, fireMaterial, laserWarnMaterial, lineGeo, mawGeo, mawMaterial, stripGeo, waveMaterialFx } from '../render/bossfx';
import { mergeSimple, spikes, zigzag } from '../render/geometry';
import { inDim, obstacleLength, type Dim, type DimTag, type ObstacleData, type ObstacleType } from './Collision';
import type { ObstacleSkins, WorldConfig } from './worlds/WorldConfig';

type PieceKind = Exclude<ObstacleType, 'laser' | 'cut'> | 'maw' | 'laserWarn' | 'laserFire' | 'cutFire' | 'gapEdge' | 'gapSide' | 'gapWall' | 'gapWarn' | 'tentShadow' | 'gearMark' | 'marbleMark' | 'seesawBase' | 'trapBase' | 'trapMark';

/** Hohe Hindernisse, die nach dem Vorbeifahren vor der Kamera versinken. */
const SINKS = new Set<ObstacleType>(['wall', 'mover', 'marble', 'tentacle', 'gear', 'trap', 'claw', 'long', 'dancer', 'meteor']);
/** Teile mit Comic-Skin (beide Dimensionen in einer Geometrie). */
const SKINNED: ReadonlySet<PieceKind> = new Set<PieceKind>(['low', 'wall', 'mover', 'riftwall', 'tentacle', 'gear', 'marble', 'seesaw', 'seesawBase', 'trap', 'trapBase', 'claw', 'long', 'dancer', 'sweep', 'meteor']);
/** Zum Drüberspringen: etwas größer gezeichnet, Trefferzone unverändert. */
const HURDLES: ReadonlySet<PieceKind> = new Set<PieceKind>(['low', 'tentacle', 'sweep']);
/** Zahnrad: Spurfolge der Öffnung im Beat (links, Mitte, rechts, Mitte). */
const GEAR_SEQ = [0, 1, 2, 1] as const;

export interface Obstacle extends ObstacleData {
  hit: boolean;
  /** Wird gerade als Geist gezeigt. */
  ghost: boolean;
  /** Spielzeit, zu der die Welle das Hindernis erreicht (−1 = nichts geplant). */
  switchAt: number;
  pieces: THREE.Mesh[];
  kinds: PieceKind[];
  /** Risse auf der Fahrbahn (nur Riss-Wand). */
  crack: THREE.Mesh | null;
  /** Düsen-Flackern schon ausgelöst. */
  warned: boolean;
  /** Riss-Wand als Schlund (Bosskampf). */
  maw: boolean;
  /** mover: Zielspur, Abstand (m) der Vorderkante, ab dem er wechselt, Fortschritt. */
  moveTo: number;
  moveDist: number;
  slideT: number;
  fromX: number;
  /** Schon am Spieler vorbei (Near-Miss-Prüfung erledigt). */
  passed: boolean;
  /** Vom Boost durchbrochen: Zeit seit dem Treffer (−1 = heil). */
  smashT: number;
  /** Tentakel: schon aufgeschlagen. */
  landed: boolean;
  /** Zahnrad: offene Spur, Flummi: Landespur; Schritt in GEAR_SEQ beim Eintreffen (−1 = keins von beiden). */
  gearLane: number;
  gearStep: number;
  /** Endgegner hat schon dafür ausgeholt. */
  struck: boolean;
}

/** Teile zu einer Geometrie mit RGBA-Eckfarben verschmelzen (alpha(y) je Ecke). */
function paintedMerge(parts: [THREE.BufferGeometry, number, (y: number) => number][]): THREE.BufferGeometry {
  const c = new THREE.Color();
  const geos = parts.map(([g, hex, alpha]) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    const p = n.attributes.position;
    c.setHex(hex);
    const col = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) col.set([c.r, c.g, c.b, alpha(p.getY(i))], i * 4);
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', p);
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    return out;
  });
  return mergeGeometries(geos)!;
}

const LANES = TUNING.lanes.x;
const O = TUNING.obstacles;
const RIFT_W = 7.6;
const LANE_W = 2.2;

/** Ebene in der Fahrbahn mit Farbverlauf (Vertex-Farben) – für Abgrund-Optik. */
function gradientPlane(w: number, segX: number, colorAt: (u: number, v: number) => number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, 1, segX, 1);
  const uv = g.attributes.uv;
  const cols = new Float32Array(uv.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    c.setHex(colorAt(uv.getX(i), uv.getY(i)));
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.rotateX(-Math.PI / 2);
  return g;
}

export class ObstacleField {
  readonly root = new THREE.Group();
  readonly active: Obstacle[] = [];
  private readonly free: Obstacle[] = [];
  private readonly pools: Record<PieceKind, Pool<THREE.Mesh>>;
  private readonly ghostMats: Record<Dim, THREE.ShaderMaterial>;
  private readonly skinGhost: Record<Dim, THREE.ShaderMaterial>;
  private readonly skinMats: Record<DimTag, THREE.Material>;
  /** Anzahl Tentakel-Aufschläge seit dem letzten Abholen (Kamera-Ruck, Sound). */
  slams = 0;
  /** Riss-Licht: Hindernis in A zeigt B-Licht und umgekehrt. */
  private readonly riftMats: Record<Dim, THREE.MeshBasicMaterial>;
  private readonly riftBase: Record<Dim, THREE.Color>;
  private readonly gapWallMats: Record<DimTag, THREE.MeshBasicMaterial>;
  /** Blinkt im Beat: Warnpfeile, Mover-Pfeil. */
  private readonly blinkMat: THREE.MeshBasicMaterial;
  /** Verschiedene Aussehen pro Typ (gleiche Hitbox). */
  private variants!: { low: THREE.BufferGeometry[]; wall: THREE.BufferGeometry[] };
  /** Aussehen der aktuellen Welt je Teil – wird bei jedem Einsatz gesetzt, denn Pools legen auch später noch Teile an. */
  private bases: Partial<Record<PieceKind, THREE.BufferGeometry>> = {};
  private readonly skinSets = new Map<string, ObstacleSkins>();
  private variantSeed = 0;
  /** Loch mit Tiefe (Shader) und Riss-Membran je Dimension. */
  private readonly gapMats: Record<DimTag, THREE.ShaderMaterial>;
  private readonly membraneMats: Record<Dim, THREE.ShaderMaterial>;
  /** Alle Bodenschatten in einem Draw Call. */
  private readonly blobs: THREE.InstancedMesh;
  private readonly blobM = new THREE.Matrix4();
  /** Leuchtmarke der offenen Zahnrad-Spur. */
  private readonly markMat: THREE.MeshBasicMaterial;
  /** Zielring des Flummis (rot, pulsiert). */
  private readonly targetMat: THREE.MeshBasicMaterial;
  /** Dimension, die gerade gilt (Rost-Zahnrad steht still). */
  private dimNow: Dim = 'A';
  /** Mover dieser Welt ist eine Kugel und rollt. */
  private moverRolls = false;
  /** Licht der Boss-Attacken (Zielspur, Feuer, Schockwelle). */
  private readonly mawMats = { A: mawMaterial(false), B: mawMaterial(false), ghostA: mawMaterial(true), ghostB: mawMaterial(true) };
  private readonly fxMats = { warn: laserWarnMaterial(), fire: fireMaterial(), wave: waveMaterialFx() };
  /** Lange Hindernisse dieser Welt brennt der Augenstrahl in die Straße (sie wachsen erst dann hoch). */
  private beamLong = false;

  constructor(world: WorldConfig) {
    this.ghostMats = { A: skinGhostMaterial(world.A.ghost, 'any'), B: skinGhostMaterial(world.B.ghost, 'any') };
    this.skinGhost = { A: skinGhostMaterial(world.A.ghost, 'A'), B: skinGhostMaterial(world.B.ghost, 'B') };
    this.skinMats = { both: skinMaterial('wave', { fog: false }), A: skinMaterial('A', { fog: false }), B: skinMaterial('B', { fog: false }) };
    const skins = this.prepare(world);
    this.useSkins(skins);
    this.riftBase = { A: new THREE.Color(world.B.ghost), B: new THREE.Color(world.A.ghost) };
    this.riftMats = {
      A: new THREE.MeshBasicMaterial({ color: world.B.ghost, fog: false }),
      B: new THREE.MeshBasicMaterial({ color: world.A.ghost, fog: false }),
    };
    this.gapWallMats = {
      A: new THREE.MeshBasicMaterial({ color: world.B.ghost, vertexColors: true }),
      B: new THREE.MeshBasicMaterial({ color: world.A.ghost, vertexColors: true }),
      both: new THREE.MeshBasicMaterial({ color: 0x6a3a8a, vertexColors: true }),
    };

    const glowMat = new THREE.MeshBasicMaterial({ color: PALETTE.danger, fog: false });
    // Hinweise (gold = hier lang, rot = Flummi landet hier): Farben stecken in den Ecken (RGBA) – ein Draw Call pro Hinweis
    // Direkt vor dem Board blenden sie aus – dann ist die Entscheidung gefallen und die Figur bleibt sichtbar
    const guideMat = (): THREE.MeshBasicMaterial => {
      const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vNear;')
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvNear = smoothstep(${O.guide.fadeTo.toFixed(1)}, ${O.guide.fadeFrom.toFixed(1)}, -(modelMatrix * vec4(position, 1.0)).z);`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vNear;')
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vNear;');
      };
      m.customProgramCacheKey = () => 'guide';
      return m;
    };
    this.markMat = guideMat();
    this.blinkMat = new THREE.MeshBasicMaterial({ color: PALETTE.danger, fog: false });
    this.targetMat = guideMat();
    // Riss-Wand: wabernde Energie-Membran, in der Mitte schimmert die andere Dimension
    this.membraneMats = { A: riftMembraneMaterial(world.B.ghost), B: riftMembraneMaterial(world.A.ghost) };
    this.gapMats = { both: gapMaterial('wave'), A: gapMaterial('A'), B: gapMaterial('B') };

    // --- Geometrien ---
    const lz = O.lowDepth / 2 + 0.2;
    const lowRift = mergeSimple(zigzag([[-0.85, 0.3, lz], [-0.5, 0.14, lz], [-0.15, 0.46, lz], [0.2, 0.16, lz], [0.55, 0.44, lz], [0.85, 0.25, lz]], 0.1));

    const wz = O.wallDepth / 2 + 0.06;
    const wallRift = mergeSimple([
      ...zigzag([[-0.1, 0.1, wz], [-0.5, 0.8, wz], [0.15, 1.4, wz], [-0.35, 2.1, wz], [0.1, 2.6, wz]], 0.2),
      ...zigzag([[0.6, 0.3, wz], [0.35, 0.9, wz], [0.7, 1.5, wz]], 0.1),
    ]);

    const longRift = wallRift.clone().translate(0, 0, (O.longLength - O.wallDepth) / 2);

    const riftGeo = new THREE.PlaneGeometry(RIFT_W, O.riftHeight);
    riftGeo.translate(0, O.riftHeight / 2, 0);
    const zf = 0.09;
    const riftRift = mergeSimple([
      ...zigzag([[-3.2, 0.2, zf], [-2.4, 1.4, zf], [-2.9, 2.3, zf], [-1.8, 3.4, zf], [-2.2, 4.1, zf]], 0.22),
      ...zigzag([[0.2, 0.1, zf], [-0.5, 1.2, zf], [0.6, 2.1, zf], [-0.2, 3.2, zf], [0.4, 4.1, zf]], 0.3),
      ...zigzag([[3.1, 0.2, zf], [2.3, 1.5, zf], [3.0, 2.6, zf], [2.2, 3.6, zf], [2.7, 4.1, zf]], 0.22),
      ...zigzag([[-2.4, 1.4, zf], [-1.2, 1.7, zf], [-0.5, 1.2, zf]], 0.1),
      ...zigzag([[0.6, 2.1, zf], [1.6, 2.4, zf], [3.0, 2.6, zf]], 0.1),
    ]);

    // Abgrund: dunkle Mitte, Seiten leicht violett; Einheitslänge 1, in z skaliert
    // Loch: Einheitsfläche (x und z skaliert), Tiefe rechnet der Shader
    const gapGeo = new THREE.PlaneGeometry(1, 1, 1, 12);
    gapGeo.rotateX(-Math.PI / 2);
    gapGeo.translate(0, 0.02, 0);
    // „Hintere Innenwand“: Licht von unten am fernen Rand
    const gapWallGeo = gradientPlane(LANE_W, 1, (_u, v) => (v > 0.5 ? 0xffffff : 0x000000));
    gapWallGeo.scale(1, 1, 1.6);
    gapWallGeo.translate(0, 0.025, 0);
    // Kante mit kleinen Zacken: Gefahr auch an der Form erkennbar
    const edgeGeo = mergeSimple([new THREE.BoxGeometry(LANE_W, 0.08, 0.14), ...spikes(LANE_W, 0.04, 5, 0.32)]);
    // Warnpfeile vor dem Loch (zeigen nach vorn)
    const warnGeo = mergeSimple([0, 1.4].flatMap((dz) => zigzag([[-0.7, 0.03, dz + 0.5], [0, 0.03, dz - 0.3], [0.7, 0.03, dz + 0.5]], 0.22, true)));
    // Mover: Wand + Pfeil oben, der die Richtung zeigt (Grundform zeigt nach +x)
    const arrowGeo = mergeSimple([
      ...zigzag([[-0.5, 0, 0], [0.5, 0, 0]], 0.16),
      ...zigzag([[0.15, 0.35, 0], [0.55, 0, 0], [0.15, -0.35, 0]], 0.16),
    ]);
    arrowGeo.translate(0, O.wallHeight + 0.9, 0);
    const sideGeo = new THREE.BoxGeometry(0.1, 0.08, 1, 1, 1, 12);
    // Flummi-Ziel: großer Ring mit Kreuz auf der Landespur + schwebendes X darüber
    const G = O.guide;
    const xSign = (s: number, y: number): THREE.BufferGeometry[] => [
      new THREE.PlaneGeometry(0.34 * s, 1.9 * s).rotateZ(Math.PI / 4).translate(0, y, 0),
      new THREE.PlaneGeometry(0.34 * s, 1.9 * s).rotateZ(-Math.PI / 4).translate(0, y, 0),
    ];
    const targetGeo = mergeSimple([
      new THREE.RingGeometry(0.85, 1.3, 28).rotateX(-Math.PI / 2).translate(0, 0.05, 0),
      new THREE.PlaneGeometry(0.3, 2.1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4).translate(0, 0.05, 0),
      new THREE.PlaneGeometry(0.3, 2.1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 4).translate(0, 0.05, 0),
      ...xSign(G.signScale, G.signY),
    ]);
    const targetBackGeo = mergeSimple(xSign(G.signScale * 1.3, G.signY)).translate(0, 0, -0.03);
    // Lichtsäule: unten kräftig, nach oben ausgeblendet (Alpha in den Ecken)
    const beamGeo = new THREE.PlaneGeometry(G.beamWidth, G.beamHeight, 1, 4).translate(0, G.beamHeight / 2, 0);
    const beamAlpha = (y: number): number => Math.pow(1 - y / G.beamHeight, 1.5) * G.beamStrength;
    const BACK = 0x140a1e;
    // Gold-Hinweis „hier lang“: große Bodenpfeile, schwebender Pfeil nach unten, Lichtsäule
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.32, 0.55).lineTo(0.32, 0.55).lineTo(0.32, 0).lineTo(0.85, 0).lineTo(0, -0.85).lineTo(-0.85, 0).lineTo(-0.32, 0).lineTo(-0.32, 0.55);
    const signGeo = (s: number): THREE.BufferGeometry => new THREE.ShapeGeometry(arrowShape).scale(s, s, 1).translate(0, G.signY, 0);
    const guideGeo = mergeSimple([
      ...[0, 1.7, 3.4].flatMap((dz) => zigzag([[-0.95, 0.03, dz + 0.65], [0, 0.03, dz - 0.4], [0.95, 0.03, dz + 0.65]], 0.34, true)),
      signGeo(G.signScale),
    ]);
    const guideBackGeo = signGeo(G.signScale * 1.32).translate(0, 0.05, -0.03);
    // Reihenfolge = Zeichenreihenfolge: Säule, dunkle Kontur, leuchtendes Zeichen
    const goGeo = paintedMerge([
      [beamGeo, O.gearMarkColor, beamAlpha],
      [guideBackGeo, BACK, () => 0.75],
      [guideGeo, O.gearMarkColor, () => 1],
    ]);
    // Gold-Hinweis „hier springen“: gleiche Säule, aber doppelter Pfeil nach oben und Absprung-Balken
    const upShape = new THREE.Shape();
    upShape.moveTo(-0.95, -0.35).lineTo(0, 0.6).lineTo(0.95, -0.35).lineTo(0.95, -0.85).lineTo(0, 0.1).lineTo(-0.95, -0.85).lineTo(-0.95, -0.35);
    const upSign = (s: number, z: number): THREE.BufferGeometry[] => [-0.45, 0.6].map((dy) => new THREE.ShapeGeometry(upShape).scale(s, s, 1).translate(0, G.signY + dy * G.signScale, z));
    const jumpGeo = paintedMerge([
      [beamGeo, O.gearMarkColor, beamAlpha],
      [mergeSimple(upSign(G.signScale * 1.22, -0.03)), BACK, () => 0.75],
      [mergeSimple([
        ...upSign(G.signScale, 0),
        ...zigzag([[-0.95, 0.03, 3.2], [0, 0.03, 2.15], [0.95, 0.03, 3.2]], 0.34, true),
        ...[0.2, 1].map((z) => new THREE.PlaneGeometry(2, 0.34).rotateX(-Math.PI / 2).translate(0, 0.03, z)),
      ]), O.gearMarkColor, () => 1],
    ]);
    const hitGeo = paintedMerge([
      [beamGeo, PALETTE.danger, beamAlpha],
      [targetBackGeo, BACK, () => 0.75],
      [targetGeo, PALETTE.danger, () => 1],
    ]);

    // Tentakel-Schatten: dunkle Ellipse auf der Spur
    const shadowGeo = new THREE.CircleGeometry(1, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    shadowGeo.translate(0, 0.04, 0);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false });

    // Risse auf der Fahrbahn: Einheitslänge in +z, wird skaliert
    const crackParts: THREE.BufferGeometry[] = [];
    for (const lx of LANES) {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 8; i++) pts.push([lx + (i % 2 ? 0.35 : -0.35) * (1 - i / 10), 0.03, i / 8]);
      crackParts.push(...zigzag(pts, 0.1, true));
    }
    const crackGeo = mergeSimple(crackParts);

    // Weicher Bodenschatten unter Hindernissen (Höhe/Abstand besser einschätzbar)
    const blobGeo = new THREE.PlaneGeometry(1, 1);
    blobGeo.rotateX(-Math.PI / 2);
    blobGeo.translate(0, 0.035, 0);
    const blobMat = new THREE.MeshBasicMaterial({ map: softShadowTexture(), color: 0x000000, transparent: true, opacity: O.shadowOpacity, depthWrite: false });
    this.blobs = new THREE.InstancedMesh(blobGeo, blobMat, 32);
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = -1;
    this.blobs.count = 0;
    this.root.add(this.blobs);

    // --- Pools ---
    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, spike?: THREE.BufferGeometry, rift?: THREE.BufferGeometry, blob?: [number, number]) => () => {
      const m = new THREE.Mesh(geo, mat);
      m.userData.solid = mat;
      m.userData.base = geo;
      if (blob) m.userData.blob = blob;
      if (spike) {
        const s = new THREE.Mesh(spike, glowMat);
        m.add(s);
        m.userData.spikes = s;
      }
      if (rift) {
        const r = new THREE.Mesh(rift, this.riftMats.A);
        m.add(r);
        m.userData.rift = r;
      }
      m.visible = false;
      this.root.add(m);
      return m;
    };
    const flat = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => () => {
      const m = mk(geo, mat)();
      m.renderOrder = order;
      m.frustumCulled = false;
      return m;
    };
    const maw = mawGeo();
    const tailGeo = stripGeo(1.7, 1.3).rotateX(Math.PI / 2).scale(1, 9, 1).translate(0, 5.6, 0);
    this.pools = {
      low: new Pool(mk(skins.low, this.skinMats.both, undefined, lowRift, [LANE_W * 1.05, O.lowDepth + 1.6]), 12),
      tentacle: new Pool(mk(skins.tentacle, this.skinMats.both), 6),
      tentShadow: new Pool(mk(shadowGeo, shadowMat), 6),
      gear: new Pool(mk(skins.gear ?? skins.wall, this.skinMats.both), 3),
      gearMark: new Pool(() => {
        const m = mk(goGeo, this.markMat)();
        m.renderOrder = 3;
        m.userData.hideWhenGhost = true;
        return m;
      }, 3),
      marble: new Pool(mk(skins.marble ?? skins.wall, this.skinMats.both, undefined, undefined, [O.marbleRadius * 1.8, O.marbleRadius * 1.8]), 3),
      seesaw: new Pool(mk(skins.seesaw ?? skins.wall, this.skinMats.both), 3),
      seesawBase: new Pool(mk(skins.seesawBase ?? skins.wall, this.skinMats.both, undefined, undefined, [LANE_W * 1.1, O.seesawDepth + 1.2]), 3),
      trap: new Pool(mk(skins.trap ?? skins.wall, this.skinMats.both), 9),
      trapBase: new Pool(mk(skins.trapBase ?? skins.wall, this.skinMats.both), 3),
      trapMark: new Pool(() => {
        const m = mk(jumpGeo, this.markMat)();
        m.renderOrder = 3;
        m.userData.hideWhenGhost = true;
        return m;
      }, 3),
      claw: new Pool(mk(skins.claw ?? skins.wall, this.skinMats.both, undefined, undefined, [LANE_W * 0.95, 2.4]), 9),
      long: new Pool(mk(skins.long ?? skins.wall, this.skinMats.both, undefined, longRift, [LANE_W * 1.1, O.longLength + 1.6]), 6),
      dancer: new Pool(mk(skins.dancer ?? skins.wall, this.skinMats.both, undefined, wallRift, [LANE_W * 0.95, 2.2]), 4),
      sweep: new Pool(mk(skins.sweep ?? skins.wall, this.skinMats.both), 3),
      meteor: new Pool(() => {
        const m = mk(skins.meteor ?? skins.wall, this.skinMats.both, undefined, undefined, [LANE_W * 1.1, 2.6])();
        // Feuerschweif, solange er fliegt
        const tail = new THREE.Mesh(tailGeo, this.fxMats.fire);
        tail.frustumCulled = false;
        tail.renderOrder = 4;
        m.add(tail);
        m.userData.tail = tail;
        return m;
      }, 6),
      laserWarn: new Pool(flat(stripGeo(LANE_W * 0.96, 0), this.fxMats.warn, 1), 6),
      laserFire: new Pool(flat(stripGeo(LANE_W * 0.98, O.laserFlame), this.fxMats.fire, 2), 6),
      cutFire: new Pool(flat(lineGeo(LANE_W * 3 + 0.8, O.cutHeight, O.cutDepth), this.fxMats.fire, 2), 3),
      wave: new Pool(flat(crestGeo(LANE_W * 3 + 5, O.waveHeight, 1.6), this.fxMats.wave, 2), 3),
      maw: new Pool(() => {
        const m = flat(maw, this.mawMats.A, 6)();
        const crack = new THREE.Mesh(crackGeo, new THREE.MeshBasicMaterial({ color: PALETTE.danger, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        crack.visible = false;
        m.add(crack);
        m.userData.crack = crack;
        return m;
      }, 3),
      marbleMark: new Pool(() => {
        const m = mk(hitGeo, this.targetMat)();
        m.renderOrder = 3;
        m.userData.hideWhenGhost = true;
        return m;
      }, 3),
      mover: new Pool(() => {
        const m = mk(skins.mover, this.skinMats.both, undefined, wallRift, [LANE_W * 1.1, O.wallDepth + 2.2])();
        const arrow = new THREE.Mesh(arrowGeo, this.blinkMat);
        m.add(arrow);
        m.userData.arrow = arrow;
        return m;
      }, 6),
      gapWarn: new Pool(() => {
        const m = mk(warnGeo, this.blinkMat)();
        m.userData.hideWhenGhost = true;
        return m;
      }, 8),
      wall: new Pool(mk(skins.wall, this.skinMats.both, undefined, wallRift, [LANE_W * 1.1, O.wallDepth + 2.2]), 12),
      gap: new Pool(mk(gapGeo, this.gapMats.both), 8),
      gapEdge: new Pool(mk(edgeGeo, glowMat), 16),
      gapSide: new Pool(mk(sideGeo, glowMat), 16),
      gapWall: new Pool(mk(gapWallGeo, this.gapWallMats.both), 8),
      riftwall: new Pool(() => {
        const m = mk(skins.riftFrame, this.skinMats.both, undefined, riftRift)();
        const membrane = new THREE.Mesh(riftGeo, this.membraneMats.A);
        m.add(membrane);
        m.userData.membrane = membrane;
        const crack = new THREE.Mesh(
          crackGeo,
          new THREE.MeshBasicMaterial({
            color: PALETTE.danger,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
          }),
        );
        crack.position.z = O.riftDepth / 2;
        crack.visible = false;
        m.add(crack);
        m.userData.crack = crack;
        return m;
      }, 6),
    };
  }

  /** Skins einer Welt bauen (einmalig). */
  prepare(world: WorldConfig): ObstacleSkins {
    let sk = this.skinSets.get(world.id);
    if (!sk) {
      sk = world.art.obstacles(O);
      this.skinSets.set(world.id, sk);
    }
    return sk;
  }

  private useSkins(sk: ObstacleSkins): void {
    this.variants = { low: sk.lowVariants, wall: sk.wallVariants };
    this.moverRolls = sk.moverRolls === true;
    this.beamLong = sk.beamLong === true;
    this.bases = {
      mover: sk.mover, riftwall: sk.riftFrame, tentacle: sk.tentacle,
      gear: sk.gear ?? sk.wall, marble: sk.marble ?? sk.wall, seesaw: sk.seesaw ?? sk.wall, seesawBase: sk.seesawBase ?? sk.wall,
      trap: sk.trap ?? sk.wall, trapBase: sk.trapBase ?? sk.wall, claw: sk.claw ?? sk.wall,
      long: sk.long ?? sk.wall, dancer: sk.dancer ?? sk.wall, sweep: sk.sweep ?? sk.wall, meteor: sk.meteor ?? sk.wall,
    };
  }

  /** Neue Welt: Aussehen und Farben aller Hindernisse (auch gerade sichtbarer) tauschen. */
  setWorld(world: WorldConfig): void {
    const sk = this.prepare(world);
    this.useSkins(sk);
    const pick = (list: THREE.BufferGeometry[]) => (m: THREE.Mesh) => {
      m.userData.base = list[((m.userData.variant as number | undefined) ?? 0) % list.length];
    };
    this.pools.low.each(pick(sk.lowVariants));
    this.pools.wall.each(pick(sk.wallVariants));
    for (const [kind, geo] of Object.entries(this.bases) as [PieceKind, THREE.BufferGeometry][]) {
      this.pools[kind].each((m) => (m.userData.base = geo));
    }
    const { A, B } = world;
    (this.ghostMats.A.uniforms.uColor.value as THREE.Color).setHex(A.ghost);
    (this.ghostMats.B.uniforms.uColor.value as THREE.Color).setHex(B.ghost);
    (this.skinGhost.A.uniforms.uColor.value as THREE.Color).setHex(A.ghost);
    (this.skinGhost.B.uniforms.uColor.value as THREE.Color).setHex(B.ghost);
    this.riftBase.A.setHex(B.ghost);
    this.riftBase.B.setHex(A.ghost);
    for (const m of [this.mawMats.A, this.mawMats.ghostB]) (m.uniforms.uColor.value as THREE.Color).setHex(B.ghost);
    for (const m of [this.mawMats.B, this.mawMats.ghostA]) (m.uniforms.uColor.value as THREE.Color).setHex(A.ghost);
    this.gapWallMats.A.color.setHex(B.ghost);
    this.gapWallMats.B.color.setHex(A.ghost);
    (this.membraneMats.A.uniforms.uOther.value as THREE.Color).setHex(B.ghost);
    (this.membraneMats.B.uniforms.uOther.value as THREE.Color).setHex(A.ghost);
  }

  /** gearLane: beim Zahnrad die offene Spur (lanes = alle anderen). */
  spawn(type: ObstacleType, lanes: number, dim: DimTag, length: number, z: number, active: Dim, moveTo = -1, moveDist = 0, gearLane = -1, maw = false): void {
    const o: Obstacle = this.free.pop() ?? {
      type, lanes, dim, z, length: 0, hit: false, ghost: false, switchAt: -1, pieces: [], kinds: [], crack: null, warned: false, maw: false,
      moveTo: -1, moveDist: 0, slideT: 1, fromX: 0, passed: false, smashT: -1, landed: false, gearLane: -1, gearStep: 0, struck: false,
    };
    o.gearLane = type === 'gear' || type === 'marble' || type === 'seesaw' || type === 'trap' || type === 'claw' || type === 'dancer' || type === 'sweep' || type === 'cut' ? gearLane : -1;
    // Mitte erreicht man von links oder rechts kommend – zufällig
    o.gearStep = gearLane === 0 ? 0 : gearLane === 2 ? 2 : Math.random() < 0.5 ? 1 : 3;
    o.landed = o.struck = false;
    o.passed = false;
    o.smashT = -1;
    o.moveTo = moveTo;
    o.moveDist = moveDist;
    o.slideT = moveTo >= 0 ? -1 : 1; // −1 = wartet auf den Wechsel
    o.type = type;
    o.lanes = type === 'riftwall' ? 7 : lanes;
    o.dim = dim;
    o.z = z;
    o.length = obstacleLength(type, length);
    o.hit = o.warned = false;
    o.maw = maw;
    o.switchAt = -1;
    o.crack = null;
    o.pieces.length = o.kinds.length = 0;

    const add = (kind: PieceKind, x: number, y: number, offset: number, sz = 1): THREE.Mesh => {
      const m = this.pools[kind].acquire();
      m.visible = true;
      m.userData.sink = false;
      m.position.set(x, y, 0);
      m.rotation.set(0, 0, 0);
      if (HURDLES.has(kind)) m.scale.set(O.hurdleLook[0], O.hurdleLook[1], O.hurdleLook[2]);
      else m.scale.set(1, 1, sz);
      m.userData.offset = offset;
      m.userData.laneX = undefined;
      const base = this.bases[kind];
      if (base) m.userData.base = base;
      if (kind === 'gapWall') m.userData.solid = this.gapWallMats[dim];
      if (kind === 'gap') m.userData.solid = this.gapMats[dim];
      const mem = m.userData.membrane as THREE.Mesh | undefined;
      if (mem && dim !== 'both') mem.material = this.membraneMats[dim];
      if (SKINNED.has(kind)) m.userData.solid = this.skinMats[dim];
      m.userData.skinned = SKINNED.has(kind);
      if (kind === 'low' || kind === 'wall') {
        // Abwechselnde Varianten, nebeneinander nie dieselbe
        const v = this.variants[kind];
        this.variantSeed = (this.variantSeed + 1 + Math.floor(Math.random() * (v.length - 1))) % v.length;
        m.userData.base = v[this.variantSeed];
        m.userData.variant = this.variantSeed;
      }
      const rift = m.userData.rift as THREE.Mesh | undefined;
      if (rift && dim !== 'both') rift.material = this.riftMats[dim];
      o.pieces.push(m);
      o.kinds.push(kind);
      return m;
    };
    if (type === 'riftwall') {
      const m = add(maw ? 'maw' : 'riftwall', 0, 0, 0);
      o.crack = m.userData.crack as THREE.Mesh;
      if (maw && dim !== 'both') {
        m.userData.solid = this.mawMats[dim];
        m.userData.ghost = dim === 'A' ? this.mawMats.ghostA : this.mawMats.ghostB;
        this.updateMaw(o);
      }
    } else if (type === 'gear') {
      // Ein Riesenrad über alle Spuren, Achse hoch oben; Leuchtmarke in der offenen Spur
      add('gear', 0, O.gearAxle, 0);
      add('gearMark', LANES[gearLane], 0, O.gearMarkAhead);
      this.dimNow = active;
      this.updateGear(o, 0);
    } else if (type === 'marble') {
      // Flummi hüpft im Beat über alle Spuren; Zielring dort, wo er beim Eintreffen landet
      add('marble', LANES[gearLane], O.marbleRadius, 0);
      add('marbleMark', LANES[gearLane], 0, O.marbleMarkAhead);
      this.updateMarble(o, 0);
    } else if (type === 'seesaw') {
      // Sockel in der Mitte, Platte kippt im Beat; Goldmarke in der Spur, die beim Eintreffen frei ist
      add('seesawBase', 0, 0, 0);
      add('seesaw', 0, O.seesawPivot, 0);
      add('gearMark', LANES[2 - gearLane], 0, O.seesawMarkAhead);
      this.updateSeesaw(o, 0);
    } else if (type === 'trap') {
      // Drei Stachelbündel in einer Steinplatte; Sprung-Marke in der Spur, die beim Eintreffen niedrig ist
      for (let l = 0; l < 3; l++) add('trap', LANES[l], 0, 0);
      add('trapBase', 0, 0, 0);
      add('trapMark', LANES[gearLane], 0, O.trapMarkAhead);
      this.updateTrap(o, 0);
    } else if (type === 'claw') {
      // Drei Riesenkrallen; Goldmarke in der freien Spur
      for (let l = 0; l < 3; l++) add('claw', LANES[l], l === gearLane ? O.clawUp : 0, 0);
      add('gearMark', LANES[gearLane], 0, O.clawMarkAhead);
      this.dimNow = active;
      this.updateClaw(o, 0, 0);
    } else if (type === 'dancer') {
      // Hüpft im Beat über die Spuren und bleibt rechtzeitig in seiner stehen
      add('dancer', LANES[gearLane], 0, 0);
      this.updateDancer(o, 0);
    } else if (type === 'sweep') {
      // Riesenarm steht am Straßenrand und schlägt quer über alle Spuren
      const m = add('sweep', gearLane === 0 ? -O.sweepPivot : O.sweepPivot, 0, 0);
      m.scale.x = gearLane === 0 ? 1 : -1;
      add('trapMark', LANES[1], 0, O.trapMarkAhead);
      this.updateSweep(o);
    } else if (type === 'cut') {
      // Feuerlinie quer über alle Spuren, der Strahl zieht sie von einer Seite zur anderen
      add('cutFire', 0, 0, 0);
      add('trapMark', LANES[1], 0, O.trapMarkAhead);
      this.updateCut(o);
    } else if (type === 'wave') {
      add('wave', 0, 0, 0);
      this.updateWave(o);
    } else {
      for (let l = 0; l < 3; l++) {
        if ((o.lanes & (1 << l)) === 0) continue;
        const x = LANES[l];
        if (type === 'laser') {
          add('laserWarn', x, 0, 0, o.length);
          add('laserFire', x, 0, 0, o.length);
          continue;
        }
        if (type === 'meteor') {
          const m = add('meteor', x, 0, 0);
          m.userData.side = l === 0 ? -1 : l === 2 ? 1 : Math.random() < 0.5 ? -1 : 1;
          (m.userData.tail as THREE.Mesh).visible = true;
          add('marbleMark', x, 0, O.marbleMarkAhead);
          continue;
        }
        if (type === 'gap') {
          const half = o.length / 2;
          // Eine Grube über zusammenhängende Spuren (keine Wände dazwischen)
          if (l === 0 || (o.lanes & (1 << (l - 1))) === 0) {
            let n = 1;
            while (l + n < 3 && (o.lanes & (1 << (l + n))) !== 0) n++;
            const pit = add('gap', x + ((n - 1) * (LANES[1] - LANES[0])) / 2, 0, 0, o.length);
            pit.scale.x = LANE_W + (n - 1) * (LANES[1] - LANES[0]);
          }
          add('gapWarn', x, 0, half + 2.2);
          add('gapEdge', x, 0.04, -half);
          add('gapEdge', x, 0.04, half);
          // Seitenkanten nur an Spuren ohne Nachbar-Lücke
          if (l === 0 || (o.lanes & (1 << (l - 1))) === 0) add('gapSide', x - LANE_W / 2, 0.04, 0, o.length);
          if (l === 2 || (o.lanes & (1 << (l + 1))) === 0) add('gapSide', x + LANE_W / 2, 0.04, 0, o.length);
        } else if (type === 'tentacle') {
          // Kommt von der Seite des Abgrunds: linke Spur von links, rechte von rechts, Mitte zufällig
          const fromRight = l === 2 || (l === 1 && Math.random() < 0.5);
          const m = add('tentacle', x, 0, 0);
          m.scale.x *= fromRight ? -1 : 1;
          m.userData.side = fromRight ? -1 : 1;
          m.visible = false;
          const sh = add('tentShadow', x, 0, 0);
          sh.visible = false;
        } else {
          const m = add(type, x, 0, 0);
          if (type === 'mover') {
            this.rollMover(o, m);
            const arrow = m.userData.arrow as THREE.Mesh;
            arrow.visible = true;
            arrow.scale.x = moveTo > l ? 1 : -1;
            o.fromX = x;
          }
        }
      }
    }
    this.setGhost(o, !inDim(o, active));
    if (type === 'laser') this.updateLaser(o);
    if (type === 'meteor') this.updateMeteor(o, 0);
    this.place(o);
    this.active.push(o);
  }

  private setGhost(o: Obstacle, ghost: boolean): void {
    o.ghost = ghost;
    for (const m of o.pieces) {
      const gm = o.dim === 'both' ? null : m.userData.ghost ? (m.userData.ghost as THREE.Material) : m.userData.skinned ? this.skinGhost[o.dim] : this.ghostMats[o.dim];
      m.material = ghost && gm ? gm : (m.userData.solid as THREE.Material);
      const mem = m.userData.membrane as THREE.Mesh | undefined;
      if (mem) mem.visible = !ghost;
      const s = m.userData.spikes as THREE.Mesh | undefined;
      const r = m.userData.rift as THREE.Mesh | undefined;
      if (s) s.visible = !ghost;
      if (r) r.visible = !ghost && o.dim !== 'both';
      if (m.userData.hideWhenGhost) m.visible = !ghost;
      const arrow = m.userData.arrow as THREE.Mesh | undefined;
      if (arrow) arrow.visible = !ghost && o.slideT < 0;
    }
    if (o.crack && ghost) o.crack.visible = false;
  }

  /** Riss-Licht pulsieren lassen (beat: 0..1 Phase im Beat). */
  pulse(beat: number): void {
    this.blinkMat.color.setHex(beat < 0.5 ? PALETTE.danger : 0x4a0a1c);
    // Hinweise pulsieren im Beat, bleiben aber immer deutlich sichtbar
    const hp = Math.pow(1 - beat, 2);
    this.markMat.opacity = 0.75 + 0.25 * hp;
    this.targetMat.opacity = 0.7 + 0.3 * hp;
    const k = 0.8 + 0.6 * Math.pow(1 - beat, 3);
    this.riftMats.A.color.copy(this.riftBase.A).multiplyScalar(k);
    this.riftMats.B.color.copy(this.riftBase.B).multiplyScalar(k);
    const pz = Math.pow(1 - beat, 3);
    this.membraneMats.A.uniforms.uPulse.value = pz;
    this.membraneMats.B.uniforms.uPulse.value = pz;
  }

  /** Nach einem Sprung: jedes Hindernis wechselt, wenn die Welle es erreicht. */
  scheduleSwitch(now: number): void {
    const D = TUNING.dimension;
    for (const o of this.active) {
      if (o.dim === 'both') continue;
      o.switchAt = now + Math.min(1, Math.abs(o.z) / D.waveRadius) * D.waveDuration;
    }
  }

  /** Geplante Wechsel ausführen. */
  updateSwitches(now: number, active: Dim): void {
    this.dimNow = active;
    for (const o of this.active) {
      if (o.switchAt < 0 || now < o.switchAt) continue;
      o.switchAt = -1;
      const ghost = !inDim(o, active);
      if (ghost !== o.ghost) this.setGhost(o, ghost);
    }
  }

  /** Seitliche Kameralage (setzt das Spiel jeden Frame). */
  cameraX = 0;

  /** Comic-Skins: nur die sichtbaren Teile zeichnen (Dimension des Hindernisses, fern ohne Kontur). Jeden Frame aufrufen. */
  updateViews(): void {
    const now = visibleDim();
    for (const o of this.active) {
      const sel = o.dim === 'both' ? now : o.dim === 'A' ? 0 : 1;
      const far = -o.z > TUNING.render.outlineFar;
      for (const m of o.pieces) if (m.userData.skinned) m.geometry = skinView(m.userData.base as THREE.BufferGeometry, sel, far || m.material !== m.userData.solid);
    }
  }

  private place(o: Obstacle): void {
    for (const m of o.pieces) m.position.z = o.z + (m.userData.offset as number);
  }

  advance(dz: number, dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i];
      o.z += dz;
      if (o.moveTo >= 0) this.updateMover(o, dt);
      if (o.type === 'tentacle' && o.smashT < 0) this.updateTentacle(o);
      if (o.type === 'gear' && o.smashT < 0 && dt > 0) this.updateGear(o, dz / dt);
      if (o.type === 'marble' && o.smashT < 0 && dt > 0) this.updateMarble(o, dz / dt);
      if (o.type === 'seesaw' && o.smashT < 0 && dt > 0) this.updateSeesaw(o, dz / dt);
      if (o.type === 'trap' && o.smashT < 0 && dt > 0) this.updateTrap(o, dz / dt);
      if (o.type === 'dancer' && o.smashT < 0 && dt > 0) this.updateDancer(o, dz / dt);
      if (o.type === 'sweep' && o.smashT < 0) this.updateSweep(o);
      if (o.smashT < 0) {
        if (o.maw) this.updateMaw(o);
        if (o.type === 'laser') this.updateLaser(o);
        else if (o.type === 'cut') this.updateCut(o);
        else if (o.type === 'wave') this.updateWave(o);
        else if (o.type === 'meteor') this.updateMeteor(o, dt);
      }
      if (o.type === 'long' && this.beamLong && o.smashT < 0) this.updateBeam(o);
      if (o.type === 'claw' && o.smashT < 0 && dt > 0) this.updateClaw(o, dz / dt, dt);
      if (o.smashT >= 0) this.updateSmash(o, dt);
      if (o.z - o.length / 2 > 12) {
        this.recycle(o);
        this.active[i] = this.active[this.active.length - 1];
        this.active.pop();
      } else {
        this.place(o);
        if (dt > 0 && SINKS.has(o.type)) this.sinkPassed(o);
      }
    }
    this.syncBlobs();
  }

  /**
   * Hohe Hindernisse, die hinter dem Board genau auf die Kamera zulaufen, versinken im Boden –
   * sonst füllen sie beim Vorbeifahren ein paar Bilder lang den ganzen Bildschirm.
   */
  private sinkPassed(o: Obstacle): void {
    // Lange Hindernisse stehen noch neben der Kamera, wenn ihr Ende am Board vorbei ist: früher weg
    const from = o.type === 'long' ? O.longSinkFrom : O.sinkFrom;
    const k = (o.z - o.length / 2 - from) / (O.sinkTo - O.sinkFrom);
    if (k <= 0) return;
    const e = Math.min(1, k) * Math.min(1, k);
    if (o.type === 'gear') {
      // Riesenrad: hebt sich wie ein Tor über die Kamera (die fährt etwas neben der Öffnung)
      o.pieces[0].position.y = O.gearAxle + O.gearLift * e;
      return;
    }
    if (o.type === 'claw') {
      // Krallen fahren wieder hoch, bevor sie an der Kamera vorbeikommen
      for (let l = 0; l < 3; l++) o.pieces[l].position.y += O.gearLift * e;
      return;
    }
    const y = -O.sinkDepth * e;
    for (const m of o.pieces) {
      m.userData.sink ||= Math.abs(m.position.x - this.cameraX) < O.sinkWidth;
      if (!m.userData.sink) continue;
      // Flummi und Tentakel setzen ihre Höhe jeden Frame selbst, der Rest steht fest auf der Straße
      if (o.type === 'marble' || o.type === 'tentacle' || o.type === 'dancer') m.position.y += y;
      else if (o.type === 'trap') {
        // Bündel federn weiter, Platte und Marke bleiben liegen
        if (m.userData.base === this.bases.trap) m.position.y += y;
      }
      else m.position.y = y;
    }
  }

  /** Bodenschatten unter sichtbaren, festen Hindernissen (ein InstancedMesh). */
  private syncBlobs(): void {
    let n = 0;
    const max = this.blobs.instanceMatrix.count;
    for (const o of this.active) {
      if (o.ghost || o.smashT >= 0) continue;
      for (const m of o.pieces) {
        const b = m.userData.blob as [number, number] | undefined;
        if (!b || !m.visible || n >= max) continue;
        this.blobM.makeScale(b[0], 1, b[1]).setPosition(m.position.x, 0, m.position.z);
        this.blobs.setMatrixAt(n++, this.blobM);
      }
    }
    this.blobs.count = n;
    if (n) this.blobs.instanceMatrix.needsUpdate = true;
  }

  /** Tentakel: Schatten wandert vor, dann schlägt er von oben auf die Spur. */
  private updateTentacle(o: Obstacle): void {
    const d = -o.z;
    const m = o.pieces[0];
    const sh = o.pieces[1];
    const k = Math.min(1, Math.max(0, (O.tentacleShadowAt - d) / (O.tentacleShadowAt - O.tentacleLandAt)));
    sh.visible = d < O.tentacleShadowAt && d > -2;
    const s = 0.35 + k * 0.9;
    sh.scale.set(s, 1, s * 0.6);
    if (d > O.tentacleFallAt) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const t = Math.min(1, (O.tentacleFallAt - d) / (O.tentacleFallAt - O.tentacleLandAt));
    const side = m.userData.side as number;
    m.position.y = 14 * (1 - t) * (1 - t);
    m.rotation.z = -side * (1 - t) * 1.3;
    if (t >= 1 && !o.landed) {
      o.landed = true;
      if (!o.ghost) this.slams++;
    }
  }

  /**
   * Zahnrad: Öffnung tickt im Beat von Spur zu Spur (L→M→R→M) und steht genau beim Eintreffen in der offenen Spur.
   * Gerechnet über den Abstand – stimmt also auch, wenn sich das Tempo ändert. In B ist es festgerostet.
   */
  private updateGear(o: Obstacle, speed: number): void {
    const m = o.pieces[0];
    const theta = Math.asin(LANES[2] / O.gearSlot);
    if (this.dimNow === 'B' || speed <= 0) {
      m.rotation.z = (o.gearLane - 1) * theta;
      return;
    }
    const dist = -(o.z + TUNING.player.halfLength + o.length / 2);
    const f = o.gearStep - dist / (speed * SECONDS_PER_BEAT);
    const i = Math.floor(f);
    const fr = f - i;
    const t = Math.min(1, Math.max(0, (fr - O.gearTickFrom) / (O.gearTickTo - O.gearTickFrom)));
    // Kurzes Überschwingen wie bei einer Unruh
    const e = t * t * (3 - 2 * t) + Math.sin(t * Math.PI) * 0.12 * t;
    const a = GEAR_SEQ[((i % 4) + 4) % 4] - 1;
    const b = GEAR_SEQ[(((i + 1) % 4) + 4) % 4] - 1;
    m.rotation.z = (a + (b - a) * e) * theta;
  }

  /**
   * Flummi: hüpft jeden Beat eine Spur weiter (L→M→R→M) und landet genau beim Eintreffen in seiner Spur.
   * Gerechnet über den Abstand wie beim Zahnrad. A: Ball rollt mit, B: Auge schaut immer zum Spieler.
   */
  private updateMarble(o: Obstacle, speed: number): void {
    const m = o.pieces[0];
    const R = O.marbleRadius;
    if (speed <= 0) {
      m.position.set(LANES[o.gearLane], R, m.position.z);
      return;
    }
    const dist = -(o.z + TUNING.player.halfLength + o.length / 2);
    const f = o.gearStep - dist / (speed * SECONDS_PER_BEAT);
    const i = Math.floor(f);
    const fr = f - i;
    const a = LANES[GEAR_SEQ[((i % 4) + 4) % 4]];
    const b = LANES[GEAR_SEQ[(((i + 1) % 4) + 4) % 4]];
    // Flugbahn: Parabel pro Beat, seitlich gleichmäßig; beim Aufprall kurz gestaucht
    const x = a + (b - a) * fr;
    const hop = 4 * fr * (1 - fr) * O.marbleHop;
    const squash = Math.max(0, 1 - Math.min(fr, 1 - fr) * 8) * 0.22;
    m.position.x = x;
    m.position.y = R * (1 - squash) + hop;
    m.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    m.rotation.z = this.dimNow === 'B' ? 0 : -x / R;
  }

  /**
   * Wippe: kippt jeden Beat auf die andere Seite und liegt beim Eintreffen mit dem tiefen Ende auf gearLane.
   * Gerechnet über den Abstand wie beim Zahnrad; nach dem Kippen kurzes Nachfedern.
   */
  private updateSeesaw(o: Obstacle, speed: number): void {
    const m = o.pieces[1];
    const end = o.gearLane === 0 ? 1 : -1; // +Neigung = linkes Ende unten
    if (speed <= 0) {
      m.rotation.z = end * O.seesawTilt;
      return;
    }
    const dist = -(o.z + TUNING.player.halfLength + o.length / 2);
    const f = -dist / (speed * SECONDS_PER_BEAT);
    const i = Math.floor(f);
    const fr = f - i;
    const t = Math.min(1, Math.max(0, (fr - O.gearTickFrom) / (O.gearTickTo - O.gearTickFrom)));
    const e = t * t * (3 - 2 * t);
    const a = (i & 1) === 0 ? end : -end;
    const b = -a;
    // Nach dem Aufschlag federt die Platte kurz zurück
    const bounce = t >= 1 ? Math.sin(Math.min(1, (fr - O.gearTickTo) / 0.25) * Math.PI) * 0.12 : 0;
    m.rotation.z = (a + (b - a) * e) * O.seesawTilt * (1 - bounce);
  }

  /**
   * Stachelfalle: In jedem Beat rasten zwei Spuren mannshoch ein, eine bleibt niedrig (L→M→R→M).
   * Beim Eintreffen ist gearLane niedrig – dort springt man drüber. Gerechnet über den Abstand wie beim Zahnrad.
   */
  private updateTrap(o: Obstacle, speed: number): void {
    const down = O.trapLow - O.trapHeight;
    let low = o.gearLane;
    let next = low;
    let fall = 0;
    let rise = 0;
    let kick = 0;
    if (speed > 0) {
      const dist = -(o.z + TUNING.player.halfLength + o.length / 2);
      const f = Math.min(0.2, -dist / (speed * SECONDS_PER_BEAT)) + o.gearStep;
      const i = Math.floor(f);
      const fr = f - i;
      low = GEAR_SEQ[((i % 4) + 4) % 4];
      next = GEAR_SEQ[(((i + 1) % 4) + 4) % 4];
      // Erst zieht sich die neue Spur zurück, dann schießt die alte genau auf den Schlag hoch
      fall = Math.min(1, Math.max(0, (fr - 0.3) / 0.35));
      rise = Math.min(1, Math.max(0, (fr - 0.72) / 0.28));
      kick = fr < 0.3 ? Math.sin((fr / 0.3) * Math.PI) * (1 - fr / 0.3) * O.trapKick : 0;
    }
    for (let l = 0; l < 3; l++) {
      const m = o.pieces[l];
      let y = kick;
      if (l === low) y = down * (1 - rise * rise);
      else if (l === next) y = down * fall * fall * (3 - 2 * fall);
      m.position.y = y;
    }
  }

  /**
   * Krallenschlag: In jedem Beat stoßen zwei von drei Krallen in die Straße, eine bleibt oben (L→M→R→M).
   * Ein paar Beats vor dem Eintreffen steht die freie Spur fest – ab da ändert sich nichts mehr. Gerechnet über den Abstand.
   */
  private updateClaw(o: Obstacle, speed: number, dt: number): void {
    const free = o.gearLane;
    let open = free;
    let next = free;
    let prev = -1;
    let lift = 0;
    let slam = 0;
    let stomp = 0;
    if (speed > 0) {
      const beats = -(o.z + TUNING.player.halfLength + o.length / 2) / (speed * SECONDS_PER_BEAT);
      const wait = beats - O.clawLock;
      const f = Math.min(0, -wait) + o.gearStep;
      const i = Math.floor(f);
      const fr = f - i;
      open = GEAR_SEQ[((i % 4) + 4) % 4];
      if (wait > 0) {
        next = GEAR_SEQ[(((i + 1) % 4) + 4) % 4];
        if (fr < 0.3) prev = GEAR_SEQ[(((i - 1) % 4) + 4) % 4];
        // Erst hebt sich die neue freie Kralle, dann saust die alte genau auf den Schlag herunter
        lift = Math.min(1, Math.max(0, (fr - 0.25) / 0.4));
        slam = Math.min(1, Math.max(0, (fr - 0.7) / 0.3));
        stomp = Math.max(0, Math.sin(Math.min(1, Math.max(0, (fr - 0.45) / 0.55)) * Math.PI)) * O.clawStomp;
      } else {
        next = open;
        if (wait > -0.3) prev = GEAR_SEQ[(((i - 1) % 4) + 4) % 4];
        // Einrasten: spürbarer Einschlag, ab jetzt ist die Lücke fest
        if (!o.landed) {
          o.landed = true;
          if (beats > 0) this.slams++;
        }
      }
    }
    const k = dt > 0 ? 1 - Math.exp(-O.clawSwap * dt) : 1;
    for (let l = 0; l < 3; l++) {
      const m = o.pieces[l];
      let y = stomp;
      if (l === open) y = O.clawUp * (1 - slam * slam);
      else if (l === next) y = O.clawUp * lift * lift * (3 - 2 * lift);
      // Fallen darf sie sofort, damit der Einschlag auf dem Schlag sitzt; Heben gleitet kurz
      m.position.y += (y - m.position.y) * ((l === open && slam > 0) || (l === prev && l !== open) ? 1 : k);
    }
    // Erst beim Einschlag der Riesenhand brechen sie aus der Straße
    const up = Math.min(1, Math.max(0, (O.clawRiseFrom + o.z) / (O.clawRiseFrom - O.clawRiseTo)));
    for (let l = 0; l < 3; l++) {
      o.pieces[l].visible = up > 0;
      o.pieces[l].scale.y = Math.max(0.01, up * (2 - up));
    }
    // Marke erst zeigen, wenn dieser Schlag dran ist (weniger Gewirr, weniger Draw Calls)
    o.pieces[3].visible = o.z > -O.clawMarkFrom;
  }

  /**
   * Tänzer: hüpft jeden Beat eine Spur weiter (L→M→R→M), landet auf dem Schlag und bleibt dancerLock Beats vor dem
   * Eintreffen in seiner Spur – dort wippt er nur noch im Takt. Gerechnet über den Abstand.
   */
  private updateDancer(o: Obstacle, speed: number): void {
    const m = o.pieces[0];
    const beats = speed > 0 ? -(o.z + TUNING.player.halfLength + o.length / 2) / (speed * SECONDS_PER_BEAT) : 0;
    const wait = Math.max(0, beats - O.dancerLock);
    const free = wait > 0;
    // Beim Warten zählt der Schritt, danach nur noch die Takt-Phase
    const f = free ? o.gearStep - wait : O.dancerLock - beats;
    const i = Math.floor(f);
    const fr = f - i;
    const a = LANES[GEAR_SEQ[((i % 4) + 4) % 4]];
    const b = LANES[GEAR_SEQ[(((i + 1) % 4) + 4) % 4]];
    const t = Math.min(1, Math.max(0, (fr - 0.35) / 0.65));
    const dir = free ? Math.sign(b - a) : 0;
    const hop = 4 * t * (1 - t) * (free ? O.dancerHop : O.dancerHop * 0.35);
    // Vor dem Absprung und nach der Landung in die Knie
    const sq = (fr < 0.35 ? Math.sin((fr / 0.35) * Math.PI) : 0) * 0.16 - 4 * t * (1 - t) * 0.08;
    m.position.x = free ? a + (b - a) * t * t * (3 - 2 * t) : LANES[o.gearLane];
    m.position.y = hop;
    m.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
    m.rotation.z = -dir * Math.sin(t * Math.PI) * 0.3 + (free ? 0 : Math.sin(f * Math.PI) * 0.12);
    m.rotation.y = free ? dir * 0.5 * Math.sin(t * Math.PI) : Math.sin(f * Math.PI) * 0.22;
  }

  /** Armschwung: der Arm steht am Rand aufrecht, holt aus und kracht quer über die Straße. Sprung-Marke davor. */
  private updateSweep(o: Obstacle): void {
    const m = o.pieces[0];
    const d = -o.z;
    m.visible = d < O.sweepShowAt;
    const t = Math.min(1, Math.max(0, (O.sweepFallAt - d) / (O.sweepFallAt - O.sweepLandAt)));
    // Ausholen (leicht nach außen), dann beschleunigt fallen, kurz nachfedern
    const up = 1.45 + Math.sin(Math.min(1, t / 0.35) * Math.PI) * 0.16;
    const fall = t < 0.35 ? 0 : (t - 0.35) / 0.65;
    m.rotation.z = -(o.gearLane === 0 ? -1 : 1) * up * (1 - fall * fall * fall);
    // Aus der Tiefe hochgereckt
    m.position.y = -12 * Math.pow(Math.min(1, Math.max(0, (d - O.sweepFallAt) / (O.sweepShowAt - O.sweepFallAt))), 2);
    o.pieces[1].visible = d < O.clawMarkFrom && !o.ghost;
    if (t >= 1 && !o.landed) {
      o.landed = true;
      this.slams++;
    }
  }

  /** Augenstrahl auf einer Spur: erst rote Zielspur, dann frisst sich das Feuer vom nahen Ende nach hinten durch. */
  private updateLaser(o: Obstacle): void {
    const front = -(o.z + o.length / 2);
    const k = Math.min(1, Math.max(0, (O.laserFireAt - front) / 16));
    for (let i = 0; i < o.pieces.length; i++) {
      const m = o.pieces[i];
      if (o.kinds[i] === 'laserWarn') {
        m.visible = front < O.laserAimAt && k < 1;
        continue;
      }
      m.visible = k > 0;
      const len = Math.max(0.02, o.length * k);
      m.scale.z = len;
      m.userData.offset = (o.length - len) / 2;
    }
  }

  /** Feuerlinie: wächst mit dem Strahl von einer Seite über die Straße. */
  private updateCut(o: Obstacle): void {
    const d = -o.z;
    const k = Math.min(1, Math.max(0, (O.cutFrom - d) / (O.cutFrom - O.cutTo)));
    const m = o.pieces[0];
    m.visible = k > 0;
    m.scale.x = Math.max(0.01, k);
    const half = (LANE_W * 3 + 0.8) / 2;
    m.position.x = (o.gearLane === 0 ? -1 : 1) * half * (1 - k);
    o.pieces[1].visible = d < O.clawMarkFrom && d > 0;
  }

  /** Schockwelle: rollt schneller als die Straße heran, trifft aber genau auf dem Beat ein. */
  private updateWave(o: Obstacle): void {
    const m = o.pieces[0];
    const seen = o.z * O.waveFactor;
    m.visible = seen > -O.waveFrom && o.z < 5;
    m.userData.offset = seen - o.z;
    const grow = Math.min(1, Math.max(0, (seen + O.waveFrom) / 12));
    m.scale.y = 0.2 + 0.8 * grow;
  }

  /** Schlund: löst sich vom Endgegner, wächst und rast schneller als die Straße heran, trifft genau auf dem Beat ein. */
  private updateMaw(o: Obstacle): void {
    const m = o.pieces[0];
    const seen = o.z < 0 ? o.z * O.waveFactor : o.z;
    m.visible = seen > -O.mawFrom;
    m.userData.offset = seen - o.z;
    const k = Math.min(1, Math.max(0, (seen + O.mawFrom) / 46));
    m.scale.setScalar(0.35 + 0.65 * k);
    m.position.y = 17 * (1 - k) * (1 - k);
    m.position.x = Math.sin(seen * 0.16) * 0.35;
  }

  /** Meteor: Zielring auf der Spur, dann fliegt der Brocken vom Endgegner im Bogen heran und bleibt als Wand liegen. */
  private updateMeteor(o: Obstacle, dt: number): void {
    const d = -o.z;
    const t = Math.min(1, Math.max(0, (O.meteorFrom - d) / (O.meteorFrom - O.meteorLandAt)));
    for (let i = 0; i < o.pieces.length; i++) {
      const m = o.pieces[i];
      if (o.kinds[i] === 'marbleMark') {
        m.visible = d < O.meteorMarkAt && t < 1;
        continue;
      }
      m.visible = t > 0;
      const lane = m.userData.laneX as number | undefined;
      const x = lane ?? (m.userData.laneX = m.position.x);
      const u = 1 - t;
      m.position.x = x + (m.userData.side as number) * 15 * u;
      m.position.y = 26 * u + 42 * t * u;
      m.userData.offset = -34 * u;
      m.rotation.x += dt * 7 * (t < 1 ? 1 : 0);
      if (t >= 1) m.rotation.x = 0;
      (m.userData.tail as THREE.Mesh).visible = t < 1;
      // Aufprall: kurz gestaucht
      const sq = o.landed ? Math.max(0, 1 - (O.meteorLandAt - d) / 5) * 0.25 : 0;
      m.scale.set(1 + sq, 1 - sq, 1 + sq);
    }
    if (t >= 1 && !o.landed) {
      o.landed = true;
      this.slams++;
    }
  }

  /** Augenstrahl: die Kristallwand bricht hinter dem Strahl aus der Straße. */
  private updateBeam(o: Obstacle): void {
    const t = Math.min(1, Math.max(0, (O.longRiseFrom + o.z) / (O.longRiseFrom - O.longRiseTo)));
    for (const m of o.pieces) {
      m.visible = t > 0;
      m.scale.y = Math.max(0.01, t * (2 - t) + Math.sin(t * Math.PI) * 0.12);
    }
  }

  /** Rollende Steinkugel: dreht sich um ihre Mitte; Pfeil und Risse bleiben aufrecht. */
  private rollMover(o: Obstacle, m: THREE.Mesh): void {
    const a = this.moverRolls ? o.z * O.boulderSpin : 0;
    const c = O.boulderRadius;
    const s = Math.sin(a);
    const k = Math.cos(a);
    m.rotation.x = a;
    m.position.y = c - c * k;
    m.userData.offset = -c * s;
    for (const key of ['arrow', 'rift'] as const) {
      const ch = m.userData[key] as THREE.Mesh | undefined;
      if (!ch) continue;
      // Gegenbewegung: −R(−a)·Verschiebung
      ch.rotation.x = -a;
      ch.position.set(0, -(c - c * k) * k + c * s * s, (c - c * k) * s + c * s * k);
    }
  }

  /** Boost: Hindernis zerbricht und fliegt weg. */
  smash(o: Obstacle): void {
    if (o.smashT >= 0) return;
    o.smashT = 0;
    if (o.crack) o.crack.visible = false;
  }

  private updateSmash(o: Obstacle, dt: number): void {
    o.smashT += dt;
    const k = o.smashT;
    for (let i = 0; i < o.pieces.length; i++) {
      const m = o.pieces[i];
      m.position.y += dt * (9 - k * 20);
      m.position.x += dt * (i % 2 ? 6 : -6);
      m.rotation.x += dt * 9;
      m.rotation.z += dt * (i % 2 ? 7 : -7);
      const sc = Math.max(0.01, 1 - k * 2.2);
      m.scale.set(sc, sc, sc * (o.kinds[i] === 'gap' || o.kinds[i] === 'gapSide' || o.type === 'laser' ? o.length : 1));
      m.visible = k < 0.45;
    }
  }

  /** Mover wechselt angekündigt die Spur, sobald er nah genug ist. */
  private updateMover(o: Obstacle, dt: number): void {
    const m = o.pieces[0];
    if (this.moverRolls && o.z < 0 && o.smashT < 0) this.rollMover(o, m);
    if (o.slideT < 0) {
      if (-(o.z + o.length / 2) > o.moveDist) return;
      o.slideT = 0;
      o.lanes = 1 << o.moveTo; // Kollision gilt sofort in der neuen Spur
      (m.userData.arrow as THREE.Mesh).visible = false;
    }
    if (o.slideT >= 1) return;
    o.slideT = Math.min(1, o.slideT + dt / TUNING.spawner.moverSlideTime);
    const k = o.slideT * o.slideT * (3 - 2 * o.slideT);
    m.position.x = o.fromX + (LANES[o.moveTo] - o.fromX) * k;
  }

  /** Alle Materialien biegen (Kurven/Hügel). */
  /** Schockwelle: alles, was gerade auf der Straße ist, zerbricht (Endgegner besiegt). Tiefen Wänden folgt kein Treffer mehr. */
  smashAll(): void {
    for (const o of this.active) {
      if (o.smashT >= 0) continue;
      o.hit = true;
      this.smash(o);
    }
  }

  /** Alle Wechsel-Materialien (zum Vorkompilieren beim Start). */
  materials(): THREE.Material[] {
    return [
      ...Object.values(this.ghostMats), ...Object.values(this.skinGhost), ...Object.values(this.skinMats),
      ...Object.values(this.riftMats), ...Object.values(this.gapWallMats), this.blinkMat, this.markMat,
      this.targetMat, ...Object.values(this.fxMats), ...Object.values(this.mawMats),
      ...Object.values(this.gapMats), ...Object.values(this.membraneMats),
    ];
  }

  /** Comic-Material für Teile, die es in beiden Dimensionen gibt (zum Vorladen). */
  get skinMaterialBoth(): THREE.Material {
    return this.skinMats.both;
  }

  bend(): void {
    bendTree(this.root);
    for (const m of [...Object.values(this.gapWallMats), ...Object.values(this.riftMats), this.blinkMat, this.markMat, this.targetMat, ...Object.values(this.skinMats), this.blobs.material as THREE.Material]) bendMaterial(m);
  }

  clear(): void {
    while (this.active.length) this.recycle(this.active.pop()!);
    this.blobs.count = 0;
  }

  private recycle(o: Obstacle): void {
    for (let i = 0; i < o.pieces.length; i++) {
      const m = o.pieces[i];
      m.visible = false;
      this.pools[o.kinds[i]].release(m);
    }
    if (o.crack) o.crack.visible = false;
    o.pieces.length = o.kinds.length = 0;
    o.crack = null;
    this.free.push(o);
  }
}

/** Weicher, runder Schatten (im Code erzeugt): Alpha fällt zum Rand weich ab. */
let shadowTex: THREE.Texture | null = null;
function softShadowTexture(): THREE.Texture {
  if (shadowTex) return shadowTex;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = ((x + 0.5) / n) * 2 - 1;
      const dy = ((y + 0.5) / n) * 2 - 1;
      const r = Math.min(1, Math.hypot(dx, dy));
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(Math.pow(1 - r, 1.6) * 255);
    }
  }
  shadowTex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  shadowTex.magFilter = shadowTex.minFilter = THREE.LinearFilter;
  shadowTex.needsUpdate = true;
  return shadowTex;
}
