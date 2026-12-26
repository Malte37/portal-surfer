// Konterangriffe: Energie sammelt sich in der Hand der Figur, beim Loslassen fliegt der Angriff zum Endgegner. Fünf Arten mit eigener Form,
// Bahn und eigenem Einschlag. Nur Optik und Zeitplan – den Schaden holt sich das Spiel aus `impacts`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TUNING } from '../config/tuning';
import type { CastKind } from '../player/PlayerModel';
import { BEND_GLSL, bendUniforms } from '../render/bend';

const CAST = TUNING.strike.cast;
const SWARM = 7;
const SPARKS = 56;
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);

interface Shot {
  kind: CastKind;
  /** < 0 = sammelt noch in der Hand (Sekunden bis zum Loslassen), danach Flugzeit 0..1. */
  wait: number;
  t: number;
  on: boolean;
  damage: number;
  size: number;
  side: number;
  hitDone: boolean;
  /** Schwarm: so viele sind schon eingeschlagen. */
  landed: number;
  readonly from: THREE.Vector3;
  mesh: THREE.Mesh | null;
}

export interface Impact {
  kind: CastKind;
  damage: number;
  side: number;
}

const GLOW = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, fog: false } as const;

const HEAD = /* glsl */ `
  uniform float uTime; uniform float uGold; uniform float uK; varying vec3 vP; varying vec3 vN;
  const vec3 OR = vec3(1.0, 0.17, 0.01); const vec3 CY = vec3(0.0, 0.42, 1.0); const vec3 GO = vec3(1.0, 0.5, 0.03);
  vec3 duo(float k) { return mix(mix(OR, CY, clamp(k, 0.0, 1.0)), GO, uGold * 0.8); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

/** Baut ein Geometrie-Teil mit aP = frei belegte Werte für den Shader. */
function part(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => [number, number, number]): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  if (!n.attributes.normal) n.computeVertexNormals();
  const p = n.attributes.position;
  const a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) a.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
  n.setAttribute('aP', new THREE.BufferAttribute(a, 3));
  return n;
}

function tris(pos: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Speer entlang +z (0 = Ende, 1 = Spitze): gekreuzte Klingen, zwei Bänder winden sich darum. aP = [quer, längs, 0 Klinge / 1 Band / 2 Spitze]. */
function spearGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) parts.push(part(tris([0, 0, 0, 0.42, 0, 0.86, 0, 0, 1, 0, 0, 0, 0, 0, 1, -0.42, 0, 0.86]), (x, _y, z) => [Math.abs(x) / 0.42, z, 0]).rotateZ((i * Math.PI) / 4));
  parts.push(part(new THREE.OctahedronGeometry(0.42).scale(0.8, 0.8, 0.42).translate(0, 0, 0.9), (_x, _y, z) => [0, z, 2]));
  const N = 30;
  for (const off of [0, Math.PI]) {
    const pos: number[] = [];
    const at = (i: number, r: number): number[] => {
      const u = i / N;
      const a = off + u * Math.PI * 6;
      const k = r * (0.35 + 0.65 * Math.sin(u * Math.PI));
      return [Math.cos(a) * k, Math.sin(a) * k, 0.05 + u * 0.85];
    };
    for (let i = 0; i < N; i++) pos.push(...at(i, 0.72), ...at(i + 1, 0.72), ...at(i + 1, 1), ...at(i, 0.72), ...at(i + 1, 1), ...at(i, 1));
    parts.push(part(tris(pos), (_x, _y, z) => [off ? 1 : 0, z, 1]));
  }
  return mergeGeometries(parts)!;
}

/** Sichel in der x/y-Ebene, dahinter zwei Nachbilder. aP = [Winkel −1..1, innen→außen, Nachbild]. */
function bladeGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const N = 26;
  for (let e = 0; e < 3; e++) {
    const pos: number[] = [];
    const val: number[] = [];
    const at = (i: number, out: boolean): void => {
      const u = (i / N) * 2 - 1;
      const a = Math.PI / 2 + u * 1.75;
      const thick = 0.42 * (1 - u * u) ** 0.8;
      const r = out ? 1 : 1 - thick;
      pos.push(Math.cos(a) * r, Math.sin(a) * r - 0.35 - e * 0.16, e * 0.12);
      val.push(u, out ? 1 : 0, e);
    };
    for (let i = 0; i < N; i++) for (const [j, o] of [[i, false], [i + 1, false], [i + 1, true], [i, false], [i + 1, true], [i, true]] as const) at(j, o);
    const g = tris(pos);
    g.setAttribute('aP', new THREE.Float32BufferAttribute(val, 3));
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

/** Komet entlang +z: heller Kopf, langer Schweif. aP = [quer, längs, Kopf]. */
function cometGeo(): THREE.BufferGeometry {
  const parts = [0, 1, 2].map((i) => part(tris([0, 0, 0, 0.5, 0, 0.88, 0, 0, 1, 0, 0, 0, 0, 0, 1, -0.5, 0, 0.88]), (x, _y, z) => [Math.abs(x) * 2, z, 0]).rotateZ((i * Math.PI) / 3));
  parts.push(part(new THREE.OctahedronGeometry(0.4).scale(1, 1, 0.3).translate(0, 0, 0.92), () => [0, 1, 1]));
  return mergeGeometries(parts)!;
}

/** Riesenfaust (Aufwärtshaken): Finger zeigen zum Spieler, unten Unterarm mit Feuerschweif. aP = [0 Faust / 1 Leuchtzeichen / 2 Schweif, Höhe, quer]. */
function fistGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const solid = (g: THREE.BufferGeometry): void => void parts.push(part(g, (x, y) => [0, y, x]));
  const cap = (r: number, l: number): THREE.BufferGeometry => new THREE.CapsuleGeometry(r, l, 3, 8);
  solid(new THREE.SphereGeometry(1, 10, 8).scale(0.92, 0.9, 0.72).translate(0, 0, 0));
  for (let i = 0; i < 4; i++) {
    const x = -0.66 + i * 0.44;
    const top = 0.62 - Math.abs(i - 1.4) * 0.09;
    // Fingerglied oben über die Knöchel, dann nach vorn eingerollt
    solid(cap(0.235, 0.42).rotateX(Math.PI / 2).translate(x, top, 0.12));
    solid(cap(0.22, 0.38).translate(x, top - 0.34, 0.66));
  }
  solid(cap(0.24, 0.72).rotateZ(1.25).translate(0.08, -0.32, 0.82));
  solid(new THREE.CylinderGeometry(0.62, 0.5, 0.9, 9).translate(0, -1.15, 0));
  solid(new THREE.TorusGeometry(0.66, 0.16, 6, 14).rotateX(Math.PI / 2).translate(0, -1.0, 0));
  // Leuchtzeichen auf dem Unterarm
  parts.push(part(new THREE.OctahedronGeometry(0.3).scale(0.8, 1.3, 0.5).translate(0, -1.35, 0.55), (x, y) => [1, y, x]));
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(1.7, 4.2, 6, 8).translate(0, -3.4, 0);
    parts.push(part(g, (x, y) => [2, clamp01((-1.3 - y) / 4.2), x / 0.85]).rotateY((i * Math.PI) / 3));
  }
  return mergeGeometries(parts)!;
}

export class Counters {
  readonly root = new THREE.Group();
  /** Seit dem letzten Bild losgelassen / eingeschlagen (das Spiel leert beides). */
  readonly released: CastKind[] = [];
  readonly impacts: Impact[] = [];
  private readonly gold = { value: 0 };
  private readonly shots: Shot[] = [];
  private readonly meshes: Record<CastKind, THREE.Mesh[]>;
  private readonly swarms: THREE.InstancedMesh[] = [];
  /** Kugel in der Hand, Spur auf der Straße (Faust). */
  private readonly orb: THREE.Mesh;
  private readonly crack: THREE.Mesh;
  private readonly booms: { m: THREE.Mesh; t: number }[] = [];
  private readonly slash: THREE.Mesh;
  private slashT = -1;
  private readonly sparks: THREE.InstancedMesh;
  private readonly spark = new Float32Array(SPARKS * 8);
  private sparkAt = 0;
  private sparksOn = false;
  private time = 0;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly m4 = new THREE.Matrix4();
  private readonly dummy = new THREE.Object3D();

  constructor() {
    const basic = `attribute vec3 aP; varying vec3 vP; varying vec3 vN;
      void main() { vP = aP; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0)); }`;
    const make = (frag: string, vert = basic, extra: Record<string, { value: unknown }> = {}): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({ ...GLOW, uniforms: { ...bendUniforms, uGold: this.gold, uK: { value: 1 }, ...extra }, vertexShader: `${BEND_GLSL} ${vert}`, fragmentShader: `${HEAD} void main() { ${frag}\n #include <colorspace_fragment>\n }` });
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order = 13): THREE.Mesh => {
      const x = new THREE.Mesh(g, m);
      x.visible = false;
      x.frustumCulled = false;
      x.renderOrder = order;
      this.root.add(x);
      return x;
    };
    const many = (n: number, g: THREE.BufferGeometry, mat: () => THREE.Material): THREE.Mesh[] => Array.from({ length: n }, () => mesh(g, mat()));
    const spear = many(3, spearGeo(), () => make(`
      float w = vP.x; vec3 c = duo(vP.y * 1.3 - 0.2); float a; vec3 o;
      if (vP.z < 0.5) { a = smoothstep(0.0, 0.6, vP.y) * (1.0 - w * 0.55); o = mix(vec3(1.0), c * 1.3, smoothstep(0.02, 0.3, w)); }
      else if (vP.z < 1.5) { a = smoothstep(0.0, 0.5, vP.y) * 0.85; o = duo(vP.x) * 1.3; }
      else { a = 1.0; o = mix(c, vec3(1.0), 0.75); }
      a = min(1.0, a * 1.2); gl_FragColor = vec4(o * a, a);`));
    const blade = many(2, bladeGeo(), () => make(`
      float edge = smoothstep(0.55, 1.0, vP.y); float tip = 1.0 - pow(abs(vP.x), 5.0);
      float streak = 0.7 + 0.3 * sin(vP.y * 26.0 - uTime * 30.0 + vP.x * 5.0);
      vec3 c = duo(vP.x * 0.6 + 0.5);
      float a = 1.9 * (0.55 + 0.45 * vP.y) * tip * (vP.z < 0.5 ? 1.0 : 0.5 / vP.z) * streak;
      vec3 o = mix(c * 1.3, vec3(1.0), smoothstep(0.86, 1.0, vP.y) * (vP.z < 0.5 ? 1.0 : 0.2));
      a = min(1.0, a); gl_FragColor = vec4(o * a, a) * uK;`));
    const fist = many(2, fistGeo(), () => {
      const m = make(`
        vec3 c = duo(vP.z * 0.7 + 0.5); float a = 1.0; vec3 o;
        if (vP.x < 0.5) {
          float up = vN.y * 0.5 + 0.5; float side = 1.0 - abs(vN.z);
          float band = step(0.45, up) * 0.22 + step(0.75, up) * 0.25;
          o = c * (0.55 + band * 1.7) + vec3(1.0) * pow(side, 5.0) * 0.45;
          o += c * 0.18 * sin(vP.y * 9.0 - uTime * 24.0); a = 0.97;
        } else if (vP.x < 1.5) { o = vec3(1.0); }
        else {
          float n = noise(vec2(vP.z * 3.0, vP.y * 5.0 + uTime * 9.0));
          a = smoothstep(1.0, 0.35, abs(vP.z) + vP.y * 0.6) * smoothstep(vP.y - 0.1, vP.y + 0.35, n * 1.2) * (1.0 - vP.y);
          o = mix(vec3(1.0), c * 1.2, smoothstep(0.0, 0.4, vP.y));
        }
        gl_FragColor = vec4(o * a, a) * uK;`);
      // Faust verdeckt sich selbst richtig
      m.depthWrite = true;
      m.alphaTest = 0.02;
      return m;
    });
    const swarmMat = (): THREE.ShaderMaterial => make(`
      float a = vP.z > 0.5 ? 1.0 : smoothstep(0.0, 0.9, vP.y) * (1.0 - vP.x * 0.6);
      vec3 c = duo(vN.x); vec3 o = vP.z > 0.5 ? mix(c, vec3(1.0), 0.7) : mix(vec3(1.0), c * 1.35, smoothstep(0.02, 0.3, vP.x));
      gl_FragColor = vec4(o * a, a);`, `attribute vec3 aP; varying vec3 vP; varying vec3 vN;
      void main() { vP = aP; vN = vec3(mod(float(gl_InstanceID), 2.0)); gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * instanceMatrix * vec4(position, 1.0)); }`);
    const cg = cometGeo();
    for (let i = 0; i < 2; i++) {
      const m = new THREE.InstancedMesh(cg, swarmMat(), SWARM);
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 13;
      this.root.add(m);
      this.swarms.push(m);
    }
    // Strahl des letzten Schlags: Band zwischen Hand und Auge, zur Kamera gedreht, Wirbel laufen daran entlang
    const beam = [mesh(new THREE.PlaneGeometry(2, 1, 1, 24).translate(0, 0.5, 0), make(`
      float x = vP.x; float ax = abs(x); float y = vP.y;
      float n = noise(vec2(x * 3.0, y * 22.0 - uTime * 26.0));
      float body = smoothstep(0.86, 0.66, ax + (n - 0.5) * 0.25); float hot = smoothstep(0.26, 0.06, ax + (n - 0.5) * 0.12);
      float w1 = smoothstep(0.16, 0.0, abs(x - 0.72 * sin(y * 40.0 - uTime * 34.0))); float w2 = smoothstep(0.16, 0.0, abs(x + 0.72 * sin(y * 40.0 - uTime * 34.0)));
      vec3 o = duo(0.5 + x * 1.6) * body * (0.75 + 0.5 * n) + vec3(1.0) * hot + duo(0.0) * w1 * 0.8 + duo(1.0) * w2 * 0.8;
      float a = max(body, max(w1, w2)); gl_FragColor = vec4(o, a * 0.95) * uK * step(y, 1.0);`, `
      uniform vec3 uA; uniform vec3 uB; uniform vec2 uW; uniform float uL; varying vec3 vP; varying vec3 vN;
      void main() {
        vN = vec3(0.0); vP = vec3(position.x, position.y, 0.0);
        vec4 a = viewMatrix * bendWorld(vec4(uA, 1.0)); vec4 b = viewMatrix * bendWorld(vec4(mix(uA, uB, uL), 1.0));
        vec3 p = mix(a.xyz, b.xyz, position.y * position.y);
        vec3 side = normalize(cross(normalize(b.xyz - a.xyz), normalize(p)));
        p += side * position.x * mix(uW.x, uW.y, position.y * position.y);
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }`, { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2(0.4, 9) }, uL: { value: 0 } }), 14)];
    this.meshes = { spear, blade, swarm: this.swarms, fist, beam };

    // Kugel in der Hand: Kern, Strahlen, von außen einströmende Funken
    const face = `varying vec3 vP; varying vec3 vN; uniform vec2 uSize;
      void main() { vN = vec3(0.0); vP = vec3(position.xy * 2.0, 0.0); vec4 c = viewMatrix * bendWorld(vec4(modelMatrix[3].xyz, 1.0)); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }`;
    const quad = new THREE.PlaneGeometry(1, 1);
    this.orb = mesh(quad, make(`
      float r = length(vP.xy); float an = atan(vP.y, vP.x);
      float core = smoothstep(0.34, 0.12, r * (1.6 - uK * 0.6)); float halo = pow(max(0.0, 1.0 - r), 2.4);
      float ray = pow(0.5 + 0.5 * sin(an * 7.0 + uTime * 9.0), 6.0) * smoothstep(1.0, 0.1, r);
      float cell = hash(vec2(floor(an * 4.5), 3.0)); float inn = fract(r * 1.2 + uTime * 3.2 + cell * 5.0);
      float dash = smoothstep(0.0, 0.1, inn) * smoothstep(0.35, 0.2, inn) * smoothstep(1.0, 0.7, r) * step(0.35, cell) * smoothstep(0.42, 0.3, abs(fract(an * 4.5) - 0.5));
      vec3 c = duo(0.5 + 0.5 * sin(an + uTime * 5.0));
      vec3 o = vec3(1.0) * core + c * (halo * 0.9 + ray * 0.6 + dash * 1.1);
      gl_FragColor = vec4(o * uK, max(core, dash * 0.6) * uK * 0.8);`, face, { uSize: { value: new THREE.Vector2(1, 1) } }), 14);
    // Riss rast über die Straße zum Endgegner
    const strip = new THREE.PlaneGeometry(1, 1, 1, 26).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
    this.crack = mesh(part(strip, (x, _y, z) => [x * 2, -z, 0]), make(`
      float zig = (noise(vec2(vP.y * 46.0, 1.0)) - 0.5) * 0.9; float d = abs(vP.x - zig);
      float head = smoothstep(uK, uK - 0.02, vP.y) * smoothstep(uK - 0.55, uK - 0.02, vP.y);
      float a = (smoothstep(0.45, 0.1, d) + pow(max(0.0, 1.0 - d), 3.0) * 0.6) * head;
      gl_FragColor = vec4(mix(duo(vP.y), vec3(1.0), smoothstep(0.2, 0.0, d)) * a, a * 0.8);`), 7);
    // Einschlag: Stern mit Druckring
    for (let i = 0; i < 3; i++) this.booms.push({ t: -1, m: mesh(quad, make(`
      float r = length(vP.xy); float an = atan(vP.y, vP.x); float t = uK;
      float sp = 0.5 + 0.5 * sin(an * 9.0 + 1.3) * sin(an * 5.0); float len = (0.35 + 0.65 * sp) * (0.35 + 0.65 * t);
      float star = smoothstep(len, len * 0.35, r) * (1.0 - t); float ring = smoothstep(0.09, 0.0, abs(r - t * 0.95)) * (1.0 - t);
      float core = smoothstep(0.32 * (1.0 - t), 0.0, r) * (1.0 - t);
      vec3 c = duo(0.5 + 0.5 * sin(an * 2.0));
      vec3 o = mix(c, vec3(1.0), 0.45) * star + c * ring * 1.2 + vec3(1.0) * core * 1.4;
      gl_FragColor = vec4(o, max(star, ring) * 0.7);`, face, { uSize: { value: new THREE.Vector2(60, 60) } }), 15) });
    // Schnitt quer übers Gesicht
    this.slash = mesh(quad, make(`
      float y = abs(vP.y) / max(0.001, pow(max(0.0, 1.0 - abs(vP.x)), 0.6)); float grow = smoothstep(uK * 3.4, uK * 3.4 - 0.3, vP.x * 0.5 + 0.5);
      float a = smoothstep(1.0, 0.25, y) * grow * (1.0 - smoothstep(0.35, 1.0, uK));
      gl_FragColor = vec4(mix(duo(vP.x * 0.5 + 0.5), vec3(1.0), smoothstep(0.55, 0.1, y)) * a * 1.2, a * 0.8);`, `varying vec3 vP; varying vec3 vN;
      void main() { vN = vec3(0.0); vP = vec3(position.xy * 2.0, 0.0); gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0)); }`), 15);
    this.sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1).scale(0.35, 1, 0.35), make('gl_FragColor = vec4(mix(duo(vP.x), vec3(1.0), 0.35), 1.0);', `varying vec3 vP; varying vec3 vN;
      void main() { vN = normal; vP = vec3(mod(float(gl_InstanceID), 2.0), 0.0, 0.0); gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * instanceMatrix * vec4(position, 1.0)); }`), SPARKS);
    this.sparks.visible = false;
    this.sparks.frustumCulled = false;
    this.sparks.renderOrder = 13;
    this.root.add(this.sparks);
    for (let i = 0; i < 6; i++) this.shots.push({ kind: 'spear', wait: 0, t: 0, on: false, damage: 0, size: 1, side: 1, hitDone: false, landed: 0, from: new THREE.Vector3(), mesh: null });
  }

  setGold(on: boolean): void {
    this.gold.value = on ? 1 : 0;
  }

  /** Angriff beginnt: Energie sammelt sich, nach `wait` Sekunden löst er sich aus der Hand. */
  start(kind: CastKind, damage: number, wait: number, size: number): void {
    const s = this.shots.find((q) => !q.on) ?? this.shots[0];
    if (s.mesh) s.mesh.visible = false;
    s.on = true;
    s.kind = kind;
    s.wait = wait;
    s.t = 0;
    s.damage = damage;
    s.size = size;
    s.side = -s.side;
    s.hitDone = false;
    s.landed = 0;
    s.mesh = null;
  }

  /** hand = Weltlage der Hand, eye = Auge des Endgegners. */
  update(dt: number, hand: THREE.Vector3, eye: THREE.Vector3): void {
    this.time += dt;
    let charge = 0;
    this.crack.visible = false;
    for (const s of this.shots) {
      if (!s.on) continue;
      if (s.wait > 0) {
        s.wait -= dt;
        charge = Math.max(charge, 1 - clamp01(s.wait / CAST[s.kind].release) * 0.75);
        if (s.wait > 0) continue;
        s.from.copy(hand);
        s.mesh = this.meshes[s.kind].find((m) => !m.visible) ?? this.meshes[s.kind][0];
        this.released.push(s.kind);
      }
      s.t += dt / CAST[s.kind].flight;
      this.fly(s, hand, eye);
    }
    this.orb.visible = charge > 0;
    if (charge > 0) {
      this.orb.position.copy(hand);
      const u = (this.orb.material as THREE.ShaderMaterial).uniforms;
      u.uK.value = charge;
      (u.uSize.value as THREE.Vector2).setScalar(1.1 + charge * 1.5);
    }
    this.updateHits(dt, eye);
  }

  private fly(s: Shot, hand: THREE.Vector3, eye: THREE.Vector3): void {
    const m = s.mesh!;
    const t = s.t;
    m.visible = true;
    const u = (m.material as THREE.ShaderMaterial).uniforms;
    switch (s.kind) {
      case 'spear': {
        if (t >= 1) return this.land(s, eye);
        this.path(s, Math.max(0, t - 0.36), eye, this.a, 4);
        this.path(s, t, eye, this.b, 4);
        m.position.copy(this.a);
        m.lookAt(this.b);
        m.rotateZ(this.time * 26);
        const w = (0.9 + 9 * t) * s.size;
        m.scale.set(w, w, Math.max(1.6, this.a.distanceTo(this.b)));
        return;
      }
      case 'blade': {
        if (t >= 1.06) return this.land(s, eye);
        // Zieht erst seitlich hinaus und schneidet dann diagonal durch die Maske; wächst im Flug
        this.path(s, Math.min(1, t), eye, m.position, 2);
        m.position.x += s.side * Math.sin(Math.min(1, t) * Math.PI) * 9;
        const w = (1.6 + 32 * Math.pow(t, 1.3)) * s.size;
        m.scale.setScalar(w);
        m.rotation.set(-0.5 * (1 - t), 0, s.side * (Math.PI * 0.5 - t * Math.PI * 1.3));
        u.uK.value = Math.min(1, t * 6);
        return;
      }
      case 'swarm': {
        const im = m as THREE.InstancedMesh;
        let left = 0;
        for (let i = 0; i < SWARM; i++) {
          // Fächert auf, jeder nimmt seine eigene Kurve, sie schlagen nacheinander ein
          const lag = i * 0.045;
          const k = clamp01((t - lag) / (1 - SWARM * 0.045));
          if (k >= 1) {
            if (s.landed <= i) {
              s.landed = i + 1;
              this.burst(this.offset(i, eye, this.a), 5, 16);
              if (i === SWARM - 1) this.finish(s, eye);
              else this.boom(this.a, 26);
            }
            this.m4.makeScale(0, 0, 0);
          } else {
            left++;
            this.swarmAt(s, i, Math.max(0, k - 0.16), eye, this.a);
            this.swarmAt(s, i, k, eye, this.b);
            this.dummy.position.copy(this.a);
            this.dummy.lookAt(this.b);
            const w = (0.6 + 6 * k) * s.size;
            this.dummy.scale.set(w, w, Math.max(0.8, this.a.distanceTo(this.b)));
            this.dummy.updateMatrix();
            this.m4.copy(this.dummy.matrix);
          }
          im.setMatrixAt(i, this.m4);
        }
        im.instanceMatrix.needsUpdate = true;
        if (left === 0) this.end(s);
        return;
      }
      case 'fist': {
        // Erst rast ein Riss über die Straße, dann bricht unter ihm die Faust hervor
        const run = clamp01(t / 0.42);
        const cr = this.crack;
        cr.visible = t < 1.1;
        cr.position.set(s.from.x, 0.09, -0.5);
        const len = -eye.z - 26;
        cr.scale.set(5 + run * 7, 1, len);
        // Läuft schräg zur Mitte: dort steht er
        cr.rotation.y = Math.atan2(s.from.x, len);
        (cr.material as THREE.ShaderMaterial).uniforms.uK.value = run + Math.max(0, t - 0.42) * 1.2;
        if (t < 0.42) {
          m.visible = false;
          return;
        }
        const k = clamp01((t - 0.42) / 0.58);
        const over = Math.max(0, t - 1);
        const size = 20 * s.size;
        m.scale.setScalar(size * (0.75 + 0.25 * k));
        m.position.set(eye.x + s.side * 4 * (1 - k), -size * 1.6 + (eye.y + size * 1.1) * easeOut(k) + over * 26, eye.z + 20);
        m.rotation.set(-0.1, s.side * (0.5 - 0.6 * k), s.side * -0.14 * k);
        u.uK.value = clamp01(1 - over * 2.2);
        if (t >= 1 && !s.hitDone) this.finish(s, eye);
        if (over > 0.45) this.end(s);
        return;
      }
      case 'beam': {
        const hold = (CAST.beam.total - CAST.beam.release - 0.18) / CAST.beam.flight;
        (u.uA.value as THREE.Vector3).copy(hand);
        (u.uB.value as THREE.Vector3).copy(eye);
        u.uL.value = easeOut(clamp01(t / 0.35));
        const fade = clamp01((hold - t) / 0.2);
        u.uK.value = fade;
        const wob = 1 + 0.12 * Math.sin(this.time * 60);
        (u.uW.value as THREE.Vector2).set(0.42 * wob * fade, 11 * wob * fade);
        if (t > 0.35 && t < hold - 0.1) this.burst(eye, 2, 34);
        if (t >= 1 && !s.hitDone) this.finish(s, eye);
        if (t >= hold) this.end(s);
        return;
      }
    }
  }

  /** Flugbahn: erst flach nach vorn, dann hinauf ins Auge. */
  private path(s: Shot, t: number, eye: THREE.Vector3, out: THREE.Vector3, arc: number): void {
    const k = Math.pow(t, 1.3);
    out.lerpVectors(s.from, eye, k);
    out.y += Math.sin(k * Math.PI) * arc;
  }

  private offset(i: number, eye: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const a = i * 2.4;
    const r = i === SWARM - 1 ? 0 : 9;
    return out.set(eye.x + Math.cos(a) * r, eye.y + Math.sin(a) * r, eye.z);
  }

  private swarmAt(s: Shot, i: number, k: number, eye: THREE.Vector3, out: THREE.Vector3): void {
    const a = (i / SWARM) * Math.PI * 2 + s.side;
    this.offset(i, eye, out);
    out.lerp(s.from, 1 - Math.pow(k, 1.5));
    const wide = Math.sin(Math.pow(k, 0.7) * Math.PI) * 15;
    const turn = a + k * 2.2 * s.side;
    out.x += Math.cos(turn) * wide;
    out.y += (Math.sin(turn) * 0.6 + 0.62) * wide;
  }

  /** Einschlag melden und zeigen. */
  private finish(s: Shot, eye: THREE.Vector3): void {
    s.hitDone = true;
    this.impacts.push({ kind: s.kind, damage: s.damage, side: s.side });
    this.a.copy(eye);
    if (s.kind === 'fist') this.a.y -= 9;
    this.boom(this.a, s.kind === 'beam' ? 150 : s.kind === 'fist' ? 120 : 95);
    this.burst(this.a, s.kind === 'beam' ? SPARKS : 18, s.kind === 'fist' ? 52 : 38);
    if (s.kind === 'blade') {
      this.slashT = 0;
      this.slash.position.set(eye.x, eye.y, eye.z + 4);
      this.slash.rotation.set(0, 0, s.side * 0.62);
      this.slash.scale.set(130, 13, 1);
    }
  }

  private land(s: Shot, eye: THREE.Vector3): void {
    this.finish(s, eye);
    this.end(s);
  }

  private end(s: Shot): void {
    s.on = false;
    if (s.mesh) s.mesh.visible = false;
    s.mesh = null;
  }

  private boom(at: THREE.Vector3, size: number): void {
    const b = this.booms.find((q) => q.t < 0) ?? this.booms.reduce((x, y) => (y.t > x.t ? y : x));
    b.t = 0;
    b.m.position.copy(at);
    ((b.m.material as THREE.ShaderMaterial).uniforms.uSize.value as THREE.Vector2).setScalar(size);
  }

  /** n Splitter spritzen auseinander. */
  private burst(at: THREE.Vector3, n: number, speed: number): void {
    this.sparksOn = true;
    for (let i = 0; i < n; i++) {
      const j = this.sparkAt;
      this.sparkAt = (j + 1) % SPARKS;
      const a = j * 2.399;
      const v = speed * (0.45 + ((j * 37) % 17) / 17);
      const o = j * 8;
      const d = this.spark;
      d[o] = at.x;
      d[o + 1] = at.y;
      d[o + 2] = at.z;
      d[o + 3] = Math.cos(a) * v;
      d[o + 4] = Math.sin(a) * v + 10;
      d[o + 5] = 12 + ((j * 13) % 26);
      d[o + 6] = 0.0001;
      d[o + 7] = 0.6 + ((j * 7) % 9) * 0.12;
    }
  }

  private updateHits(dt: number, eye: THREE.Vector3): void {
    for (const b of this.booms) {
      if (b.t < 0) continue;
      b.t += dt / 0.42;
      b.m.visible = b.t < 1;
      if (b.t >= 1) b.t = -1;
      else (b.m.material as THREE.ShaderMaterial).uniforms.uK.value = easeOut(b.t);
    }
    if (this.slashT >= 0) {
      this.slashT += dt / 0.5;
      this.slash.visible = this.slashT < 1;
      this.slash.position.set(eye.x, eye.y, eye.z + 4);
      (this.slash.material as THREE.ShaderMaterial).uniforms.uK.value = this.slashT;
      if (this.slashT >= 1) this.slashT = -1;
    }
    if (!this.sparksOn) return;
    let live = 0;
    const d = this.spark;
    for (let i = 0; i < SPARKS; i++) {
      const o = i * 8;
      let k = 0;
      if (d[o + 6] > 0) {
        d[o + 6] += dt / 0.9;
        k = 1 - d[o + 6];
        if (k <= 0) d[o + 6] = k = 0;
        else live++;
        d[o + 4] -= 40 * dt;
        for (let c = 0; c < 3; c++) d[o + c] += d[o + 3 + c] * dt;
      }
      const w = d[o + 7] * k * 1.5;
      this.q.setFromAxisAngle(AXIS, i + this.time * (3 + (i % 5)));
      this.m4.compose(this.a.set(d[o], d[o + 1], d[o + 2]), this.q, this.s.set(w, w, w));
      this.sparks.setMatrixAt(i, this.m4);
    }
    this.sparks.instanceMatrix.needsUpdate = true;
    this.sparksOn = this.sparks.visible = live > 0;
  }

  /** Alles weg (Neustart, Weltwechsel). */
  clear(): void {
    for (const s of this.shots) this.end(s);
    for (const b of this.booms) {
      b.t = -1;
      b.m.visible = false;
    }
    this.slashT = -1;
    this.spark.fill(0);
    this.sparksOn = this.sparks.visible = this.slash.visible = this.orb.visible = this.crack.visible = false;
    this.released.length = this.impacts.length = 0;
  }
}

const AXIS = new THREE.Vector3(0.5, 0.3, 0.81).normalize();
