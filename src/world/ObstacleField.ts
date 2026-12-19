// Hindernisse in der Welt: Daten + Meshes aus Pools.
// Bildsprache: Pink-Rot + Zacken = Gefahr. Risse mit dem Licht der ANDEREN Dimension
// = „hier hilft ein Dimensionswechsel“. Hindernisse ohne Risse gibt es in beiden Dimensionen.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { Pool } from '../core/Pool';
import { ghostMaterial } from '../render/materials';
import { mergeSimple, spikes, zigzag } from '../render/geometry';
import { inDim, obstacleLength, type Dim, type DimTag, type ObstacleData, type ObstacleType } from './Collision';
import type { WorldConfig } from './worlds/WorldConfig';

type PieceKind = ObstacleType | 'gapEdge' | 'gapSide' | 'gapWall' | 'gapWarn';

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
  /** mover: Zielspur, Abstand (m) der Vorderkante, ab dem er wechselt, Fortschritt. */
  moveTo: number;
  moveDist: number;
  slideT: number;
  fromX: number;
  /** Schon am Spieler vorbei (Near-Miss-Prüfung erledigt). */
  passed: boolean;
  /** Vom Boost durchbrochen: Zeit seit dem Treffer (−1 = heil). */
  smashT: number;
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
  /** Riss-Licht: Hindernis in A zeigt B-Licht und umgekehrt. */
  private readonly riftMats: Record<Dim, THREE.MeshBasicMaterial>;
  private readonly riftBase: Record<Dim, THREE.Color>;
  private readonly gapWallMats: Record<DimTag, THREE.MeshBasicMaterial>;
  /** Blinkt im Beat: Warnpfeile, Mover-Pfeil. */
  private readonly blinkMat: THREE.MeshBasicMaterial;

  constructor(world: WorldConfig) {
    this.ghostMats = { A: ghostMaterial(world.A.ghost), B: ghostMaterial(world.B.ghost) };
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

    const dangerMat = new THREE.MeshStandardMaterial({
      color: PALETTE.danger,
      emissive: PALETTE.danger,
      emissiveIntensity: 0.55,
      roughness: 0.5,
      fog: false, // leuchtet schon von Weitem (Fern-Signal)
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x3a1030,
      emissive: PALETTE.danger,
      emissiveIntensity: 0.25,
      roughness: 0.6,
      fog: false,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: PALETTE.danger, fog: false });
    this.blinkMat = new THREE.MeshBasicMaterial({ color: PALETTE.danger, fog: false });
    // Riss-Wand: durchscheinende Energie-Membran – man sieht, was dahinter kommt
    const membraneMat = new THREE.MeshBasicMaterial({
      color: PALETTE.danger,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });

    // --- Geometrien ---
    const lowGeo = new THREE.BoxGeometry(O.width, O.lowHeight, O.lowDepth);
    lowGeo.translate(0, O.lowHeight / 2, 0);
    const lz = O.lowDepth / 2 + 0.02;
    const lowRift = mergeSimple(zigzag([[-0.85, 0.3, lz], [-0.5, 0.14, lz], [-0.15, 0.46, lz], [0.2, 0.16, lz], [0.55, 0.44, lz], [0.85, 0.25, lz]], 0.1));

    const wallGeo = new THREE.BoxGeometry(O.width, O.wallHeight, O.wallDepth);
    wallGeo.translate(0, O.wallHeight / 2, 0);
    const wallSpikes = mergeSimple([
      ...spikes(O.width, O.wallHeight, 4, 0.45),
      (() => {
        const g = new THREE.BoxGeometry(O.width + 0.04, 0.2, O.wallDepth + 0.04);
        g.translate(0, O.wallHeight - 0.25, 0);
        return g;
      })(),
    ]);
    const wz = O.wallDepth / 2 + 0.02;
    const wallRift = mergeSimple([
      ...zigzag([[-0.1, 0.1, wz], [-0.5, 0.8, wz], [0.15, 1.4, wz], [-0.35, 2.1, wz], [0.1, 2.6, wz]], 0.2),
      ...zigzag([[0.6, 0.3, wz], [0.35, 0.9, wz], [0.7, 1.5, wz]], 0.1),
    ]);

    const riftGeo = new THREE.BoxGeometry(RIFT_W, O.riftHeight, 0.12);
    riftGeo.translate(0, O.riftHeight / 2, 0);
    const zf = 0.09;
    // Leuchtender Rahmen (Pfosten + Querbalken) mit Zacken
    const post = (x: number): THREE.BufferGeometry => {
      const g = new THREE.BoxGeometry(0.28, O.riftHeight, 0.3);
      g.translate(x, O.riftHeight / 2, 0);
      return g;
    };
    const topBar = new THREE.BoxGeometry(RIFT_W + 0.28, 0.24, 0.3);
    topBar.translate(0, O.riftHeight, 0);
    const riftSpikes = mergeSimple([post(-RIFT_W / 2), post(RIFT_W / 2), topBar, ...spikes(RIFT_W, O.riftHeight + 0.1, 9, 0.6)]);
    const riftRift = mergeSimple([
      ...zigzag([[-3.2, 0.2, zf], [-2.4, 1.4, zf], [-2.9, 2.3, zf], [-1.8, 3.4, zf], [-2.2, 4.1, zf]], 0.22),
      ...zigzag([[0.2, 0.1, zf], [-0.5, 1.2, zf], [0.6, 2.1, zf], [-0.2, 3.2, zf], [0.4, 4.1, zf]], 0.3),
      ...zigzag([[3.1, 0.2, zf], [2.3, 1.5, zf], [3.0, 2.6, zf], [2.2, 3.6, zf], [2.7, 4.1, zf]], 0.22),
      ...zigzag([[-2.4, 1.4, zf], [-1.2, 1.7, zf], [-0.5, 1.2, zf]], 0.1),
      ...zigzag([[0.6, 2.1, zf], [1.6, 2.4, zf], [3.0, 2.6, zf]], 0.1),
    ]);

    // Abgrund: dunkle Mitte, Seiten leicht violett; Einheitslänge 1, in z skaliert
    const gapGeo = gradientPlane(LANE_W, 6, (u) => (Math.abs(u - 0.5) > 0.4 ? 0x1a0a28 : 0x000000));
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
    const sideGeo = new THREE.BoxGeometry(0.1, 0.08, 1);

    // Risse auf der Fahrbahn: Einheitslänge in +z, wird skaliert
    const crackParts: THREE.BufferGeometry[] = [];
    for (const lx of LANES) {
      const pts: [number, number, number][] = [];
      for (let i = 0; i <= 8; i++) pts.push([lx + (i % 2 ? 0.35 : -0.35) * (1 - i / 10), 0.03, i / 8]);
      crackParts.push(...zigzag(pts, 0.1, true));
    }
    const crackGeo = mergeSimple(crackParts);

    // --- Pools ---
    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, spike?: THREE.BufferGeometry, rift?: THREE.BufferGeometry) => () => {
      const m = new THREE.Mesh(geo, mat);
      m.userData.solid = mat;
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
    this.pools = {
      low: new Pool(mk(lowGeo, dangerMat, undefined, lowRift), 12),
      mover: new Pool(() => {
        const m = mk(wallGeo, darkMat, wallSpikes, wallRift)();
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
      wall: new Pool(mk(wallGeo, darkMat, wallSpikes, wallRift), 12),
      gap: new Pool(mk(gapGeo, new THREE.MeshBasicMaterial({ vertexColors: true })), 8),
      gapEdge: new Pool(mk(edgeGeo, glowMat), 16),
      gapSide: new Pool(mk(sideGeo, glowMat), 16),
      gapWall: new Pool(mk(gapWallGeo, this.gapWallMats.both), 8),
      riftwall: new Pool(() => {
        const m = mk(riftGeo, membraneMat, riftSpikes, riftRift)();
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

  spawn(type: ObstacleType, lanes: number, dim: DimTag, length: number, z: number, active: Dim, moveTo = -1, moveDist = 0): void {
    const o: Obstacle = this.free.pop() ?? {
      type, lanes, dim, z, length: 0, hit: false, ghost: false, switchAt: -1, pieces: [], kinds: [], crack: null, warned: false,
      moveTo: -1, moveDist: 0, slideT: 1, fromX: 0, passed: false, smashT: -1,
    };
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
    o.switchAt = -1;
    o.crack = null;
    o.pieces.length = o.kinds.length = 0;

    const add = (kind: PieceKind, x: number, y: number, offset: number, sz = 1): THREE.Mesh => {
      const m = this.pools[kind].acquire();
      m.visible = true;
      m.position.set(x, y, 0);
      m.rotation.set(0, 0, 0);
      m.scale.set(1, 1, sz);
      m.userData.offset = offset;
      if (kind === 'gapWall') m.userData.solid = this.gapWallMats[dim];
      const rift = m.userData.rift as THREE.Mesh | undefined;
      if (rift && dim !== 'both') rift.material = this.riftMats[dim];
      o.pieces.push(m);
      o.kinds.push(kind);
      return m;
    };
    if (type === 'riftwall') {
      const m = add('riftwall', 0, 0, 0);
      o.crack = m.userData.crack as THREE.Mesh;
    } else {
      for (let l = 0; l < 3; l++) {
        if ((o.lanes & (1 << l)) === 0) continue;
        const x = LANES[l];
        if (type === 'gap') {
          const half = o.length / 2;
          add('gap', x, 0, 0, o.length);
          add('gapWall', x, 0, -half + 0.8);
          add('gapWarn', x, 0, half + 2.2);
          add('gapEdge', x, 0.04, -half);
          add('gapEdge', x, 0.04, half);
          // Seitenkanten nur an Spuren ohne Nachbar-Lücke
          if (l === 0 || (o.lanes & (1 << (l - 1))) === 0) add('gapSide', x - LANE_W / 2, 0.04, 0, o.length);
          if (l === 2 || (o.lanes & (1 << (l + 1))) === 0) add('gapSide', x + LANE_W / 2, 0.04, 0, o.length);
        } else {
          const m = add(type, x, 0, 0);
          if (type === 'mover') {
            const arrow = m.userData.arrow as THREE.Mesh;
            arrow.visible = true;
            arrow.scale.x = moveTo > l ? 1 : -1;
            o.fromX = x;
          }
        }
      }
    }
    this.setGhost(o, !inDim(o, active));
    this.place(o);
    this.active.push(o);
  }

  private setGhost(o: Obstacle, ghost: boolean): void {
    o.ghost = ghost;
    const gm = o.dim === 'both' ? null : this.ghostMats[o.dim];
    for (const m of o.pieces) {
      m.material = ghost && gm ? gm : (m.userData.solid as THREE.Material);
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
    const k = 0.8 + 0.6 * Math.pow(1 - beat, 3);
    this.riftMats.A.color.copy(this.riftBase.A).multiplyScalar(k);
    this.riftMats.B.color.copy(this.riftBase.B).multiplyScalar(k);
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
    for (const o of this.active) {
      if (o.switchAt < 0 || now < o.switchAt) continue;
      o.switchAt = -1;
      const ghost = !inDim(o, active);
      if (ghost !== o.ghost) this.setGhost(o, ghost);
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
      if (o.smashT >= 0) this.updateSmash(o, dt);
      if (o.z - o.length / 2 > 12) {
        this.recycle(o);
        this.active[i] = this.active[this.active.length - 1];
        this.active.pop();
      } else {
        this.place(o);
      }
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
      m.scale.set(sc, sc, sc * (o.kinds[i] === 'gap' || o.kinds[i] === 'gapSide' ? o.length : 1));
      m.visible = k < 0.45;
    }
  }

  /** Mover wechselt angekündigt die Spur, sobald er nah genug ist. */
  private updateMover(o: Obstacle, dt: number): void {
    const m = o.pieces[0];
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

  clear(): void {
    while (this.active.length) this.recycle(this.active.pop()!);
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
