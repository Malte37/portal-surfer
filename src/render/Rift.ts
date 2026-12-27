// Der Riss zwischen den Welten: ein gezackter Spalt, hinter dem der Riss-Raum liegt – Lichtstreifen in allen Farben,
// die sich mit dem Tempo strecken und beim Schweben zu Sternen werden. Eingang, Innenraum und Ausgang nutzen
// dieselbe Rechnung, deshalb gibt es keine Naht. Alles ist gerechnet statt weichgezeichnet und bleibt scharf.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import type { RiftMode } from '../core/RiftRide';
import { bendPoint } from './bend';

const R = TUNING.rift;
const f = (x: number): string => x.toFixed(3);

/** Diese Ebene ist auch im Riss-Raum sichtbar (Figur, Licht, Riss); alles andere wird dort gar nicht gezeichnet. */
export const RIFT_LAYER = 1;

const SHAPE = /* glsl */ `
  uniform vec3 uPlane; uniform vec2 uTan; uniform float uOpen; uniform float uTime;
  float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float zig(float y, float s) { float i = floor(y); return mix(h1(i + s), h1(i + 1.0 + s), y - i) * 2.0 - 1.0; }
  // Blickstrahl zum Bildpunkt
  vec3 ray(vec2 ndc) { return vec3(ndc * uTan, -1.0) * mat3(viewMatrix); }
  // Wo der Strahl die Ebene des Risses trifft (m, ab Mitte)
  vec2 onPlane(vec3 d) { return cameraPosition.xy + d.xy * ((uPlane.z - cameraPosition.z) / min(d.z, -0.01)) - uPlane.xy; }
  // Abstand zum gezackten Rand: < 0 = im Spalt
  float tear(vec2 p) {
    vec2 q = p / uOpen;
    float yn = q.y / ${f(R.height)};
    float c = zig(q.y * 0.55, 3.0) * 0.5 + zig(q.y * 1.7, 9.0) * 0.16;
    float s = q.x > c ? 40.0 : 70.0;
    float w = ${f(R.width)} * (1.0 - abs(yn) * sqrt(abs(yn))) * (0.86 + 0.3 * zig(q.y * 1.15, s) + 0.12 * zig(q.y * 3.1, s + 7.0));
    return max(abs(q.x - c) - w, abs(q.y) - ${f(R.height)}) * uOpen * 0.8;
  }
  vec3 hue(float h) { vec3 c = 0.5 + 0.5 * cos(6.28318 * (h + vec3(0.0, 0.67, 0.33))); return c * c * (1.6 - 0.6 * c); }`;

const SCREEN_VERT = /* glsl */ `
  uniform vec4 uRect; uniform float uDepth;
  varying vec2 vNdc;
  void main() {
    vNdc = mix(uRect.xy, uRect.zw, position.xy);
    gl_Position = vec4(vNdc, uDepth, 1.0);
  }`;

const SPACE_FRAG = /* glsl */ `
  ${SHAPE}
  uniform float uMode; uniform float uDist; uniform float uFast; uniform float uCore; uniform float uSwirl;
  varying vec2 vNdc;
  float h3(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x); vec3 k = fract(x); k = k * k * (3.0 - 2.0 * k);
    return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), k.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), k.x), k.y),
               mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), k.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), k.x), k.y), k.z);
  }
  vec3 space(vec3 d) {
    vec2 q = d.xy / max(-d.z, 0.12);
    float r = length(q) + 1e-4;
    float a = atan(q.y, q.x) + uSwirl * log(r) + uTime * 0.12;
    vec2 ca = vec2(cos(a), sin(a));
    float z = 0.5 / r + uDist * 0.011;
    // Farbnebel, der an den Wänden vorbeizieht: dunkel gehalten, damit die Lichter leuchten
    float n = noise(vec3(ca * 1.5 + 5.0, z)) * 0.65 + noise(vec3(ca * 3.4 + 9.0, z * 2.1)) * 0.35;
    float h = a / 6.28318 + n * 0.6;
    vec3 c = vec3(0.008, 0.004, 0.034) + hue(h) * smoothstep(0.42, 0.9, n) * (0.15 + 0.16 * uFast);
    // Energieadern: feine, scharfe Linien, die sich verzweigen und langsam wandern
    float v1 = abs(noise(vec3(ca * 2.0 + 21.0, z * 1.1 + uTime * 0.08)) + 0.22 * noise(vec3(ca * 5.0, z * 2.6)) - 0.61);
    float v2 = abs(noise(vec3(ca * 2.8 + 40.0, z * 1.5 - uTime * 0.06)) + 0.18 * noise(vec3(ca * 7.0 + 3.0, z * 3.6)) - 0.59);
    float e1 = fwidth(v1) + 1e-4; float e2 = fwidth(v2) + 1e-4;
    float far = smoothstep(0.14, 0.5, r);
    float l1 = (1.0 - smoothstep(0.004, 0.004 + e1 * 1.6, v1)) * far;
    float l2 = (1.0 - smoothstep(0.003, 0.003 + e2 * 1.4, v2)) * far;
    c += hue(h + 0.25) * (exp(-v1 * 24.0) * 0.30 * far + l1 * 0.75) * (1.0 - 0.75 * uFast);
    c += hue(h + 0.65) * (exp(-v2 * 34.0) * 0.12 * far + l2 * 0.35) * (1.0 - 0.75 * uFast);
    // Feine Strahlen beim Rasen
    float cells = 150.0;
    float u = (a / 6.28318) * cells;
    float id = mod(floor(u), cells);
    float across = abs(fract(u) - 0.5) * 2.0;
    float run = fract(0.22 / r * (0.6 + h1(id)) + uDist * 0.007 * (0.6 + h1(id + 7.0)) + h1(id + 3.0));
    float soft = 0.08 + fwidth(across) * 0.5;
    float wide = 0.15 + 0.55 * h1(id + 17.0);
    float beam = (1.0 - smoothstep(wide, wide + soft, across)) * smoothstep(0.3, 0.97, run) * (1.0 - smoothstep(0.97, 1.0, run)) * step(0.45, h1(id + 11.0));
    c += hue(h1(id + 5.0)) * beam * uFast * 0.75 * smoothstep(0.08, 0.35, r);
    // Fluchtpunkt: beim Schweben ein ferner Stern, beim Rasen gleißend mit Regenbogensaum. Von außen gesehen nur ein Funkeln.
    float core = exp(-r * mix(17.0, 6.5, uFast)) * (uMode < 1.5 ? 0.35 : uMode > 2.5 ? uCore : 1.0);
    c += mix(vec3(1.0), hue(a / 6.28318 * 2.0 + r * 2.0), smoothstep(0.02, 0.3, r)) * core * (0.75 + 0.5 * uFast);
    return c;
  }
  void main() {
    vec3 d = ray(vNdc);
    if (uMode > 1.5 && uMode < 2.5) { gl_FragColor = vec4(space(d), 1.0); return; }
    vec2 p = onPlane(d);
    float t = tear(p);
    float px = max(fwidth(p.x), fwidth(p.y)) + 1e-4;
    float hole = 1.0 - smoothstep(-px, px, t);
    float show = uMode < 1.5 ? hole : 1.0 - hole;
    // Glühender Rand: harte weiße Kante, farbiger Schein nach beiden Seiten
    float size = 0.45 + 0.55 * min(uOpen, 1.0);
    float edge = 1.0 - smoothstep(0.045 * size, 0.045 * size + px * 1.5, abs(t));
    vec3 tint = hue(p.y * 0.07 / max(uOpen, 0.3) + (p.x > 0.0 ? 0.0 : 0.45) + uTime * 0.25);
    float glow = exp(-abs(t) * 2.2 / size) * (0.55 + 0.25 * zig(p.y * 1.3 + uTime * 9.0, 5.0));
    vec3 c = tint * glow + vec3(1.0, 0.97, 1.0) * edge;
    // Haarrisse, die vom Spalt in die Welt laufen (nur außen am Eingang)
    if (uMode < 1.5) {
      vec2 q = p / uOpen;
      float side = q.x > 0.0 ? 1.0 : -1.0;
      float row = floor(q.y / 1.9);
      float len = 1.2 + 2.6 * h1(row + side * 13.0);
      float along = max(0.0, abs(q.x) - 0.6);
      float y0 = (row + 0.5) * 1.9 + along * (h1(row + side * 5.0) - 0.5) * 0.8 + zig(along * 2.6 + row * 7.0 + side, 2.0) * 0.16;
      float crack = 1.0 - smoothstep(0.0, 0.05 + px / uOpen, abs(q.y - y0) - 0.035 * (1.0 - along / len));
      crack *= step(along, len) * step(abs(q.y), ${f(R.height)} * 0.8) * (1.0 - hole);
      c += mix(tint, vec3(1.0), 0.5) * crack * (1.0 - along / len);
      c += tint * exp(-length(q * vec2(0.55, 0.22)) * 1.7) * 0.3 * (1.0 - hole);
    }
    float a = max(show, edge);
    c += space(d) * show * (1.0 - edge);
    if (a + max(c.r, max(c.g, c.b)) < 0.012) discard;
    gl_FragColor = vec4(c, a);
  }`;

/** Lichtstreifen: Linien im Raum, die auf dem Bildschirm mindestens gut einen Pixel dick bleiben (kein Flimmern). */
const STREAK_VERT = /* glsl */ `
  attribute vec4 aSeed; attribute float aHue;
  uniform float uDepth; uniform float uDist; uniform float uLen; uniform vec2 uPixels; uniform float uFast;
  varying vec2 vNdc; varying vec2 vUv; varying vec3 vCol; varying float vRatio;
  vec3 hue(float h) { vec3 c = 0.5 + 0.5 * cos(6.28318 * (h + vec3(0.0, 0.67, 0.33))); return c * c * (1.6 - 0.6 * c); }
  void main() {
    float L = ${f(R.depth)};
    float z = mod(aSeed.z * L + uDist * (0.75 + aSeed.w * 0.5), L) - L;
    vec3 head = cameraPosition + vec3(cos(aSeed.x) * aSeed.y, sin(aSeed.x) * aSeed.y, z);
    vec3 tail = head - vec3(0.0, 0.0, uLen * (0.5 + aSeed.w));
    vec4 a = viewMatrix * vec4(head, 1.0);
    vec4 b = viewMatrix * vec4(tail, 1.0);
    a.xyz = mix(b.xyz, a.xyz, clamp((-0.4 - b.z) / max(a.z - b.z, 1e-3), 0.0, 1.0));
    vec4 ca = projectionMatrix * a; vec4 cb = projectionMatrix * b;
    vec2 pa = ca.xy / ca.w * uPixels; vec2 pb = cb.xy / cb.w * uPixels;
    vec2 dir = pa - pb; float len = length(dir);
    dir = len > 1e-3 ? dir / len : vec2(1.0, 0.0);
    // Dicke in Bildpunkten: vorn dick, zum Fluchtpunkt hin dünn
    // Beim Schweben werden aus den dünnen Streifen runde, dicke Sterne
    float w0 = ${f(R.streakWidth)} * (0.4 + 1.2 * aSeed.w * aSeed.w) * mix(${f(R.starScale)}, 1.0, uFast) * projectionMatrix[1][1] * uPixels.y;
    float wa = clamp(w0 / ca.w, 1.1, uPixels.y * 0.013);
    float wb = clamp(w0 / cb.w, 0.9, uPixels.y * 0.012);
    float w = mix(wb, wa, position.y);
    vec2 pos = mix(pb - dir * wb, pa + dir * wa, position.y) + vec2(-dir.y, dir.x) * position.x * w;
    vNdc = pos / uPixels;
    vUv = vec2(position.x, position.y);
    vRatio = (len + 2.0 * wa) / (2.0 * wa);
    // Weit hinten und ganz nah weich ein- und ausblenden
    float fade = smoothstep(0.02, 0.45, 1.0 + z / L) * (0.8 + 0.2 * uFast);
    vCol = mix(hue(aHue), vec3(1.0), step(0.8, fract(aHue * 7.31)) * 0.75) * fade;
    gl_Position = vec4(vNdc, uDepth - 1e-5, 1.0);
  }`;

const STREAK_FRAG = /* glsl */ `
  ${SHAPE}
  uniform float uMode;
  varying vec2 vNdc; varying vec2 vUv; varying vec3 vCol; varying float vRatio;
  void main() {
    if (uMode < 1.5 || uMode > 2.5) {
      float t = tear(onPlane(ray(vNdc)));
      if (uMode < 1.5 ? t > 0.0 : t < 0.0) discard;
    }
    // Kapselform: weißer Kern, farbiger Mantel, Schweif läuft aus
    float x = abs(vUv.x);
    float cap = (1.0 - vUv.y) * vRatio;
    float r = cap < 0.5 ? length(vec2(x, 1.0 - cap * 2.0)) : x;
    float body = 1.0 - smoothstep(0.55, 1.0, r);
    float core = 1.0 - smoothstep(0.1, 0.55, r);
    float tail = mix(1.0, vUv.y, smoothstep(1.5, 5.0, vRatio));
    gl_FragColor = vec4((vCol * body + vec3(0.65) * core * vCol.g + vCol * core * 0.6) * tail, 1.0);
  }`;

/** Scherben der Welt, die am Rand des Spalts treiben und beim Durchtritt auseinanderfliegen. */
const SHARD_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform vec3 uPlane; uniform float uOpen; uniform float uTime; uniform float uMode; uniform float uDist; uniform float uDepth;
  varying vec3 vN; varying float vS;
  void main() {
    float y = aSeed.x * 2.0 - 1.0;
    float side = aSeed.w > 0.5 ? 1.0 : -1.0;
    float a = uTime * (0.5 + aSeed.z) + aSeed.y * 30.0;
    float b = uTime * 0.7 * (aSeed.w - 0.5) + aSeed.z * 20.0;
    vec3 p = position * (0.25 + 0.6 * aSeed.z) * min(uOpen, 1.6);
    p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
    p.xz = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.xz;
    vN = vec3(sin(b), sin(a) * 0.4, cos(b));
    vS = aSeed.y;
    vec3 c = vec3(side * (${f(R.width)} * (1.0 - abs(y) * sqrt(abs(y))) + 0.35 + aSeed.y * 1.8), y * ${f(R.height)}, 0.0) * uOpen;
    c.y += sin(uTime * 1.3 + aSeed.z * 9.0) * 0.2;
    if (uMode > 1.5) {
      // Im Riss-Raum treiben sie rundum vorbei
      float z = mod(aSeed.x * 90.0 + uDist * (0.8 + aSeed.y * 0.5), 90.0) - 90.0;
      float w = aSeed.w * 6.28318;
      float d = 3.2 + 7.0 * aSeed.y;
      vec4 q = projectionMatrix * viewMatrix * vec4(cameraPosition + vec3(cos(w) * d, sin(w) * d, z) + p * 1.3 * smoothstep(0.0, 0.25, 1.0 + z / 90.0), 1.0);
      q.z = (uDepth - 2e-5) * q.w;
      gl_Position = q;
      return;
    }
    gl_Position = projectionMatrix * viewMatrix * vec4(uPlane + c + vec3(0.0, 0.0, 0.4 + aSeed.z * 2.5) + p, 1.0);
  }`;
const SHARD_FRAG = /* glsl */ `
  uniform vec3 uTint; uniform float uTime;
  varying vec3 vN; varying float vS;
  vec3 hue(float h) { vec3 c = 0.5 + 0.5 * cos(6.28318 * (h + vec3(0.0, 0.67, 0.33))); return c * c * (1.6 - 0.6 * c); }
  void main() {
    float k = abs(vN.z);
    gl_FragColor = vec4(mix(uTint * 0.45, hue(vS + vN.x * 0.4 + uTime * 0.1), 0.35 + 0.5 * (1.0 - k)) + pow(1.0 - k, 6.0), 1.0);
  }`;

const MODE: Record<RiftMode, number> = { off: 0, ahead: 1, inside: 2, exit: 3 };

export interface RiftState {
  mode: RiftMode;
  z: number;
  open: number;
  flow: number;
  calm: number;
}

export class Rift {
  readonly root = new THREE.Group();
  private readonly u = {
    uPlane: { value: new THREE.Vector3() },
    uTan: { value: new THREE.Vector2(1, 1) },
    uPixels: { value: new THREE.Vector2(1, 1) },
    uRect: { value: new THREE.Vector4(-1, -1, 1, 1) },
    uOpen: { value: 1 },
    uTime: { value: 0 },
    uMode: { value: 0 },
    uDepth: { value: 0 },
    uDist: { value: 0 },
    uFast: { value: 1 },
    uCore: { value: 1 },
    uSwirl: { value: 0 },
    uLen: { value: 1 },
    uTint: { value: new THREE.Color() },
  };
  private readonly space: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly shards: THREE.Mesh;
  private readonly v = new THREE.Vector3();
  mode: RiftMode = 'off';

  constructor(rnd: () => number = Math.random) {
    const quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    // Wird mit den festen Teilen gezeichnet (nach der Welt, vor der Figur) und mischt trotzdem: Schein über der Welt
    const spaceMat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: SCREEN_VERT, fragmentShader: SPACE_FRAG, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
    this.space = new THREE.Mesh(quad, spaceMat);
    this.space.renderOrder = 15;

    const n = R.streaks;
    const line = new THREE.InstancedBufferGeometry();
    line.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    line.setIndex([0, 1, 2, 0, 2, 3]);
    line.instanceCount = n;
    const seed = new Float32Array(n * 4);
    const hues = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      seed[i * 4] = rnd() * Math.PI * 2;
      // Rundum gleich dicht, aber ein freier Kanal um die Kamera
      seed[i * 4 + 1] = R.near + (R.far - R.near) * Math.pow(rnd(), 0.8);
      seed[i * 4 + 2] = rnd();
      seed[i * 4 + 3] = rnd();
      hues[i] = rnd();
    }
    line.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    line.setAttribute('aHue', new THREE.InstancedBufferAttribute(hues, 1));
    const streaks = new THREE.Mesh(line, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    streaks.renderOrder = -5;

    const tri = new THREE.InstancedBufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.6, -0.4, 0, 0.7, -0.2, 0, 0.1, 0.9, 0], 3));
    tri.instanceCount = R.shards;
    tri.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: R.shards * 4 }, () => rnd()), 4));
    this.shards = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: SHARD_VERT, fragmentShader: SHARD_FRAG, side: THREE.DoubleSide }));

    this.shards.renderOrder = 16;
    for (const m of [this.shards, this.space, streaks]) {
      m.frustumCulled = false;
      m.layers.enable(RIFT_LAYER);
      this.root.add(m);
    }
    this.root.visible = false;
  }

  hide(): void {
    this.mode = 'off';
    this.root.visible = false;
  }

  /** Farbe der Scherben: die Welt, in die er gerissen wurde. */
  setTint(c: number): void {
    this.u.uTint.value.setHex(c);
  }

  /** behind: so weit vorn (z, m) muss der Riss-Raum mindestens liegen, damit die Figur davor bleibt. */
  update(s: RiftState, dt: number, cam: THREE.PerspectiveCamera, width: number, height: number, behind = -1.5): void {
    this.mode = s.mode;
    const on = s.mode !== 'off' && s.open > 0.01;
    this.root.visible = on;
    if (!on) return;
    const u = this.u;
    u.uTime.value = (u.uTime.value + dt) % 1000;
    u.uDist.value += s.flow * dt;
    u.uMode.value = MODE[s.mode];
    u.uOpen.value = s.open;
    // Reißt der Ausgang auf, weicht das Gleißen der neuen Welt
    u.uCore.value = Math.max(0.15, 1 - s.open * 1.6);
    const fast = Math.min(1, s.flow / R.flowIn);
    u.uFast.value = fast;
    u.uSwirl.value = 0.25 + 0.5 * s.calm;
    u.uLen.value = 0.05 + s.flow * R.stretch;
    cam.updateMatrixWorld();
    const ty = Math.tan((cam.fov * Math.PI) / 360);
    u.uTan.value.set(ty * cam.aspect, ty);
    u.uPixels.value.set(width / 2, height / 2);
    // Je größer, desto höher ragt er in den Himmel; unten steckt er immer in der Straße
    const c = this.v.set(0, R.centerY * Math.min(R.openNear, Math.max(1, s.open)), s.z);
    if (s.mode === 'ahead') bendPoint(c);
    u.uPlane.value.copy(c);
    this.shards.visible = s.mode !== 'exit';
    const mat = this.space.material;
    mat.depthFunc = s.mode === 'ahead' ? THREE.LessEqualDepth : THREE.AlwaysDepth;
    const rect = u.uRect.value;
    if (s.mode === 'ahead') {
      // Nur den Bildausschnitt rechnen, in dem er zu sehen ist
      const w = (R.width * 1.6 + 5) * s.open;
      const h = (R.height + 3) * s.open;
      let [x0, y0, x1, y1] = [1, 1, -1, -1];
      for (let i = 0; i < 4; i++) {
        const p = this.v.set(u.uPlane.value.x + (i & 1 ? w : -w), u.uPlane.value.y + (i & 2 ? h : -h), s.z).project(cam);
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
      }
      rect.set(Math.max(-1, x0), Math.max(-1, y0), Math.min(1, x1), Math.min(1, y1));
    } else rect.set(-1, -1, 1, 1);
    u.uDepth.value = this.v.set(0, 1, s.mode === 'ahead' ? Math.min(s.z, behind) : behind).project(cam).z;
  }
}
