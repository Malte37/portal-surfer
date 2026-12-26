// Der Endgegner als bewegliche Figur: Kopf aus zwei Maskenhälften, Auge und zwei Riesenarme.
// Die Arme greifen links und rechts nach vorn, holen aus und schlagen genau dort ein, wo das nächste Hindernis aus der Straße bricht;
// lange Hindernisse brennt er mit dem Auge in die Straße. Reine Optik – getroffen wird man nur von den Hindernissen selbst.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { BEND_GLSL, bendUniforms } from '../render/bend';
import { visibleDim } from '../render/materials';
import { skinMaterial, skinView } from '../render/skin';
import type { CastKind } from '../player/PlayerModel';
import type { Obstacle } from './ObstacleField';
import { BOSS_BONE, BOSS_EYE_Y, buildBossParts } from './worlds/nexusArt';

const R = TUNING.boss.rig;
const BASE_Z = -TUNING.world.viewDistance - 8;
const LANES = TUNING.lanes.x;
const smooth = (t: number): number => t * t * (3 - 2 * t);
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

/** So viele Augenstrahlen gleichzeitig (Zielen und Brennen auf bis zu zwei Spuren). */
const BEAMS = 4;

/** Was im Bild passiert ist (Kamera, Ton, Anzeige) – das Spiel holt es ab. */
export interface RigEvents {
  /** Hände schlagen zusammen: der Schlund löst sich. */
  claps: number;
  slams: number;
  /** Strahl zündet. */
  beams: number;
  /** Strahl zielt. */
  aims: number;
  /** Beide Fäuste gleichzeitig: Schockwelle rollt los. */
  waves: number;
  /** Trümmer geworfen. */
  throws: number;
  /** Beim Besiegen: die große Explosion. */
  exploded: boolean;
}

/** Was der Arm gerade tut: zuschlagen, mit beiden Fäusten die Welle auslösen, Trümmer werfen. */
type ArmMove = 'slam' | 'wave' | 'throw' | 'clap';
type ArmMode = 'idle' | 'windup' | 'slam' | 'hold' | 'back';

interface Arm {
  /** −1 links, 1 rechts. */
  s: 1 | -1;
  upper: THREE.Mesh;
  fore: THREE.Mesh;
  hand: THREE.Group;
  palm: THREE.Mesh;
  fingers: THREE.Mesh;
  pos: THREE.Vector3;
  from: THREE.Vector3;
  aim: THREE.Vector3;
  mode: ArmMode;
  move: ArmMove;
  t: number;
  /** Dauer des Ausholens (s). */
  wind: number;
  curl: number;
}

interface Loose {
  o: THREE.Object3D;
  v: THREE.Vector3;
  spin: THREE.Vector3;
}

export class BossRig {
  readonly root = new THREE.Group();
  readonly events: RigEvents = { claps: 0, slams: 0, beams: 0, aims: 0, waves: 0, throws: 0, exploded: false };
  /** 0 = tot/weg, sonst Sekunden seit dem Todestreffer. */
  private deadT = -1;
  private introT = -1;
  private built = false;
  private readonly head = new THREE.Group();
  private readonly headMat = skinMaterial('wave', { fog: false, far: true });
  private readonly armMat = skinMaterial('wave', { fog: false });
  private readonly meshes: { m: THREE.Mesh; g: THREE.BufferGeometry }[] = [];
  private mask: THREE.Mesh[] = [];
  private core!: THREE.Mesh;
  private crown!: THREE.Mesh;
  private arms: Arm[] = [];
  private armor: [THREE.Mesh, THREE.Mesh][] = [];
  private scars: THREE.Mesh[] = [];
  /** Abgesprungene Panzerplatten im Flug. */
  private plates: Loose[] = [];
  /** Sekunden seit dem Panzerbruch / seit dem Brüllen (−1 = nein). */
  private staggerT = -1;
  private roarT = -1;
  private ringT = -1;
  /** Flammen um den Kopf: wachsen mit der Wut. */
  private readonly aura: THREE.Mesh;
  private loose: Loose[] = [];
  private lastArm = 0;
  private time = 0;
  private recoil = 0;
  /** Wucht des letzten Konters: seitlich (m), hoch (m), Kippen (rad). */
  private readonly joltV = new THREE.Vector3();
  private hitGlow = 0;
  private charge = 0;
  private shudder = 0;
  private readonly beamT: number[] = Array.from({ length: BEAMS }, () => -1);
  private readonly beamLit: boolean[] = Array.from({ length: BEAMS }, () => false);
  private readonly beamLane: number[] = Array.from({ length: BEAMS }, () => 0);
  private readonly beams: THREE.Mesh[] = [];
  private readonly rays: THREE.Mesh;
  private readonly ring: THREE.Mesh;
  /** Schockwelle auf der Straße, wo die Hand einschlägt. */
  private readonly impact: THREE.Mesh;
  private impactT = -1;
  private readonly bits: THREE.InstancedMesh;
  private readonly bitV: Float32Array;
  private readonly tint = new THREE.Color();
  private readonly v = new THREE.Vector3();
  private readonly e = new THREE.Vector3();
  private readonly w = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly m4 = new THREE.Matrix4();

  constructor() {
    this.root.visible = false;
    this.root.position.set(0, -2, BASE_Z);
    this.root.add(this.head);
    const add = (frag: string, vert: string, uniforms: Record<string, { value: unknown }>): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        uniforms: { ...bendUniforms, ...uniforms }, vertexShader: BEND_GLSL + vert, fragmentShader: frag,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      });
    // Augenstrahl: zwei Dreiecke zwischen zwei Weltpunkten, immer zur Kamera gedreht
    const bg = new THREE.PlaneGeometry(2, 1, 1, 6).translate(0, 0.5, 0);
    for (let i = 0; i < BEAMS; i++) {
      const m = new THREE.Mesh(bg, add(`
        varying vec2 vP; uniform float uK; uniform float uTime;
        void main() {
          float a = abs(vP.x);
          float flick = 0.85 + 0.15 * sin(uTime * 60.0 + vP.y * 40.0);
          float glow = pow(max(0.0, 1.0 - a), 2.2);
          float hot = smoothstep(0.32, 0.12, a);
          float body = smoothstep(0.72, 0.6, a);
          vec3 c = vec3(1.0, 0.03, 0.2) * max(body, glow) + vec3(1.0, 0.9, 0.8) * hot;
          // Deckt ab statt nur aufzuhellen: sonst verschwindet er vor dem gelben Himmel
          gl_FragColor = vec4(c * uK * flick, max(body, glow) * uK);
        }`, `
        uniform vec3 uA; uniform vec3 uB; uniform vec2 uW; varying vec2 vP;
        void main() {
          vP = vec2(position.x, position.y);
          vec4 a = viewMatrix * bendWorld(vec4(uA, 1.0)); vec4 b = viewMatrix * bendWorld(vec4(uB, 1.0));
          vec3 p = mix(a.xyz, b.xyz, position.y);
          vec3 side = normalize(cross(normalize(b.xyz - a.xyz), normalize(p)));
          p += side * position.x * mix(uW.x, uW.y, position.y);
          gl_Position = projectionMatrix * vec4(p, 1.0);
        }`, { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2(2.4, 1.5) }, uK: { value: 0 } }));
      (m.material as THREE.ShaderMaterial).blending = THREE.NormalBlending;
      (m.material as THREE.ShaderMaterial).premultipliedAlpha = true;
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 12;
      this.beams.push(m);
    }
    // Lichtstrahlen, die beim Besiegen aus den Rissen brechen
    const pos: number[] = [];
    const t: number[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.sin(i * 5.1) * 0.16;
      const w = 0.05 + (i % 3) * 0.035;
      const l = 1 + Math.sin(i * 2.7) * 0.3;
      pos.push(0, 0, 0, Math.cos(a - w) * l, Math.sin(a - w) * l, 0, Math.cos(a + w) * l, Math.sin(a + w) * l, 0);
      t.push(0, 1, 1);
    }
    // Glutball in der Mitte
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const b = ((i + 1) / 20) * Math.PI * 2;
      pos.push(0, 0, 0.01, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.01, Math.cos(b) * 0.3, Math.sin(b) * 0.3, 0.01);
      t.push(0, 1, 1);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1));
    const flat = `varying float vT; attribute float aT;
        void main() { vT = aT; gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0)); }`;
    this.rays = new THREE.Mesh(rg, add(`varying float vT; uniform float uK;
        void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.45, 0.75), vT) * pow(1.0 - vT, 1.3) * uK, 1.0); }`, flat, { uK: { value: 0 } }));
    const ringGeo = new THREE.RingGeometry(0.72, 1, 48, 1);
    const rp = ringGeo.attributes.position;
    ringGeo.setAttribute('aT', new THREE.Float32BufferAttribute(Array.from({ length: rp.count }, (_, i) => (Math.hypot(rp.getX(i), rp.getY(i)) > 0.86 ? 0 : 1)), 1));
    this.ring = new THREE.Mesh(ringGeo, add(`varying float vT; uniform float uK;
        void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.9, 0.75), vec3(0.6, 0.3, 1.0), vT) * (1.0 - vT) * uK, 1.0); }`, flat, { uK: { value: 0 } }));
    for (const m of [this.rays, this.ring]) {
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 13;
      m.position.set(0, BOSS_EYE_Y, 8);
      this.root.add(m);
    }
    // Flammenkranz: Zungen lodern vom Kopf nach außen und oben
    this.aura = new THREE.Mesh(new THREE.PlaneGeometry(190, 170), add(`
        varying vec2 vP; uniform float uK; uniform float uTime;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 q = vec2(vP.x, vP.y * 1.05 + 4.0);
          float r = length(q);
          float a = atan(q.x, q.y);
          float up = 0.62 + 0.38 * cos(a);
          float n = noise(vec2(a * 5.0, r * 0.09 - uTime * 3.4)) * 0.6 + noise(vec2(a * 11.0, r * 0.2 - uTime * 6.0)) * 0.4;
          float len = 25.0 + 52.0 * uK * up * (0.35 + n);
          float f = smoothstep(len, len * 0.55, r) * smoothstep(0.02, 0.4, uK);
          vec3 c = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.05, 0.16), smoothstep(26.0, 60.0, r));
          gl_FragColor = vec4(c * f * (0.45 + 0.75 * n) * min(1.0, uK * 1.3), 1.0);
        }`, `varying vec2 vP;
        void main() { vP = position.xy; gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0)); }`, { uK: { value: 0 } }));
    this.aura.frustumCulled = false;
    this.aura.visible = false;
    this.aura.renderOrder = 11;
    this.aura.position.set(0, BOSS_EYE_Y, -11);
    this.head.add(this.aura);
    this.impact = new THREE.Mesh(ringGeo.clone().rotateX(-Math.PI / 2), add(`varying float vT; uniform float uK;
        void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.6), vec3(1.0, 0.1, 0.3), vT) * (1.0 - vT) * uK, 1.0); }`, flat, { uK: { value: 0 } }));
    this.impact.frustumCulled = false;
    this.impact.visible = false;
    this.impact.renderOrder = 12;
    this.root.add(this.impact);
    this.bits = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), add('varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }', `
        varying vec3 vC;
        void main() { vC = mix(vec3(1.0, 0.75, 0.3), vec3(0.8, 0.45, 1.0), step(0.5, fract(float(gl_InstanceID) * 0.37))) * (0.6 + 0.4 * normal.y);
          gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * instanceMatrix * vec4(position, 1.0)); }`, {}), R.bits);
    (this.bits.material as THREE.ShaderMaterial).blending = THREE.NormalBlending;
    this.bits.frustumCulled = false;
    this.bits.visible = false;
    this.bitV = new Float32Array(R.bits * 7);
    this.root.add(this.bits);
  }

  /** Teile, die nicht am Rumpf hängen (Weltkoordinaten). */
  get worldParts(): readonly THREE.Object3D[] {
    return this.beams;
  }

  /** Geometrien bauen (einmalig, auf dem Startbildschirm vorab). Gibt alles zum Vorwärmen der GPU zurück. */
  prepare(): { skins: THREE.BufferGeometry[]; mats: THREE.Material[]; extra: THREE.Mesh[] } {
    if (!this.built) {
      this.built = true;
      const k = buildBossParts();
      const mk = (g: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, order = 5): THREE.Mesh => {
        const m = new THREE.Mesh(g, mat);
        m.frustumCulled = false;
        m.renderOrder = order;
        parent.add(m);
        this.meshes.push({ m, g });
        return m;
      };
      this.crown = mk(k.crown, this.headMat, this.head);
      this.core = mk(k.core, this.headMat, this.head);
      this.mask = k.mask.map((g) => mk(g, this.headMat, this.head));
      this.armor = k.armor.map(([l, r]): [THREE.Mesh, THREE.Mesh] => [mk(l, this.headMat, this.head), mk(r, this.headMat, this.head)]);
      this.scars = k.scars.map((g) => mk(g, this.headMat, this.head));
      for (const s of [-1, 1] as const) {
        const hand = new THREE.Group();
        this.root.add(hand);
        this.arms.push({
          s, hand,
          upper: mk(k.upper, this.armMat, this.root, 4), fore: mk(k.fore, this.armMat, this.root, 4),
          palm: mk(k.palm, this.armMat, hand, 4), fingers: mk(k.fingers, this.armMat, hand, 4),
          pos: new THREE.Vector3(), from: new THREE.Vector3(), aim: new THREE.Vector3(), mode: 'idle', move: 'slam', t: 0, wind: 0.5, curl: 0.3,
        });
      }
      this.resetPose();
    }
    const skins = [...new Set(this.meshes.map((x) => x.g))];
    return { skins, mats: [this.headMat, this.armMat], extra: [...this.beams, this.rays, this.ring, this.impact, this.bits, this.aura] };
  }

  private resetPose(): void {
    this.head.position.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    for (const o of [...this.mask, ...this.armor.flat(), this.crown, this.core]) {
      o.position.set(0, 0, 0);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(1);
      o.visible = true;
    }
    this.core.position.y = this.crown.position.y = BOSS_EYE_Y;
    for (const a of this.arms) {
      a.mode = 'idle';
      a.t = 0;
      a.pos.set(a.s * R.rest[0], -30, R.rest[2]);
      a.fingers.position.set(0, 0.6, 14.5);
      for (const o of [a.upper, a.fore, a.hand]) {
        o.visible = true;
        o.scale.setScalar(1);
      }
      a.hand.scale.set(a.s * R.handScale, R.handScale, R.handScale);
    }
    this.loose.length = this.plates.length = 0;
    this.staggerT = this.roarT = this.ringT = -1;
    this.setArmor(0);
    this.rays.visible = this.ring.visible = this.bits.visible = this.impact.visible = false;
    this.impactT = -1;
    this.stopBeams();
  }

  private stopBeams(): void {
    for (let i = 0; i < BEAMS; i++) {
      this.beamT[i] = -1;
      this.beamObs[i] = null;
      this.beams[i].visible = false;
      (this.beams[i].material as THREE.ShaderMaterial).uniforms.uK.value = 0;
    }
  }

  /** So viele Panzerstufen sind weg (Platten verschwunden, Wunden glühen). */
  private setArmor(broken: number): void {
    this.armor.forEach((a, i) => a.forEach((m) => (m.visible = i >= broken)));
    this.scars.forEach((m, i) => (m.visible = i < broken));
  }

  /** Kampfbeginn: fresh = steigt aus der Tiefe auf und brüllt, sonst steht er einfach da. broken = schon verlorene Panzerstufen. */
  wake(fresh: boolean, broken = 0): void {
    this.prepare();
    this.resetPose();
    this.setArmor(broken);
    this.deadT = this.yawnT = -1;
    this.introT = fresh ? 0 : R.intro;
    this.root.visible = true;
  }

  /** Phasenwechsel: Arme breit, Gebrüll, Druckwelle. */
  roar(): void {
    this.roarT = 0;
    this.ringT = 0;
    this.shudder = 1;
  }

  /** Panzer einer Phase bricht: Platten fliegen ab, er taumelt, Licht schießt aus den Wunden. */
  breakArmor(stage: number): void {
    const a = this.armor[stage];
    if (!a || !a[0].visible) return;
    this.scars[stage].visible = true;
    a.forEach((m, i) => {
      const s = i ? 1 : -1;
      this.plates.push({ o: m, v: new THREE.Vector3(s * 26, 34 - stage * 10, 34), spin: new THREE.Vector3(1.6, s * 1.9, -s * 2.4) });
    });
    this.staggerT = 0;
    this.ringT = 0;
    this.hitGlow = 1.5;
    this.recoil = 1.4;
  }

  /** Weltlage des Auges (Ziel der Lichtspeere). */
  eye(out: THREE.Vector3): THREE.Vector3 {
    // Noch nicht gebaut (andere Welten)
    if (!this.core) return out.set(0, BOSS_EYE_Y, BASE_Z);
    this.core.getWorldPosition(out);
    out.z += 8;
    return out;
  }

  hide(): void {
    this.root.visible = false;
    this.deadT = -1;
    this.stopBeams();
  }

  /** Läuft gerade die Besiegt-Szene? */
  get dying(): boolean {
    return this.deadT >= 0 && this.deadT < R.explodeAt;
  }

  /** Kopf reagiert auf die Art des Konters: Klinge reißt ihn herum, Faust wirft ihn nach oben. side = Richtung. */
  jolt(kind: CastKind, side: number): void {
    const [x, y, r] = JOLT[kind];
    this.joltV.set(x * side, y, r * side);
  }

  hit(strong: boolean): void {
    this.hitGlow = 1;
    this.recoil = Math.min(1, this.recoil + (strong ? 1 : 0.4));
    if (strong) this.ringT = 0;
  }

  /** Letzter Treffer: Krämpfe, Licht bricht aus den Rissen, dann reißt es ihn auseinander. */
  die(): void {
    if (this.deadT >= 0) return;
    this.deadT = 0;
    this.hitGlow = 1;
    this.stopBeams();
    this.staggerT = this.roarT = -1;
  }

  /** Sekunden, bis die Attacke sichtbar losgeht (Einschlag, Zündung, Abwurf); NaN = keine Attacke des Endgegners. */
  private cue(o: Obstacle, speed: number): number {
    const O = TUNING.obstacles;
    const v = Math.max(1, speed);
    switch (o.type) {
      case 'riftwall': return o.maw ? (-o.z * O.waveFactor - O.mawFrom) / (v * O.waveFactor) : NaN;
      case 'claw': return (-o.z - O.clawRiseFrom) / v;
      case 'sweep': return (-o.z - O.sweepShowAt) / v;
      case 'long': return (-o.z - O.longRiseFrom) / v;
      case 'laser': return (-o.z - o.length / 2 - O.laserFireAt) / v;
      case 'cut': return (-o.z - O.cutFrom) / v;
      case 'meteor': return (-o.z - O.meteorFrom) / v;
      case 'wave': return (-o.z * O.waveFactor - O.waveFrom) / (v * O.waveFactor);
      default: return NaN;
    }
  }

  /** Attacken ankündigen: rechtzeitig ausholen oder zielen, damit der Schlag auf ihr Erscheinen fällt. */
  private watch(list: readonly Obstacle[], speed: number, rage: number): void {
    const O = TUNING.obstacles;
    const wind = R.windup * (1 - 0.25 * rage);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.struck || o.smashT >= 0) continue;
      const time = this.cue(o, speed);
      if (Number.isNaN(time)) continue;
      const eye = o.type === 'long' || o.type === 'laser' || o.type === 'cut';
      const lead = o.type === 'long' ? R.charge : o.type === 'laser' ? (O.laserAimAt - O.laserFireAt) / Math.max(1, speed) : o.type === 'cut' ? (O.cutAimAt - O.cutFrom) / Math.max(1, speed) : wind + R.slam;
      if (time > lead) continue;
      o.struck = true;
      if (time < -0.2) continue; // zu spät (Rundenbeginn)
      if (o.type === 'cut') this.startBeam(LANES[1], o);
      else if (eye) {
        for (let l = 0; l < 3; l++) if (o.lanes & (1 << l)) this.startBeam(LANES[l], o);
      } else if (o.maw) {
        for (const arm of this.arms) this.strike(arm, 'clap', time, arm.s * 7, O.mawFrom - 6);
      } else if (o.type === 'wave') {
        for (const arm of this.arms) this.strike(arm, 'wave', time, arm.s * 11, O.waveFrom);
      } else {
        let a = o.type === 'sweep' ? (o.gearLane === 0 ? 0 : 1) : (this.lastArm ^= 1);
        if (!free(this.arms[a])) a ^= 1;
        const arm = this.arms[a];
        if (!free(arm)) continue;
        if (o.type === 'meteor') this.strike(arm, 'throw', time, arm.s * 14, O.meteorFrom - 12);
        else this.strike(arm, 'slam', time, o.type === 'sweep' ? arm.s * (O.sweepPivot + 3) : arm.s * 3.5, o.type === 'claw' ? O.clawRiseFrom : O.sweepShowAt);
      }
    }
  }

  /** Arm holt aus und schlägt nach `time` Sekunden bei (x, dist m vor dem Board) zu. */
  private strike(arm: Arm, move: ArmMove, time: number, x: number, dist: number): void {
    arm.mode = 'windup';
    arm.move = move;
    arm.t = 0;
    arm.wind = Math.max(0.12, time - R.slam);
    arm.from.copy(arm.pos);
    arm.aim.set(x, move === 'throw' ? 36 : move === 'clap' ? BOSS_EYE_Y - 8 : R.slamY, -dist - BASE_Z);
  }

  private readonly beamObs: (Obstacle | null)[] = Array.from({ length: BEAMS }, () => null);

  private startBeam(x: number, o: Obstacle): void {
    const i = this.beamT.indexOf(-1);
    if (i < 0) return;
    this.beamT[i] = 0;
    this.beamLit[i] = false;
    this.beamLane[i] = x;
    this.beamObs[i] = o;
    this.events.aims++;
  }

  /** Strahlen führen: erst dünn zielen, dann brennen – auf der Spur mit dem Feuer mit, quer über die Straße oder hinter der Kristallwand her. */
  private updateBeams(dt: number): void {
    const O = TUNING.obstacles;
    let on = 0;
    for (let i = 0; i < BEAMS; i++) {
      const b = this.beams[i];
      const o = this.beamObs[i];
      if (this.beamT[i] < 0 || !o) continue;
      const u = (b.material as THREE.ShaderMaterial).uniforms;
      const was = this.beamT[i];
      this.beamT[i] += dt;
      const B = u.uB.value as THREE.Vector3;
      const front = o.z + o.length / 2;
      let burning: boolean;
      let end: boolean;
      let x = this.beamLane[i];
      let z: number;
      let wide = 3.4;
      if (o.type === 'laser') {
        burning = front > -O.laserFireAt;
        end = o.z - o.length / 2 > -0.5;
        // Fährt mit dem Feuer bis zum Board und brennt dort, solange die Spur glüht
        z = Math.min(front, 0.4);
        wide = 1.05;
      } else if (o.type === 'cut') {
        burning = -o.z < O.cutFrom;
        end = -o.z < O.cutTo;
        const k = clamp01((O.cutFrom + o.z) / (O.cutFrom - O.cutTo));
        x = (o.gearLane === 0 ? -1 : 1) * 3.7 * (1 - 2 * k);
        z = o.z;
        wide = 1.6;
      } else {
        const fire = clamp01((O.longRiseFrom + o.z) / (O.longRiseFrom - O.longRiseTo));
        burning = o.z > -O.longRiseFrom;
        end = o.type !== 'long' || o.z > -O.longRiseTo;
        z = burning ? o.z + O.longLength * (0.5 - fire) : -O.longRiseFrom;
      }
      if (burning && !this.beamLit[i]) {
        this.beamLit[i] = true;
        this.events.beams++;
      }
      if (end || o.smashT >= 0) {
        u.uK.value = Math.max(0, u.uK.value - dt * 5);
        if (u.uK.value <= 0) {
          this.beamT[i] = -1;
          this.beamObs[i] = null;
          b.visible = false;
          continue;
        }
      } else {
        u.uK.value = burning ? 1 : 0.25 * Math.min(1, was * 6);
        B.set(x, 0.2, z);
      }
      b.visible = true;
      on = Math.max(on, u.uK.value as number);
      (u.uW.value as THREE.Vector2).set(burning ? 6 : 1.1, burning ? wide : Math.min(0.8, wide * 0.5));
      this.core.getWorldPosition(u.uA.value as THREE.Vector3).z += 5;
    }
    this.charge += (on - this.charge) * (1 - Math.exp(-14 * dt));
  }

  /** Arm-Pose: Ausholen → Schlag → Halten → zurück; sonst schwebt die Hand am Straßenrand und trommelt im Beat. */
  private updateArm(a: Arm, dt: number, beat: number, rage: number, wide: number): void {
    a.t += dt;
    const bt = beat * 0.5 + (a.s > 0 ? 0.5 : 0);
    const tap = Math.exp(-4 * (bt % 1));
    const v = this.v.set(
      a.s * (R.rest[0] + Math.sin(beat * 0.39 + a.s) * 2 + wide * 16),
      R.rest[1] + Math.sin(beat * 0.785 + a.s * 1.3) * 2.4 - tap * 2.5 + wide * 26,
      R.rest[2] + Math.cos(beat * 0.52 + a.s) * 3 - wide * 12,
    );
    let curl = 0.25 + tap * 0.35 - wide * 0.5;
    if (a.mode === 'windup') {
      const t = clamp01(a.t / a.wind);
      const k = 1 - (1 - t) * (1 - t);
      // Hoch hinaus, Klauen gespreizt
      // Klatschen: Arme weit auseinander statt nach oben
      if (a.move === 'clap') this.w.set(a.s * 52, BOSS_EYE_Y + 6, a.aim.z - 4);
      else this.w.set(a.aim.x + a.s * R.raise[0], R.raise[1] + (a.move === 'wave' ? 8 : 0), a.aim.z - (a.move === 'throw' ? 46 : 16));
      a.pos.lerpVectors(a.from, this.w, k);
      a.curl += (-0.45 - a.curl) * (1 - Math.exp(-14 * dt));
      if (t >= 1) {
        a.mode = 'slam';
        a.t = 0;
        a.from.copy(a.pos);
      }
      return;
    }
    if (a.mode === 'slam') {
      const t = clamp01(a.t / R.slam);
      a.pos.lerpVectors(a.from, a.aim, t * t);
      a.curl = -0.45 + 1.0 * t;
      if (t >= 1) {
        a.mode = 'hold';
        a.t = 0;
        if (a.move === 'throw') {
          this.events.throws++;
          return;
        }
        if (a.move === 'clap') {
          if (a.s > 0) {
            this.events.claps++;
            this.ringT = 0;
            this.shudder = 1;
          }
          return;
        }
        // Bei der Schockwelle meldet nur die rechte Hand
        if (a.move === 'slam') this.events.slams++;
        else if (a.s > 0) this.events.waves++;
        this.shudder = 1;
        this.impactT = 0;
        this.impact.position.set(a.move === 'wave' ? 0 : a.aim.x, 2.5, a.aim.z + 4);
      }
      return;
    }
    if (a.mode === 'hold') {
      // Krallt sich fest: kurzes Nachzittern
      a.pos.copy(a.aim);
      a.pos.y += Math.sin(a.t * 40) * 1.2 * Math.max(0, 1 - a.t * 6);
      a.curl = a.move === 'throw' ? -0.5 : 0.55;
      if (a.t > (a.move === 'throw' ? R.hold * 0.5 : R.hold)) {
        a.mode = 'back';
        a.t = 0;
      }
      return;
    }
    if (a.mode === 'back' && a.t > R.back) a.mode = 'idle';
    const rate = 1 - Math.exp(-(a.mode === 'back' ? 5 : 4 + rage * 3) * dt);
    a.pos.lerp(v, rate);
    curl += (rage * 0.25 * Math.sin(this.time * 22 + a.s)) * 0.3;
    a.curl += (curl - a.curl) * (1 - Math.exp(-16 * dt));
  }

  /** Glieder zwischen Schulter, Ellbogen und Hand spannen. */
  private poseArm(a: Arm): void {
    const sh = this.w.set(a.s * R.shoulder[0], R.shoulder[1], R.shoulder[2]);
    sh.applyMatrix4(this.head.matrix);
    const d = sh.distanceTo(a.pos);
    // Ellbogen knickt nach außen und oben – je gestreckter der Arm, desto flacher
    const bow = Math.max(8, R.elbow * (1 - (d / (BOSS_BONE * 2.6)) * 0.6));
    const e = this.e.addVectors(sh, a.pos).multiplyScalar(0.5);
    e.x += a.s * bow;
    e.y += bow * 0.55;
    this.bone(a.upper, sh, e);
    this.bone(a.fore, e, a.pos);
    a.hand.position.copy(a.pos);
    // Hand zeigt nach vorn, im Ausholen nach oben
    const up = clamp01((a.pos.y - R.rest[1]) / (R.raise[1] - R.rest[1]));
    a.hand.rotation.set(0.35 - up * 1.0, -a.s * 0.42 * (1 - up * 0.6), 0);
    a.fingers.rotation.x = a.curl;
  }

  private bone(m: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): void {
    m.position.copy(from);
    this.v.subVectors(to, from);
    const len = this.v.length();
    // +z auf die Richtung drehen, Dornen bleiben oben
    this.m4.lookAt(this.v, ORIGIN, UP);
    m.quaternion.setFromRotationMatrix(this.m4);
    m.scale.set(1, 1, len / BOSS_BONE);
  }

  /** Attacken, auf die gerade gezielt wird – für Tests. */
  get armModes(): readonly string[] {
    return this.arms.map((a) => a.mode);
  }

  /** fury 0..1 = Wut (Farbe, Flammen, Zittern, Tempo); brink = am Boden, wartet auf den letzten Schlag. */
  update(dt: number, beat: number, list: readonly Obstacle[], speed: number, alive: boolean, fury: number, playerX: number, brink = false): void {
    if (!this.root.visible) return;
    this.time += dt;
    this.recoil *= Math.exp(-4 * dt);
    this.hitGlow = Math.max(0, this.hitGlow - dt * 3.2);
    this.shudder = Math.max(0, this.shudder - dt * 3);
    const rage = alive ? fury : 0;
    const auraK = (this.aura.material as THREE.ShaderMaterial).uniforms.uK;
    this.updatePlates(dt);
    if (this.deadT >= 0) {
      auraK.value = Math.max(0, auraK.value - dt * 0.8);
      this.aura.visible = auraK.value > 0.02;
      this.updateDeath(dt, beat);
      this.view();
      return;
    }
    let rise = 1;
    let wide = 0;
    if (this.introT < R.intro) {
      this.introT += dt;
      const t = clamp01(this.introT / R.intro);
      rise = 1 - Math.pow(1 - t, 3);
      // Arme breit, Gebrüll
      wide = smooth(clamp01(t / 0.35)) * (1 - smooth(clamp01((t - 0.72) / 0.28)));
    } else if (alive) this.watch(list, speed, rage);
    let roar = 0;
    if (this.roarT >= 0) {
      this.roarT += dt;
      const t = clamp01(this.roarT / R.roar);
      roar = smooth(clamp01(t / 0.18)) * (1 - smooth(clamp01((t - 0.75) / 0.25)));
      wide = Math.max(wide, roar);
      if (t >= 1) this.roarT = -1;
    }
    // Panzerbruch: Kopf fliegt zurück, er taumelt
    let stagger = 0;
    if (this.staggerT >= 0) {
      this.staggerT += dt;
      const t = clamp01(this.staggerT / R.stagger);
      stagger = Math.pow(1 - t, 1.5);
      wide = Math.max(wide, stagger * 0.8);
      if (t >= 1) this.staggerT = -1;
    }
    const h = this.head;
    const hit = Math.exp(-3.5 * (beat % 1));
    const low = brink && alive ? 1 : 0;
    this.kneel += (low - this.kneel) * (1 - Math.exp(-3 * dt));
    const shake = this.shudder * 0.6 + rage * 0.45 + this.hitGlow + roar * 1.2 + stagger * 1.6 + this.kneel * 0.7;
    h.position.set(
      Math.sin(beat * 0.393) * (2.5 + rage * 2) + Math.sin(this.time * 70) * shake,
      (rise - 1) * R.sink + Math.sin(beat * 0.785) * 1.4 - hit * (0.8 + rage * 1.2) + Math.cos(this.time * 61) * roar * 0.8 + roar * 5 - this.kneel * 8,
      -this.recoil * 12 + roar * 10 - stagger * 14 + rage * 5,
    );
    h.rotation.set(-this.recoil * 0.22 + this.charge * 0.08 - roar * 0.12 - stagger * 0.25 + this.kneel * 0.14, playerX * 0.045, Math.sin(beat * 0.393 + 0.8) * 0.035 + this.recoil * 0.08 * Math.sin(this.time * 30) + stagger * 0.2 * Math.sin(this.time * 7) + this.kneel * 0.1 * Math.sin(this.time * 3));
    this.joltV.multiplyScalar(Math.exp(-4.5 * dt));
    h.position.x += this.joltV.x;
    h.position.y += this.joltV.y;
    h.rotation.z += this.joltV.z;
    h.rotation.x -= this.joltV.y * 0.018;
    h.scale.setScalar(1 + rage * R.grow);
    h.updateMatrix();
    for (const a of this.arms) {
      this.updateArm(a, dt, beat, rage, wide);
      if (rise < 1) a.pos.y = Math.min(a.pos.y, a.pos.y + (rise - 1) * 20);
      this.poseArm(a);
    }
    let sleepy = 0;
    if (this.yawnT >= 0) {
      this.yawnT += dt;
      const t = this.yawnT / TUNING.eggs.yawnTime;
      sleepy = smooth(clamp01(t / 0.35)) * (1 - smooth(clamp01((t - 0.75) / 0.25)));
      h.rotation.x -= sleepy * 0.2;
      h.rotation.z += sleepy * 0.16;
      h.position.y += sleepy * 3;
      h.updateMatrix();
      if (t >= 1) this.yawnT = -1;
    }
    this.updateBeams(dt);
    this.updateImpact(dt, speed);
    this.updateRing(dt);
    this.core.scale.setScalar(1 + this.charge * 0.1 + rage * 0.06 + this.kneel * 0.1 * Math.sin(this.time * 24));
    this.core.scale.y *= 1 - sleepy * 0.88;
    auraK.value += (clamp01((rage - 0.18) / 0.72) + roar * 0.35 - auraK.value) * (1 - Math.exp(-3 * dt));
    this.aura.visible = auraK.value > 0.03;
    // Weißes Aufblitzen beim Treffer, Rot in der Wut – im Beat glüht er auf
    const g = this.hitGlow * 1.6;
    const throb = rage * 0.22 * hit;
    this.tint.setRGB(1 + g + rage * 0.75 + throb, Math.max(0.2, 1 + g - rage * 0.62), Math.max(0.2, 1 + g - rage * 0.55));
    this.headMat.color.copy(this.tint);
    // Arme heller als die Kulisse, damit sie sich vom Gewimmel abheben
    const b = R.armLight + g * 0.6;
    this.armMat.color.setRGB(b + rage * 0.6 + throb, Math.max(0.3, b - rage * 0.75), Math.max(0.3, b - rage * 0.65));
    this.view();
  }

  private kneel = 0;
  /** Gähnen (Easter Egg): Zeit, −1 = wach. */
  private yawnT = -1;

  yawn(): void {
    if (this.deadT < 0 && this.introT >= R.intro) this.yawnT = 0;
  }


  /** Druckwelle um das Auge (Treffer, Panzerbruch, Gebrüll). */
  private updateRing(dt: number): void {
    if (this.ringT < 0) return;
    this.ringT += dt;
    const t = this.ringT / 0.6;
    this.ring.visible = t < 1;
    if (t >= 1) this.ringT = -1;
    this.ring.scale.setScalar(12 + 70 * (1 - (1 - t) * (1 - t)));
    (this.ring.material as THREE.ShaderMaterial).uniforms.uK.value = Math.max(0, 1 - t) * 1.6;
  }

  private updatePlates(dt: number): void {
    for (let i = this.plates.length - 1; i >= 0; i--) {
      const l = this.plates[i];
      l.v.y -= R.gravity * 1.6 * dt;
      l.o.position.addScaledVector(l.v, dt);
      l.o.rotation.x += l.spin.x * dt;
      l.o.rotation.z += l.spin.z * dt;
      if (l.o.position.y < -90) {
        l.o.visible = false;
        this.plates.splice(i, 1);
      }
    }
  }

  private updateImpact(dt: number, speed: number): void {
    if (this.impactT < 0) return;
    this.impactT += dt;
    const t = this.impactT / 0.55;
    this.impact.visible = t < 1;
    if (t >= 1) this.impactT = -1;
    this.impact.position.z += speed * dt;
    this.impact.scale.setScalar(4 + 30 * (1 - (1 - t) * (1 - t)));
    (this.impact.material as THREE.ShaderMaterial).uniforms.uK.value = (1 - t) * 2;
  }

  private updateDeath(dt: number, beat: number): void {
    const before = this.deadT;
    this.deadT += dt;
    const t = this.deadT;
    const h = this.head;
    if (t < R.explodeAt) {
      const k = t / R.explodeAt;
      // Krämpfe: Kopf schüttelt sich, Arme werfen sich hoch, das Auge bläht sich auf
      const q = 1 + k * 3;
      h.position.set(Math.sin(this.time * 55) * q, Math.sin(this.time * 43) * q * 0.7 + k * 6, -this.recoil * 10);
      h.rotation.set(-0.12 - k * 0.12, Math.sin(this.time * 9) * 0.12, Math.sin(this.time * 13) * 0.1 * (0.5 + k));
      h.updateMatrix();
      for (const a of this.arms) {
        this.v.set(a.s * (46 + Math.sin(this.time * 11 + a.s) * 6), 46 + Math.cos(this.time * 13 + a.s) * 8, 50);
        a.pos.lerp(this.v, 1 - Math.exp(-5 * dt));
        a.curl = -0.5 + Math.sin(this.time * 34 + a.s) * 0.35;
        this.poseArm(a);
      }
      this.core.scale.setScalar(1 + k * 0.55 + Math.sin(this.time * 38) * 0.08);
      // Maske reißt in der Mitte auf
      this.mask[0].position.x = -k * k * 7;
      this.mask[1].position.x = k * k * 7;
      this.mask[0].rotation.z = k * k * 0.07;
      this.mask[1].rotation.z = -k * k * 0.07;
      this.rays.visible = true;
      this.rays.scale.setScalar(30 + k * 110);
      this.rays.rotation.z += dt * 0.7;
      (this.rays.material as THREE.ShaderMaterial).uniforms.uK.value = (0.35 + k * 1.1) * (0.8 + 0.2 * Math.sin(this.time * 40));
      const g = 0.4 + k * 1.2 + 0.5 * Math.max(0, Math.sin(this.time * 26));
      this.headMat.color.setRGB(1 + g, 1 + g * 0.8, 1 + g * 0.8);
      this.armMat.color.setRGB(1 + g * 0.5, 1 + g * 0.35, 1 + g * 0.35);
      return;
    }
    if (before < R.explodeAt) this.explode();
    const f = t - R.explodeAt;
    h.scale.setScalar(1);
    if (f > R.fall) {
      this.root.visible = false;
      return;
    }
    // Trümmer fliegen auseinander und versinken
    for (const l of this.loose) {
      l.v.y -= R.gravity * dt;
      l.o.position.addScaledVector(l.v, dt);
      l.o.rotation.x += l.spin.x * dt;
      l.o.rotation.y += l.spin.y * dt;
      l.o.rotation.z += l.spin.z * dt;
    }
    this.crown.scale.setScalar(1 + f * 1.6);
    this.crown.rotation.z += dt * 2.5;
    this.crown.visible = f < 0.9;
    // Auge implodiert
    this.core.scale.setScalar(Math.max(0.001, 1.6 * (1 - clamp01(f / 0.35))));
    this.core.visible = f < 0.35;
    const cool = Math.exp(-2.2 * f);
    this.headMat.color.setRGB(0.55 + 2.2 * cool, 0.5 + 1.6 * cool, 0.55 + 1.6 * cool);
    this.armMat.color.setRGB(0.6 + 1.6 * cool, 0.55 + 1.1 * cool, 0.6 + 1.1 * cool);
    const rk = Math.max(0, 1 - f / 0.7);
    this.rays.visible = rk > 0;
    this.rays.scale.setScalar(140 + f * 160);
    this.rays.rotation.z += dt * 0.5;
    (this.rays.material as THREE.ShaderMaterial).uniforms.uK.value = rk * rk * 2;
    const ok = Math.max(0, 1 - f / 1.5);
    this.ring.visible = ok > 0;
    this.ring.scale.setScalar(10 + 190 * (1 - Math.pow(1 - clamp01(f / 1.5), 3)));
    (this.ring.material as THREE.ShaderMaterial).uniforms.uK.value = ok * 1.6;
    this.updateBits(dt, f, beat);
  }

  private explode(): void {
    this.events.exploded = true;
    // Teile lösen sich: Lage in Weltachsen übernehmen
    const drop = (o: THREE.Object3D, vx: number, vy: number, vz: number, sx: number, sy: number, sz: number): void => {
      this.loose.push({ o, v: new THREE.Vector3(vx, vy, vz), spin: new THREE.Vector3(sx, sy, sz) });
    };
    drop(this.mask[0], -15, 24, 10, 0.12, -0.3, 0.34);
    drop(this.mask[1], 16, 28, 8, -0.1, 0.35, -0.42);
    for (const a of this.arms) {
      drop(a.upper, a.s * 14, 10, 0, 0.5, a.s * 0.3, 0);
      drop(a.fore, a.s * 24, 22, 10, -0.9, a.s * 0.5, 0);
      drop(a.hand, a.s * 30, 30, 16, 1.4, a.s * 0.8, a.s * 1.1);
    }
    this.bits.visible = true;
    for (let i = 0; i < R.bits; i++) {
      const a = i * 2.4;
      const sp = 26 + ((i * 37) % 50);
      this.bitV.set([0, BOSS_EYE_Y, 6, Math.cos(a) * sp, Math.sin(a) * sp * 0.8 + 18, 10 + ((i * 13) % 40), 0.7 + ((i * 7) % 10) * 0.22], i * 7);
    }
  }

  private updateBits(dt: number, f: number, _beat: number): void {
    const b = this.bitV;
    const k = Math.max(0, 1 - f / R.fall);
    for (let i = 0; i < R.bits; i++) {
      const o = i * 7;
      b[o + 4] -= R.gravity * 1.2 * dt;
      for (let c = 0; c < 3; c++) b[o + c] += b[o + 3 + c] * dt;
      const s = b[o + 6] * (0.4 + 0.6 * k);
      this.q.setFromAxisAngle(AXES[i % 3], f * (3 + (i % 5)));
      this.m4.compose(this.v.set(b[o], b[o + 1], b[o + 2]), this.q, this.e.set(s, s * 1.8, s));
      this.bits.setMatrixAt(i, this.m4);
    }
    this.bits.instanceMatrix.needsUpdate = true;
  }

  /** Nur die sichtbare Dimension zeichnen. */
  private view(): void {
    const d = visibleDim();
    for (const x of this.meshes) x.m.geometry = skinView(x.g, d, x.m.material === this.headMat);
  }
}

/** Seitlich, hoch, Kippen. */
const JOLT: Record<CastKind, readonly [number, number, number]> = { spear: [0, 1, 0], blade: [-9, 0, 0.3], swarm: [3, 2, 0.12], fist: [2, 17, -0.2], beam: [0, 6, 0] };
const free = (a: Arm): boolean => a.mode === 'idle' || a.mode === 'back' || a.mode === 'hold';
const UP = new THREE.Vector3(0, 1, 0);
const ORIGIN = new THREE.Vector3(0, 0, 0);
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0.6, 0.8, 0), new THREE.Vector3(0, 0.6, 0.8)] as const;
