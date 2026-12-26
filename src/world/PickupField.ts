// Bonus-Elemente: Rampen (großer Sprung), Grind-Rails, Boost-Ringe. Rails sind massiv: draufspringen, sonst Crash.
// Farben laut Design: Boost/Pickups = Lime, Rails = Gelb. In der anderen Dimension nur als blasser Umriss.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { Pool } from '../core/Pool';
import { bendMaterial } from '../render/bend';
import { railMaterial, railUniforms, setRailColors, setWallStyle, wallMaterial, wallUniforms } from '../render/materials';
import { mergeSimple, zigzag } from '../render/geometry';
import { skinMaterial, skinView } from '../render/skin';
import { visibleDim } from '../render/materials';
import { buildPowerSkins } from './worlds/pumpkinArt';
import { boostDisc, buildBoostRing } from './boostRing';
import type { WagonSkins, WorldConfig } from './worlds/WorldConfig';
import type { Dim, DimTag } from './Collision';

export type PickupType = 'ramp' | 'rail' | 'ring' | 'wagon' | 'power' | 'wall';
/** 0 = Zweites Ich, 1 = Mondsprung, 2 = Phasenriss. */
export type PowerKind = 0 | 1 | 2;

export interface Pickup {
  type: PickupType;
  lane: number;
  dim: DimTag;
  /** Mittelpunkt in z (Spieler bei 0). */
  z: number;
  length: number;
  high: boolean;
  /** Ring eingesammelt / Rampe benutzt. */
  used: boolean;
  /** Einsammel-Animation des Rings 0..1. */
  pop: number;
  /** Board fährt gerade die Rampe hoch. */
  riding: boolean;
  /** Ring über einer Rail. */
  onRail: boolean;
  /** Waggon mit Auffahrrampe / Ring oder Power-up auf dem Waggondach. */
  ramp: boolean;
  deck: boolean;
  /** Ring an der Seitenwand. */
  wallRing: boolean;
  power: PowerKind;
  /** Rail: Pfostenabstand (m, = halber Beat → Klacken im Achteltakt), zuletzt passierter Pfosten. */
  spacing: number;
  lastPost: number;
  mesh: THREE.Object3D;
}

/** Ergebnis pro Frame (wiederverwendet, keine Allokation). */
export interface PickupResult {
  /** Bodenhöhe durch Rampe (0 = keine). */
  groundY: number;
  /** Rampenkante erreicht → großer Sprung. */
  launch: boolean;
  grinding: boolean;
  /** Pfosten der Rail passiert (Klacken im Takt). */
  clack: boolean;
  rings: number;
  /** Am Boden gegen eine Rail gefahren (Crash). */
  railHit: boolean;
  /** Gegen einen Waggon gefahren (Crash). */
  wagonHit: boolean;
  /** Steht oben auf einem Waggon. */
  onDeck: boolean;
  /** Eingesammeltes Power-up (−1 = keins). */
  power: number;
  /** x des zuletzt eingesammelten Rings (für Partikel). */
  ringX: number;
  ringY: number;
  /** Seitenwand links/rechts neben dem Board (in der aktiven Dimension). */
  wallL: boolean;
  wallR: boolean;
}

export interface PickupProbe {
  lane: number;
  y: number;
  airborne: boolean;
  /** Höhe im vorigen Frame und Vertikaltempo – fürs Aufsetzen auf der Rail. */
  prevY: number;
  vy: number;
  /** Boost/Unverwundbar: wird auf Waggons hochgehoben statt zu crashen. */
  lift: boolean;
  /** An der Seitenwand: −1 links, 1 rechts, 0 nein. */
  wall?: number;
}

const LANES = TUNING.lanes.x;
const R = TUNING.ramp;
const WG = TUNING.wagon;
const W = TUNING.obstacles.width;

const inDim = (tag: DimTag, d: Dim): boolean => tag === 'both' || tag === d;
const MAX_POSTS = 64;
const MAX_CARS = 6;

const WR = TUNING.wallride;

function ringY(k: Pickup): number {
  if (k.wallRing) return WR.ringY;
  return TUNING.ring.height + (k.high ? 2.2 : k.onRail ? TUNING.grind.railHeight : 0) + (k.deck ? WG.height : 0);
}

/** Reine Logik: Wirkung der Bonus-Elemente auf den Spieler. */
export function interact(list: readonly Pickup[], p: PickupProbe, d: Dim, out: PickupResult): PickupResult {
  out.groundY = 0;
  out.launch = false;
  out.grinding = false;
  out.clack = false;
  out.railHit = false;
  out.wagonHit = false;
  out.onDeck = false;
  out.power = -1;
  out.rings = 0;
  out.wallL = out.wallR = false;
  const H = TUNING.grind.railHeight;
  for (const k of list) {
    if (k.type === 'wall') {
      // Wand neben dem Board? (ein Stück Vorlauf, damit man rechtzeitig rüberkommt)
      if (inDim(k.dim, d) && k.z + k.length / 2 >= -0.5 && k.z - k.length / 2 < 0) {
        if (k.lane === 0) out.wallL = true;
        else out.wallR = true;
      }
      continue;
    }
    const pw = p.wall ?? 0;
    if (pw !== 0 || k.wallRing) {
      // An der Wand zählen nur die Wand-Ringe dieser Seite – und die nur dort
      k.riding = false;
      if (pw === 0 || !k.wallRing || k.used || !inDim(k.dim, d) || (k.lane === 0 ? -1 : 1) !== pw) continue;
      if (k.z + k.length / 2 >= 0 && k.z - k.length / 2 < 0.6) {
        k.used = true;
        out.rings++;
        out.ringX = pw * WR.ringX;
        out.ringY = WR.ringY;
      }
      continue;
    }
    if (k.lane !== p.lane || !inDim(k.dim, d)) {
      k.riding = false;
      continue;
    }
    const front = k.z + k.length / 2; // näher am Spieler
    const back = k.z - k.length / 2;
    if (k.type === 'ramp') {
      if (k.used) continue;
      if (front >= 0 && back < 0) {
        // Auf der Rampe: Höhe steigt linear zur Kante
        if (!p.airborne || k.riding) {
          k.riding = true;
          out.groundY = Math.max(out.groundY, R.height * (front / k.length));
        }
      } else if (back >= 0 && k.riding) {
        k.riding = false;
        k.used = true;
        out.launch = true;
      }
    } else if (k.type === 'rail') {
      if (front < 0 || back >= 0) continue;
      // Hohe Rail: nur durch Aufspringen (von oben aufsetzen) oder Draufbleiben
      const riding = !p.airborne && p.y >= H - 0.05;
      const landing = p.airborne && p.vy <= 0 && p.prevY >= H - 0.05 && p.y <= H + 0.3;
      if (!riding && !landing) {
        // Unterhalb der Rail: gegen Pfosten/Rohr gefahren
        if (p.y < H - 0.15) out.railHit = true;
        continue;
      }
      out.grinding = true;
      out.groundY = Math.max(out.groundY, H);
      const post = Math.floor(front / k.spacing);
      if (post !== k.lastPost) {
        if (riding && k.lastPost >= 0) out.clack = true;
        k.lastPost = post;
      }
    } else if (k.type === 'wagon') {
      if (front < 0 || back >= 0) {
        k.riding = false;
        continue;
      }
      // Rampe vorne: Höhe steigt linear, danach flaches Dach
      const RL = k.ramp ? WG.rampLength : 0;
      const surf = front < RL ? WG.height * (front / RL) : WG.height;
      // Auffahren am Rampenanfang (großzügig, auch bei Ruckel-Frames); seitlich mitten auf die Rampe = Crash
      const entering = k.ramp && front < 2.5 && !p.airborne;
      if (k.riding || entering || p.y >= surf - 0.3 || p.lift) {
        k.riding = true;
        out.groundY = Math.max(out.groundY, surf);
        if (surf >= WG.height - 1e-3) out.onDeck = true;
      } else out.wagonHit = true;
    } else if (!k.used && front >= 0 && back < 0.6) {
      // Ring: Boden-Ring nur am Boden/niedrig, hoher Ring nur im Sprung, Rail-Ring auf Rail-Höhe
      const dy = p.y - (k.deck ? WG.height : 0);
      const ok = k.type === 'power' ? dy > -0.4 && dy < 2.2 : k.high ? dy > 1.2 : k.onRail ? dy > 0.6 && dy < 2.8 : dy > -0.4 && dy < 1.6;
      if (ok && k.type === 'power') {
        k.used = true;
        out.power = k.power;
      } else if (ok) {
        k.used = true;
        out.rings++;
        out.ringX = LANES[k.lane];
        out.ringY = ringY(k);
      }
    }
  }
  return out;
}

export class PickupField {
  readonly root = new THREE.Group();
  readonly active: Pickup[] = [];
  private readonly free: Record<PickupType, Pickup[]> = { ramp: [], rail: [], ring: [], wagon: [], power: [], wall: [] };
  private readonly pools: Record<PickupType, Pool<THREE.Group>>;
  private readonly solid: Record<PickupType, THREE.Material[]>;
  private readonly ghost: Record<PickupType, THREE.Material[]>;
  private readonly glowMats: THREE.MeshBasicMaterial[] = [];
  readonly result: PickupResult = { groundY: 0, launch: false, grinding: false, clack: false, rings: 0, railHit: false, wagonHit: false, onDeck: false, power: -1, ringX: 0, ringY: 0, wallL: false, wallR: false };
  private readonly tmpMat = new THREE.Matrix4();
  private readonly ringDisc: THREE.ShaderMaterial;

  private wagonNow: WagonSkins;
  private readonly wagonSets = new Map<string, WagonSkins>();

  constructor(world: WorldConfig) {
    const lime = PALETTE.boost;
    const ghostOf = (c: number): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, depthWrite: false, fog: false });
    const glow = (c: number): THREE.MeshBasicMaterial => {
      const m = new THREE.MeshBasicMaterial({ color: c, fog: false });
      this.glowMats.push(m);
      return m;
    };

    // Rampe: Keil, Kante vorne niedrig (in +z), hinten hoch; Lime-Kanten + Winkel auf der Fläche
    const wedge = new THREE.BufferGeometry();
    const hw = W / 2;
    const L = R.length;
    const H = R.height;
    // Punkte: vorne unten (z = +L/2), hinten unten/oben (z = −L/2)
    const v = [
      [-hw, 0, L / 2], [hw, 0, L / 2], [hw, 0, -L / 2], [-hw, 0, -L / 2],
      [-hw, H, -L / 2], [hw, H, -L / 2],
    ];
    const tri = [
      [0, 1, 5], [0, 5, 4], // Fahrfläche
      [3, 4, 5], [3, 5, 2], // Rückwand
      [0, 4, 3], [1, 2, 5], // Seiten
    ];
    const pos: number[] = [];
    for (const t of tri) for (const i of t) pos.push(...v[i]);
    wedge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wedge.computeVertexNormals();
    const slope = Math.atan2(H, L);
    const chev = mergeSimple(
      [0.25, 0.55].flatMap((f) => {
        const z = L / 2 - f * L;
        const y = H * f + 0.03;
        return zigzag([[-0.6, y - 0.12, z + 0.35], [0, y + 0.06, z - 0.2], [0.6, y - 0.12, z + 0.35]], 0.14, true);
      }),
    );
    const edge = new THREE.BoxGeometry(W + 0.1, 0.1, 0.16);
    edge.translate(0, H, -L / 2);
    const rails = mergeSimple(
      [-hw, hw].map((x) => {
        const g = new THREE.BoxGeometry(0.08, 0.08, Math.hypot(L, H));
        g.rotateX(slope);
        g.translate(x, H / 2 + 0.03, 0);
        return g;
      }),
    );
    const rampEdges = mergeSimple([edge, rails, chev]);
    const rampBody = new THREE.MeshStandardMaterial({ color: 0x2b2440, roughness: 0.55, metalness: 0.2, emissive: lime, emissiveIntensity: 0.06 });
    const rampGlow = glow(lime);

    // Hohe Rail: Rohr (Einheitslänge in z, skaliert), Pfosten als Instanzen (1 Draw Call), Endkappen
    const RH = TUNING.grind.railHeight;
    const railGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 10, 48); // viele Ringe: biegt sich in Kurven mit
    railGeo.rotateX(Math.PI / 2);
    railGeo.translate(0, RH, 0);
    const postGeo = mergeSimple([
      (() => {
        const g = new THREE.BoxGeometry(0.09, RH, 0.09);
        g.translate(0, RH / 2, 0);
        return g;
      })(),
      (() => {
        const g = new THREE.BoxGeometry(0.5, 0.05, 0.22);
        g.translate(0, 0.025, 0);
        return g;
      })(),
    ]);
    const capGeo = new THREE.SphereGeometry(0.16, 10, 8);
    capGeo.translate(0, RH, 0);
    const railGlow = glow(PALETTE.rail);
    const railTube = railMaterial(RH);
    setRailColors(world.A.rail, world.B.rail, world.style);
    // Pfeile auf der Fahrbahn vor der Rail: „hier draufspringen“
    const railArrows = mergeSimple([0, 1.3].flatMap((dz) => zigzag([[-0.65, 0.03, dz + 0.45], [0, 0.03, dz - 0.3], [0.65, 0.03, dz + 0.45]], 0.18, true)));
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5a4a70, roughness: 0.45, metalness: 0.5 });

    // Waggon (gibt es in beiden Dimensionen), Boost-Ringe und Power-up-Kapseln: Comic-Skins
    const skin = skinMaterial('wave', { fog: false });
    const ringGeo = buildBoostRing();
    this.ringDisc = boostDisc();
    const discGeo = new THREE.CircleGeometry(TUNING.ring.radius * 0.84, 28);
    const wagonSkins = this.prepare(world);
    this.wagonNow = wagonSkins;
    const powerSkins = buildPowerSkins();

    // Seitenwand: Einheitslänge in z (skaliert), viele Unterteilungen für die Biegung
    const wallGeo = new THREE.BoxGeometry(0.3, WR.height, 1, 1, 1, 40);
    wallGeo.translate(0, WR.height / 2, 0);
    const wallMat = wallMaterial(WR.height, WR.rideY);
    setWallStyle(world.style, world.A.edge, world.B.edge, lime);

    this.solid = {
      wall: [wallMat],
      ramp: [rampBody, rampGlow],
      rail: [railTube, postMat, railTube, railTube, railGlow],
      ring: [skin, this.ringDisc],
      wagon: [skin, skin],
      power: [skin, skin, skin],
    };
    this.ghost = {
      wall: [ghostOf(lime)],
      ramp: [ghostOf(lime), ghostOf(lime)],
      rail: [ghostOf(PALETTE.rail), ghostOf(PALETTE.rail), ghostOf(PALETTE.rail), ghostOf(PALETTE.rail), ghostOf(PALETTE.rail)],
      ring: [ghostOf(lime), ghostOf(lime)],
      wagon: [skin, skin],
      power: [skin, skin, skin],
    };

    const group = (meshes: THREE.Mesh[]): THREE.Group => {
      const g = new THREE.Group();
      for (const m of meshes) g.add(m);
      g.visible = false;
      this.root.add(g);
      return g;
    };
    this.pools = {
      ramp: new Pool(() => group([new THREE.Mesh(wedge, rampBody), new THREE.Mesh(rampEdges, rampGlow)]), 3),
      rail: new Pool(() => {
        const posts = new THREE.InstancedMesh(postGeo, postMat, MAX_POSTS);
        posts.frustumCulled = false;
        return group([new THREE.Mesh(railGeo, railGlow), posts, new THREE.Mesh(capGeo, railGlow), new THREE.Mesh(capGeo, railGlow), new THREE.Mesh(railArrows, railGlow)]);
      }, 3),
      ring: new Pool(() => group([new THREE.Mesh(ringGeo, skin), new THREE.Mesh(discGeo, this.ringDisc)]), 6),
      wagon: new Pool(() => {
        const cars = new THREE.InstancedMesh(wagonSkins.car, skin, MAX_CARS);
        cars.frustumCulled = false;
        const ramp = new THREE.Mesh(wagonSkins.ramp, skin);
        ramp.frustumCulled = false;
        return group([ramp, cars]);
      }, 4),
      power: new Pool(() => group(powerSkins.map((g) => new THREE.Mesh(g, skin))), 2),
      wall: new Pool(() => group([new THREE.Mesh(wallGeo, wallMat)]), 2),
    };
  }

  /** Waggons einer Welt bauen (einmalig). */
  prepare(world: WorldConfig): WagonSkins {
    let w = this.wagonSets.get(world.id);
    if (!w) {
      w = world.art.wagons(WG);
      this.wagonSets.set(world.id, w);
    }
    return w;
  }

  /** Neue Welt: Waggons (auch gerade sichtbare) tauschen. */
  setWorld(world: WorldConfig): void {
    setRailColors(world.A.rail, world.B.rail, world.style);
    setWallStyle(world.style, world.A.edge, world.B.edge, PALETTE.boost);
    this.wagonNow = this.prepare(world);
    this.updateViews();
  }

  /** Waggons: nur die sichtbare Dimension zeichnen, fern ohne Kontur (jeden Frame aufrufen). */
  updateViews(): void {
    const sel = visibleDim();
    for (const k of this.active) {
      if (k.type !== 'wagon') continue;
      const ch = k.mesh.children as THREE.Mesh[];
      const far = -(k.z + k.length / 2) > TUNING.render.outlineFar;
      ch[0].geometry = skinView(this.wagonNow.ramp, sel, far);
      ch[1].geometry = skinView(this.wagonNow.car, sel, far);
    }
  }

  /** Alle Materialien biegen (Kurven/Hügel). */
  bend(): void {
    for (const list of [...Object.values(this.solid), ...Object.values(this.ghost)]) list.forEach(bendMaterial);
  }

  /** flags: 1 = Waggon mit Rampe, 2 = auf dem Waggondach, 4 = Ring an der Seitenwand. power: Art des Power-ups. */
  spawn(type: PickupType, lane: number, dim: DimTag, length: number, z: number, high: boolean, active: Dim, onRail = false, spacing = 1, flags = 0, power: PowerKind = 0): void {
    const k: Pickup = this.free[type].pop() ?? {
      type, lane: 0, dim: 'both', z: 0, length: 0, high: false, used: false, riding: false, onRail: false, spacing: 1, lastPost: -1,
      ramp: false, deck: false, wallRing: false, power: 0, pop: 0,
      mesh: this.pools[type].acquire(),
    };
    k.ramp = (flags & 1) !== 0;
    k.deck = (flags & 2) !== 0;
    k.wallRing = type === 'ring' && (flags & 4) !== 0;
    k.power = power;
    k.onRail = onRail;
    k.spacing = Math.max(length / (MAX_POSTS - 1), spacing);
    k.lastPost = -1;
    k.lane = lane;
    k.dim = dim;
    k.z = z;
    k.length = length;
    k.high = high;
    k.used = k.riding = false;
    k.pop = 0;
    const m = k.mesh as THREE.Group;
    m.visible = true;
    m.scale.set(1, 1, 1);
    m.position.set(LANES[lane], 0, z);
    if (type === 'rail') {
      const [rail, postsObj, c1, c2, arrows] = m.children;
      rail.scale.z = length;
      c1.position.z = length / 2;
      c2.position.z = -length / 2;
      arrows.position.z = length / 2 + 1.8;
      // Pfosten ab der Vorderkante im Abstand eines halben Beats
      const posts = postsObj as THREE.InstancedMesh;
      let n = 0;
      for (let zz = length / 2; zz >= -length / 2 - 1e-6 && n < MAX_POSTS; zz -= k.spacing) {
        posts.setMatrixAt(n++, this.tmpMat.makeTranslation(0, 0, zz));
      }
      posts.count = n;
      posts.instanceMatrix.needsUpdate = true;
    } else if (type === 'ring') {
      m.position.y = ringY(k);
      m.position.x = k.wallRing ? (lane === 0 ? -1 : 1) * WR.ringX : LANES[lane];
      // Wand-Ringe ohne Innenscheibe (spart Draw Calls, die Wand dahinter bleibt sichtbar)
      m.children[1].visible = !k.wallRing;
    } else if (type === 'wall') {
      m.position.x = (lane === 0 ? -1 : 1) * (WR.wallX + 0.15);
      m.children[0].scale.z = length;
    } else if (type === 'power') {
      m.position.y = ringY(k) + 0.1;
      for (let i = 0; i < m.children.length; i++) m.children[i].visible = i === power;
    } else if (type === 'wagon') {
      const [rampObj, carsObj] = m.children;
      const RL = k.ramp ? WG.rampLength : 0;
      rampObj.visible = k.ramp;
      rampObj.position.z = length / 2 - RL / 2;
      // Wagen hintereinander, passend gestreckt
      const body = length - RL;
      const n = Math.max(1, Math.min(MAX_CARS, Math.round(body / WG.carLength)));
      const sz = body / (n * WG.carLength);
      const cars = carsObj as THREE.InstancedMesh;
      for (let i = 0; i < n; i++) {
        const zc = length / 2 - RL - (i + 0.5) * WG.carLength * sz;
        this.tmpMat.makeScale(1, 1, sz).setPosition(0, 0, zc);
        cars.setMatrixAt(i, this.tmpMat);
      }
      cars.count = n;
      cars.instanceMatrix.needsUpdate = true;
    }
    this.applyDim(k, active);
    this.active.push(k);
  }

  private applyDim(k: Pickup, d: Dim): void {
    const mats = inDim(k.dim, d) ? this.solid[k.type] : this.ghost[k.type];
    const ch = k.mesh.children;
    for (let i = 0; i < ch.length; i++) (ch[i] as THREE.Mesh).material = mats[i];
  }

  /** Alle Wechsel-Materialien (zum Vorkompilieren beim Start). */
  materials(): THREE.Material[] {
    const out: THREE.Material[] = [];
    for (const t of ['ramp', 'rail', 'ring', 'wagon', 'power', 'wall'] as const) out.push(...this.solid[t], ...this.ghost[t]);
    return out;
  }

  /** Dimension gewechselt: Bonus-Elemente der anderen Dimension werden blass. */
  setDim(d: Dim): void {
    for (const k of this.active) this.applyDim(k, d);
  }

  /** Glühen im Beat, Ringe drehen sich, eingesammelte Ringe ploppen weg. */
  update(dt: number, beatPhase: number): void {
    const k = 0.75 + 0.25 * Math.cos(beatPhase * Math.PI * 2);
    railUniforms.uRailPulse.value = 0.75 + 0.25 * k;
    wallUniforms.uWallPulse.value = 0.55 + 0.45 * k;
    for (const m of this.glowMats) m.color.setHex(m === this.glowMats[1] ? PALETTE.rail : PALETTE.boost).multiplyScalar(0.6 + 0.4 * k);
    const hit = Math.exp(-4 * beatPhase);
    for (const p of this.active) {
      if (p.type === 'power') {
        // Kapsel dreht sich und schwebt; eingesammelt: weg
        p.mesh.rotation.y += dt * 2.2;
        p.mesh.position.y = ringY(p) + 0.1 + Math.sin(p.mesh.rotation.y * 1.3) * 0.12;
        if (p.used) p.mesh.visible = false;
        continue;
      }
      if (p.type !== 'ring') continue;
      // Energiefeld nur in der Nähe (fern nicht zu erkennen, spart Draw Calls)
      p.mesh.children[1].visible = !p.wallRing && p.z > -70;
      // Nur der Kranz dreht sich, der Blitz im Feld steht; auf den Schlag zuckt der Ring
      p.mesh.children[0].rotation.z -= dt * (p.used ? 16 : 1.3);
      if (p.used) {
        // Eingesammelt: kurz aufplatzen, dann um das Board zusammenschnurren
        p.pop += dt * 4.2;
        const s = p.pop < 0.3 ? 1 + p.pop * 1.3 : Math.max(0, 1.39 * (1 - (p.pop - 0.3) / 0.7));
        p.mesh.scale.setScalar(Math.max(0.001, s));
        p.mesh.children[1].visible = false;
        p.mesh.visible = p.pop < 1;
      } else p.mesh.scale.setScalar(1 + 0.07 * hit);
    }
  }

  advance(dz: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const k = this.active[i];
      k.z += dz;
      k.mesh.position.z = k.z;
      if (k.z - k.length / 2 > 8) {
        this.active[i] = this.active[this.active.length - 1];
        this.active.pop();
        this.recycle(k);
      }
    }
  }

  clear(): void {
    while (this.active.length) this.recycle(this.active.pop()!);
  }

  private recycle(k: Pickup): void {
    k.mesh.visible = false;
    this.free[k.type].push(k);
  }
}
