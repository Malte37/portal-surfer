// Der Endgegner als bewegliche Figur: Kopf aus zwei Maskenhälften, Auge und zwei Riesenarme.
// Die Arme greifen links und rechts nach vorn, holen aus und schlagen genau dort ein, wo das nächste Hindernis aus der Straße bricht;
// lange Hindernisse brennt er mit dem Auge in die Straße. Reine Optik – getroffen wird man nur von den Hindernissen selbst.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { BEND_GLSL, bendUniforms } from '../render/bend';
import { visibleDim } from '../render/materials';
import { skinMaterial, skinView } from '../render/skin';
import type { Obstacle } from './ObstacleField';
import { BOSS_BONE, BOSS_EYE_Y, buildBossParts } from './worlds/nexusArt';

const R = TUNING.boss.rig;
const BASE_Z = -TUNING.world.viewDistance - 8;
const LANES = TUNING.lanes.x;
const smooth = (t: number): number => t * t * (3 - 2 * t);
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

/** Was im Bild passiert ist (Kamera, Ton, Anzeige) – das Spiel holt es ab. */
export interface RigEvents {
  slams: number;
  beams: number;
  /** Beim Besiegen: die große Explosion. */
  exploded: boolean;
}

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
  readonly events: RigEvents = { slams: 0, beams: 0, exploded: false };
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
  private loose: Loose[] = [];
  private lastArm = 0;
  private time = 0;
  private recoil = 0;
  private hitGlow = 0;
  private charge = 0;
  private shudder = 0;
  private readonly beamT: number[] = [-1, -1];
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
    for (let i = 0; i < 2; i++) {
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
      for (const s of [-1, 1] as const) {
        const hand = new THREE.Group();
        this.root.add(hand);
        this.arms.push({
          s, hand,
          upper: mk(k.upper, this.armMat, this.root, 4), fore: mk(k.fore, this.armMat, this.root, 4),
          palm: mk(k.palm, this.armMat, hand, 4), fingers: mk(k.fingers, this.armMat, hand, 4),
          pos: new THREE.Vector3(), from: new THREE.Vector3(), aim: new THREE.Vector3(), mode: 'idle', t: 0, wind: 0.5, curl: 0.3,
        });
      }
      this.resetPose();
    }
    const skins = [...new Set(this.meshes.map((x) => x.g))];
    return { skins, mats: [this.headMat, this.armMat], extra: [...this.beams, this.rays, this.ring, this.impact, this.bits] };
  }

  private resetPose(): void {
    this.head.position.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    for (const o of [...this.mask, this.crown, this.core]) {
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
    this.loose.length = 0;
    this.rays.visible = this.ring.visible = this.bits.visible = this.impact.visible = false;
    this.impactT = -1;
    for (let i = 0; i < 2; i++) {
      this.beamT[i] = -1;
      this.beams[i].visible = false;
    }
  }

  /** Rundenbeginn: fresh = steigt aus der Tiefe auf und brüllt, sonst steht er einfach da. */
  wake(fresh: boolean): void {
    this.prepare();
    this.resetPose();
    this.deadT = -1;
    this.introT = fresh ? 0 : R.intro;
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
    this.deadT = -1;
    for (const b of this.beams) b.visible = false;
  }

  /** Läuft gerade die Besiegt-Szene? */
  get dying(): boolean {
    return this.deadT >= 0 && this.deadT < R.explodeAt;
  }

  hit(strong: boolean): void {
    this.hitGlow = 1;
    this.recoil = Math.min(1, this.recoil + (strong ? 1 : 0.4));
  }

  /** Letzter Treffer: Krämpfe, Licht bricht aus den Rissen, dann reißt es ihn auseinander. */
  die(): void {
    if (this.deadT >= 0) return;
    this.deadT = 0;
    this.hitGlow = 1;
    for (const b of this.beams) b.visible = false;
    this.beamT[0] = this.beamT[1] = -1;
  }

  /** Hindernisse des Endgegners ankündigen: rechtzeitig ausholen, damit der Einschlag auf ihr Erscheinen fällt. */
  private watch(list: readonly Obstacle[], speed: number, rage: number): void {
    const wind = R.windup * (1 - 0.25 * rage);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.struck || (o.type !== 'claw' && o.type !== 'sweep' && o.type !== 'long')) continue;
      const O = TUNING.obstacles;
      const at = o.type === 'claw' ? O.clawRiseFrom : o.type === 'sweep' ? O.sweepShowAt : O.longRiseFrom;
      const time = (-o.z - at) / Math.max(1, speed);
      if (time > (o.type === 'long' ? R.charge : wind + R.slam)) continue;
      o.struck = true;
      if (time < -0.2) continue; // zu spät (Rundenbeginn)
      if (o.type === 'long') {
        let n = 0;
        for (let l = 0; l < 3 && n < 2; l++) if (o.lanes & (1 << l)) this.startBeam(n++, LANES[l], o);
        continue;
      }
      let a = o.type === 'sweep' ? (o.gearLane === 0 ? 0 : 1) : (this.lastArm ^= 1);
      if (this.arms[a].mode !== 'idle' && this.arms[a].mode !== 'back') a ^= 1;
      const arm = this.arms[a];
      if (arm.mode !== 'idle' && arm.mode !== 'back') continue;
      arm.mode = 'windup';
      arm.t = 0;
      arm.wind = Math.max(0.12, time - R.slam);
      arm.from.copy(arm.pos);
      arm.aim.set(o.type === 'sweep' ? arm.s * (O.sweepPivot + 3) : arm.s * 3.5, R.slamY, -at - BASE_Z);
    }
  }

  private readonly beamObs: (Obstacle | null)[] = [null, null];

  private startBeam(i: number, x: number, o: Obstacle): void {
    this.beamT[i] = 0;
    this.beamObs[i] = o;
    const u = (this.beams[i].material as THREE.ShaderMaterial).uniforms;
    (u.uB.value as THREE.Vector3).set(x, 0, -TUNING.obstacles.longRiseFrom);
  }

  private updateBeams(dt: number): void {
    const O = TUNING.obstacles;
    let on = 0;
    for (let i = 0; i < 2; i++) {
      const b = this.beams[i];
      const o = this.beamObs[i];
      if (this.beamT[i] < 0 || !o) continue;
      const was = this.beamT[i];
      this.beamT[i] += dt;
      const u = (b.material as THREE.ShaderMaterial).uniforms;
      // Erst dünner Zielstrahl, dann brennt er hinter dem Hindernis die Spur entlang
      const fire = clamp01((o.z + O.longRiseFrom) / (O.longRiseTo - O.longRiseFrom) * -1);
      const burning = o.z > -O.longRiseFrom;
      if (burning && u.uK.value < 0.6) {
        this.events.beams++;
      }
      const end = o.type !== 'long' || o.z > -O.longRiseTo;
      if (end) {
        u.uK.value = Math.max(0, u.uK.value - dt * 5);
        if (u.uK.value <= 0) {
          this.beamT[i] = -1;
          this.beamObs[i] = null;
          b.visible = false;
          continue;
        }
      } else u.uK.value = burning ? 1 : 0.25 * Math.min(1, was * 6);
      b.visible = true;
      on = Math.max(on, u.uK.value as number);
      (u.uW.value as THREE.Vector2).set(burning ? 6 : 1.1, burning ? 3.4 : 0.8);
      this.core.getWorldPosition(u.uA.value as THREE.Vector3).z += 5;
      const B = u.uB.value as THREE.Vector3;
      B.y = 0.2;
      B.z = burning ? o.z + O.longLength * (0.5 - fire) : -O.longRiseFrom;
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
      this.w.set(a.aim.x + a.s * R.raise[0], R.raise[1], a.aim.z - 16);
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
        this.events.slams++;
        this.shudder = 1;
        this.impactT = 0;
        this.impact.position.set(a.aim.x, 2.5, a.aim.z + 4);
      }
      return;
    }
    if (a.mode === 'hold') {
      // Krallt sich fest: kurzes Nachzittern
      a.pos.copy(a.aim);
      a.pos.y += Math.sin(a.t * 40) * 1.2 * Math.max(0, 1 - a.t * 6);
      a.curl = 0.55;
      if (a.t > R.hold) {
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

  update(dt: number, beat: number, list: readonly Obstacle[], speed: number, alive: boolean, hp: number, playerX: number): void {
    if (!this.root.visible) return;
    this.time += dt;
    this.recoil *= Math.exp(-4 * dt);
    this.hitGlow = Math.max(0, this.hitGlow - dt * 3.2);
    this.shudder = Math.max(0, this.shudder - dt * 3);
    const rage = alive ? clamp01((R.rageAt - hp) / 0.12) : 0;
    if (this.deadT >= 0) {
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
    const h = this.head;
    const hit = Math.exp(-3.5 * (beat % 1));
    h.position.set(Math.sin(beat * 0.393) * 2.5 + Math.sin(this.time * 70) * (this.shudder * 0.6 + rage * 0.3 + this.hitGlow), (rise - 1) * R.sink + Math.sin(beat * 0.785) * 1.4 - hit * 0.8, -this.recoil * 12);
    h.rotation.set(-this.recoil * 0.22 + this.charge * 0.08, playerX * 0.045, Math.sin(beat * 0.393 + 0.8) * 0.035 + this.recoil * 0.08 * Math.sin(this.time * 30));
    h.updateMatrix();
    for (const a of this.arms) {
      this.updateArm(a, dt, beat, rage, wide);
      if (rise < 1) a.pos.y = Math.min(a.pos.y, a.pos.y + (rise - 1) * 20);
      this.poseArm(a);
    }
    this.updateBeams(dt);
    this.updateImpact(dt, speed);
    this.core.scale.setScalar(1 + this.charge * 0.1);
    // Weißes Aufblitzen beim Treffer, Rot in der Wut
    const g = this.hitGlow * 1.6;
    this.tint.setRGB(1 + g + rage * 0.45, 1 + g - rage * 0.45, 1 + g - rage * 0.35);
    this.headMat.color.copy(this.tint);
    // Arme heller als die Kulisse, damit sie sich vom Gewimmel abheben
    const b = R.armLight + g * 0.6;
    this.armMat.color.setRGB(b + rage * 0.35, b - rage * 0.3, b - rage * 0.25);
    this.view();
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

const UP = new THREE.Vector3(0, 1, 0);
const ORIGIN = new THREE.Vector3(0, 0, 0);
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0.6, 0.8, 0), new THREE.Vector3(0, 0.6, 0.8)] as const;
