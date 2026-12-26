// Konter-Tore: leuchtender Bogen auf EINER Spur (links Orange, rechts Türkis, wie die Portale). Wer hindurchfährt, schleudert einen Lichtspeer ins Auge des Endgegners.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { BEND_GLSL, bendUniforms } from '../render/bend';

const S = TUNING.strike;
const X = TUNING.lanes.x;

interface Gate {
  mesh: THREE.Mesh;
  lane: number;
  z: number;
  on: boolean;
  /** 0..1: durchfahren → platzt auf. */
  burst: number;
}
interface Spear {
  mesh: THREE.Mesh;
  t: number;
  from: THREE.Vector3;
  damage: number;
}

/** aK: 0 = Bogen, 1 = Fläche, 2 = Pfeile am Boden, 3 = Lichtsäule. aQ = Lage im Teil. */
function tag(g: THREE.BufferGeometry, kind: number, q: (x: number, y: number, z: number) => [number, number]): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('normal');
  n.deleteAttribute('uv');
  const p = n.attributes.position;
  const a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [u, v] = q(p.getX(i), p.getY(i), p.getZ(i));
    a.set([kind, u, v], i * 3);
  }
  n.setAttribute('aK', new THREE.BufferAttribute(a, 3));
  return n;
}

function gateGeo(): THREE.BufferGeometry {
  const R = 1.08;
  const parts: THREE.BufferGeometry[] = [];
  const pts: THREE.Vector3[] = [];
  // Spitzbogen: unten gerade, oben in einer Spitze zusammenlaufend
  const H = S.height;
  for (const [x, y] of [[-R * 0.92, 0], [-R, H * 0.3], [-R * 0.94, H * 0.58], [-R * 0.6, H * 0.84], [0, H]]) pts.push(new THREE.Vector3(x, y, 0));
  const left = new THREE.CatmullRomCurve3(pts);
  const right = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(-p.x, p.y, 0)));
  for (const c of [left, right]) {
    parts.push(tag(new THREE.TubeGeometry(c, 14, 0.17, 5), 0, (x, y) => [x / R, y / H]));
  }
  // Raute in der Spitze
  parts.push(tag(new THREE.OctahedronGeometry(0.34).scale(0.8, 1.5, 0.8).translate(0, H + 0.35, 0), 0, () => [0, 1]));
  const sh = new THREE.Shape(left.getPoints(14).map((p) => new THREE.Vector2(p.x, p.y)).concat(right.getPoints(14).reverse().map((p) => new THREE.Vector2(p.x, p.y))));
  parts.push(tag(new THREE.ShapeGeometry(sh), 1, (x, y) => [x / R, y / H]));
  // Pfeile auf der Straße davor
  const lane = new THREE.PlaneGeometry(1.9, S.runway, 1, 6).rotateX(-Math.PI / 2).translate(0, 0.07, S.runway / 2);
  parts.push(tag(lane, 2, (x, _y, z) => [x / 0.95, z]));
  const beam = new THREE.PlaneGeometry(1.7, 26, 1, 1).translate(0, 13 + H * 0.6, -0.2);
  parts.push(tag(beam, 3, (x, y) => [x / 0.85, (y - H * 0.6) / 26]));
  return mergeGeometries(parts)!;
}

const glow = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, fog: false } as const;

export class StrikeGates {
  readonly root = new THREE.Group();
  /** Seit dem letzten Bild durchfahren / verpasst / Speere eingeschlagen (Schaden je Speer in `impacts`). */
  passed = 0;
  missed = 0;
  readonly impacts: number[] = [];
  /** Abstand zum nächsten Tor (m), 999 = keins. */
  nearest = 999;
  private readonly gates: Gate[] = [];
  private readonly spears: Spear[] = [];
  /** 1 = nächster Treffer ist der letzte: Tore in Gold. */
  private readonly gold = { value: 0 };
  private readonly head = new THREE.Vector3();
  private readonly tail = new THREE.Vector3();

  constructor() {
    const geo = gateGeo();
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.ShaderMaterial({
        ...glow,
        uniforms: { ...bendUniforms, uGold: this.gold, uShow: { value: 0 }, uBurst: { value: 0 }, uA: { value: new THREE.Color(PALETTE.jetA) }, uB: { value: new THREE.Color(PALETTE.jetB) } },
        vertexShader: `${BEND_GLSL} attribute vec3 aK; varying vec3 vK; void main() { vK = aK; gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0)); }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uGold; uniform float uShow; uniform float uBurst; uniform vec3 uA; uniform vec3 uB; varying vec3 vK;
          void main() {
            float side = smoothstep(-0.25, 0.25, vK.y);
            vec3 c = mix(mix(uA, uB, side), vec3(1.0, 0.78, 0.18), uGold * 0.85);
            float k = 0.0; float a = 0.0; vec3 o = c;
            float pulse = 0.5 + 0.5 * sin(uTime * 9.0);
            if (vK.x < 0.5) {
              o = mix(c * 1.35, vec3(1.0), 0.25 + 0.3 * pulse); a = 1.0; k = 1.0;
            } else if (vK.x < 1.5) {
              // Fläche: Energie fließt nach oben, in der Mitte das Speer-Zeichen
              vec2 q = vK.yz;
              float flow = 0.5 + 0.5 * sin(q.y * 14.0 - uTime * 11.0 + sin(q.x * 6.0 + uTime * 3.0));
              float rim = smoothstep(0.35, 1.0, abs(q.x)) * 0.7;
              vec2 s = vec2(abs(q.x), q.y - 0.46);
              float shaft = step(s.x, 0.07) * step(abs(s.y), 0.26);
              float tip = step(s.x, (0.36 - s.y) * 1.25) * step(0.12, s.y) * step(s.y, 0.36);
              float icon = max(shaft, tip);
              o = mix(c * (0.45 + 0.5 * flow + rim), vec3(1.0), icon * 0.95);
              a = 0.46 + 0.2 * flow + rim * 0.4 + icon * 0.6; k = 1.0;
            } else if (vK.x < 2.5) {
              float chev = fract((vK.z + abs(vK.y) * 0.9) * 0.36 + uTime * 2.4);
              float f = smoothstep(0.0, 0.1, chev) * smoothstep(0.45, 0.35, chev) * (1.0 - smoothstep(0.7, 0.95, abs(vK.y)));
              f *= 1.0 - smoothstep(${(S.runway * 0.35).toFixed(1)}, ${S.runway.toFixed(1)}, vK.z);
              o = c * 1.3; a = f * 0.85; k = 1.0;
            } else {
              float f = pow(max(0.0, 1.0 - abs(vK.y)), 1.8) * pow(1.0 - vK.z, 1.6);
              o = mix(c, vec3(1.0), 0.25); a = f * (0.7 + 0.2 * pulse); k = 0.75;
            }
            a = clamp(a * uShow * (1.0 - uBurst), 0.0, 1.0);
            gl_FragColor = vec4(mix(o, vec3(1.0), uBurst * 0.7) * a, a * k * 0.8);
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.root.add(mesh);
      this.gates.push({ mesh, lane: 1, z: 0, on: false, burst: 0 });
    }
    // Speer: gekreuzte Klingen entlang +z (0 = Ende, 1 = Spitze)
    const blade = (): THREE.BufferGeometry => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0.82, 0, 0, 1, 0, 0, 0, 0, 0, 1, -1, 0, 0.82], 3));
      return g;
    };
    const sg = mergeGeometries([blade(), blade().rotateZ(Math.PI / 2), blade().rotateZ(Math.PI / 4), blade().rotateZ(-Math.PI / 4)])!;
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.ShaderMaterial({
        ...glow,
        uniforms: { ...bendUniforms, uGold: this.gold },
        vertexShader: `${BEND_GLSL} varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * vec4(position, 1.0)); }`,
        fragmentShader: /* glsl */ `
          uniform float uGold; varying vec3 vP;
          void main() {
            float w = clamp(length(vP.xy) * 1.2, 0.0, 1.0);
            vec3 c = mix(mix(vec3(1.0, 0.55, 0.15), vec3(0.3, 0.95, 1.0), vP.z), vec3(1.0, 0.8, 0.2), uGold * 0.8);
            float a = smoothstep(0.0, 0.7, vP.z) * (1.0 - w * 0.6);
            gl_FragColor = vec4(mix(vec3(1.0), c, smoothstep(0.05, 0.6, w)) * a, a * 0.6);
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(sg, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 13;
      this.root.add(mesh);
      this.spears.push({ mesh, t: -1, from: new THREE.Vector3(), damage: 0 });
    }
  }

  spawn(lane: number, z: number): void {
    const g = this.gates.find((q) => !q.on);
    if (!g) return;
    g.on = true;
    g.lane = lane;
    g.z = z;
    g.burst = 0;
    g.mesh.position.x = X[lane];
  }

  setGold(on: boolean): void {
    this.gold.value = on ? 1 : 0;
  }

  /** lane = Spur des Spielers (−1 = an der Wand). Zählt in jeder Höhe – auch im Sprung. */
  advance(dz: number, dt: number, lane: number): void {
    this.nearest = 999;
    for (const g of this.gates) {
      if (!g.on) continue;
      const before = g.z;
      g.z += dz;
      if (before < 0 && g.z >= 0) {
        if (lane === g.lane) {
          this.passed++;
          g.burst = 0.01;
        } else this.missed++;
      }
      if (g.burst > 0) {
        g.burst += dt * 5;
        // Aufplatzen läuft noch ein Stück mit
        g.z = Math.min(g.z, 0.5);
      }
      if (g.z > 6 || g.burst >= 1) {
        g.on = false;
        g.mesh.visible = false;
        continue;
      }
      if (g.z < 0) this.nearest = Math.min(this.nearest, -g.z);
      const show = Math.min(1, Math.max(0, (S.showFrom + g.z) / (S.showFrom - S.showTo)));
      const m = g.mesh;
      m.visible = show > 0;
      m.position.z = g.z;
      const e = 1 - Math.pow(1 - show, 3);
      m.scale.set((0.3 + 0.7 * e) * (1 + g.burst * 1.6), e * (1 + g.burst * 0.8), 1);
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      u.uShow.value = Math.min(1, show * 1.5);
      u.uBurst.value = Math.min(1, g.burst);
    }
  }

  /** Lichtspeer los: vom Board zum Auge. */
  launch(x: number, y: number, damage: number): void {
    const s = this.spears.find((q) => q.t < 0) ?? this.spears[0];
    s.t = 0;
    s.damage = damage;
    s.from.set(x, y, -1);
  }

  updateSpears(dt: number, eye: THREE.Vector3): void {
    for (const s of this.spears) {
      if (s.t < 0) continue;
      s.t += dt / S.flight;
      if (s.t >= 1) {
        s.t = -1;
        s.mesh.visible = false;
        this.impacts.push(s.damage);
        continue;
      }
      this.pointAt(s, Math.max(0, s.t - 0.24), eye, this.tail);
      this.pointAt(s, s.t, eye, this.head);
      s.mesh.visible = true;
      s.mesh.position.copy(this.tail);
      s.mesh.lookAt(this.head);
      const w = 0.35 + 2.4 * s.t;
      s.mesh.scale.set(w, w, Math.max(0.1, this.head.distanceTo(this.tail)));
    }
  }

  /** Flugbahn: erst flach nach vorn, dann hinauf ins Auge. */
  private pointAt(s: Spear, t: number, eye: THREE.Vector3, out: THREE.Vector3): void {
    const k = Math.pow(t, 1.35);
    out.lerpVectors(s.from, eye, k);
    out.y += Math.sin(k * Math.PI) * 3;
  }

  clear(): void {
    for (const g of this.gates) {
      g.on = false;
      g.mesh.visible = false;
    }
    for (const s of this.spears) {
      s.t = -1;
      s.mesh.visible = false;
    }
    this.passed = this.missed = this.impacts.length = 0;
    this.nearest = 999;
  }
}
