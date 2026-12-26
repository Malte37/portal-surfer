// Easter Egg: Quietsche-Enten auf Mini-Boards am Straßenrand. Wer dicht vorbeifährt, hat ein Küken mehr im Schlepptau (nur Spaß, keine Wirkung).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TUNING } from '../config/tuning';
import { BEND_GLSL, bendUniforms } from '../render/bend';

const D = TUNING.eggs.duck;
/** Platz 0 = Ente am Rand, danach das Gefolge, dann die, die gerade davonfliegen. */
/** Seitlicher Platz im Gefolge (m). */
const SIDE = [-1.15, 1.15, 0];
const COUNT = 1 + D.max * 2;

/** Ente von hinten gesehen auf −z blickend; Farbe je Teil, aHull = 1: dunkle Kontur. */
function duckGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const c = new THREE.Color();
  const put = (g: THREE.BufferGeometry, color: number): void => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    n.computeVertexNormals();
    n.computeBoundingSphere();
    const m = n.boundingSphere!.center;
    const p = n.attributes.position;
    c.setHex(color);
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) col.set([c.r, c.g, c.b], i * 3);
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    n.setAttribute('aHull', new THREE.BufferAttribute(new Float32Array(p.count), 1));
    // Kontur: um die eigene Mitte aufgeblasen, Dreiecke gewendet
    const h = n.clone();
    const q = h.attributes.position;
    const r = n.boundingSphere!.radius;
    for (let i = 0; i < q.count; i += 3) {
      for (const [a, b] of [[0, 0], [1, 2], [2, 1]]) {
        q.setXYZ(i + a, m.x + (p.getX(i + b) - m.x) * (1 + 0.035 / r), m.y + (p.getY(i + b) - m.y) * (1 + 0.035 / r), m.z + (p.getZ(i + b) - m.z) * (1 + 0.035 / r));
      }
    }
    (h.attributes.aHull as THREE.BufferAttribute).array.fill(1);
    parts.push(n, h);
  };
  const Y = 0xffd21a;
  put(new THREE.IcosahedronGeometry(0.34, 1).scale(0.95, 0.78, 1.2).translate(0, 0.36, 0), Y);
  put(new THREE.ConeGeometry(0.16, 0.34, 5).rotateX(0.9).translate(0, 0.52, 0.42), Y);
  for (const s of [-1, 1]) put(new THREE.IcosahedronGeometry(0.18, 0).scale(0.4, 0.75, 1.2).rotateZ(s * 0.2).translate(s * 0.34, 0.4, 0.04), 0xffb300);
  put(new THREE.IcosahedronGeometry(0.25, 1).translate(0, 0.82, -0.2), Y);
  put(new THREE.ConeGeometry(0.12, 0.26, 5).rotateX(-Math.PI / 2).scale(1.25, 0.6, 1).translate(0, 0.77, -0.53), 0xff6a00);
  // Sonnenbrille
  put(new THREE.BoxGeometry(0.46, 0.12, 0.08).translate(0, 0.89, -0.41), 0x120a24);
  put(new THREE.BoxGeometry(0.56, 0.05, 0.3).translate(0, 0.91, -0.24), 0x120a24);
  // Mini-Board
  put(new THREE.CylinderGeometry(0.34, 0.26, 0.09, 8).scale(1, 1, 1.9).translate(0, 0.02, 0), 0x2f8dff);
  return mergeGeometries(parts)!;
}

interface Duck {
  x: number;
  y: number;
  z: number;
  /** Davonfliegen: Tempo und Restzeit (≤ 0 = nicht unterwegs). */
  vx: number;
  vy: number;
  left: number;
  spin: number;
}

export class Ducks {
  readonly mesh: THREE.InstancedMesh;
  /** Vom Spiel abzuholen: gerade eingesammelt (Größe des Gefolges, 0 = nichts). */
  joined = 0;
  count = 0;
  private wildZ = 99;
  private wildX = 0;
  private wait: number = D.first;
  private readonly tail: Duck[] = [];
  private readonly gone: Duck[] = [];
  private t = 0;
  private hello = 0;
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();

  constructor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...bendUniforms },
      vertexShader: `${BEND_GLSL}
        attribute vec3 color; attribute float aHull; varying vec3 vC; varying float vH; varying vec3 vN;
        void main() {
          vC = color; vH = aHull; vN = normalize(mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * bendWorld(modelMatrix * instanceMatrix * vec4(position, 1.0));
        }`,
      fragmentShader: `varying vec3 vC; varying float vH; varying vec3 vN;
        void main() {
          float l = dot(normalize(vN), normalize(vec3(-0.4, 0.8, 0.45)));
          vec3 o = vC * (0.62 + 0.22 * step(0.0, l) + 0.22 * step(0.55, l));
          gl_FragColor = vec4(vH > 0.5 ? vec3(0.035, 0.012, 0.07) : o, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(duckGeo(), mat, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    for (let i = 0; i < D.max; i++) {
      this.tail.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, left: 0, spin: 0 });
      this.gone.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, left: 0, spin: 0 });
    }
  }

  clear(): void {
    this.count = this.joined = 0;
    this.wildZ = 99;
    this.wait = D.first;
    for (const g of this.gone) g.left = 0;
    this.mesh.visible = false;
  }

  /** Eine Ente vor den Spieler setzen (side −1/1). */
  spawn(side: number, z: number = -D.ahead): void {
    this.wildX = side * D.x;
    this.wildZ = z;
  }

  /** Crash: das ganze Gefolge stiebt davon. Rückgabe: ob jemand dabei war. */
  scatter(): boolean {
    const had = this.count > 0;
    for (let i = 0; i < this.count; i++) {
      const a = this.tail[i];
      const g = this.gone[i];
      g.x = a.x + SIDE[i];
      g.y = a.y;
      g.z = a.z;
      g.vx = (i % 2 ? 1 : -1) * (5 + i * 1.5);
      g.vy = 8 + i;
      g.left = 1.4;
      g.spin = (i % 2 ? 1 : -1) * 11;
    }
    this.count = 0;
    return had;
  }

  /** px/py = Spieler (Meter), lane = Spur oder −1; wall = Seite der Wandfahrt. */
  update(dz: number, dt: number, px: number, py: number, lane: number, wall: number): void {
    this.t += dt;
    this.hello = Math.max(0, this.hello - dt * 2);
    if (this.wildZ > 8) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.wait = D.every[0] + Math.random() * (D.every[1] - D.every[0]);
        this.spawn(Math.random() < 0.5 ? -1 : 1);
      }
    } else {
      this.wildZ += dz;
      const side = Math.sign(this.wildX);
      if (this.wildZ > -1.2 && this.wildZ < 1.6 && (wall === side || lane === 1 + side)) {
        // Volles Gefolge: sie grüßt nur noch
        if (this.count < D.max) {
          const a = this.tail[this.count++];
          a.x = this.wildX - SIDE[this.count - 1];
          a.y = 1.1;
          a.z = this.wildZ;
        }
        this.joined = this.count;
        this.hello = 1;
        this.wildZ = 99;
      }
    }
    let n = 0;
    if (this.wildZ <= 8) {
      const grow = Math.min(1, (this.wildZ + D.ahead) / 12);
      this.place(n++, this.wildX, 1.1 + Math.abs(Math.sin(this.t * 5)) * 0.7, this.wildZ, D.size * 2 * grow, Math.sin(this.t * 3) * 0.5 + Math.PI, Math.sin(this.t * 5) * 0.12, 0);
    }
    // Entenmarsch: jede folgt der vorderen mit etwas Verzug
    let fx = px;
    let fy = py;
    const k = 1 - Math.exp(-D.follow * dt);
    for (let i = 0; i < this.count; i++) {
      const a = this.tail[i];
      // Links, rechts, dann hinten – so bleibt die Figur frei
      const lean = fx - a.x;
      a.x += lean * k;
      a.y += (fy - a.y) * (1 - Math.exp(-D.follow * 1.5 * dt));
      a.z += (D.behind + (i >> 1) * D.gap - a.z) * (1 - Math.exp(-5 * dt));
      this.place(n++, a.x + SIDE[i], a.y + 0.12 + Math.sin(this.t * 6 + i * 1.4) * 0.05 + this.hello * 0.4 * Math.abs(Math.sin(this.t * 14 + i)), a.z, D.size, -lean * 0.5, -lean * 0.35 + Math.sin(this.t * 9 + i) * 0.07, 0);
      fx = a.x;
      fy = a.y;
    }
    for (const g of this.gone) {
      if (g.left <= 0) continue;
      g.left -= dt;
      g.vy -= 20 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z -= 3 * dt;
      this.place(n++, g.x, g.y, g.z, D.size * Math.min(1, g.left * 3), g.spin * g.left, g.spin * g.left, g.left * 7);
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n > 0) this.mesh.instanceMatrix.needsUpdate = true;
  }

  private place(i: number, x: number, y: number, z: number, size: number, ry: number, rz: number, rx: number): void {
    this.q.setFromEuler(this.e.set(rx, ry, rz));
    this.m.compose(this.p.set(x, y, z), this.q, this.s.setScalar(Math.max(0.001, size)));
    this.mesh.setMatrixAt(i, this.m);
  }
}
