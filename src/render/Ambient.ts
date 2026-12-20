// Schwebende Teilchen über der Strecke: A = aufsteigende Glut, B = funkelnder Zuckerglitzer.
// Ein Points-Objekt, Bewegung komplett im Shader (keine CPU-Arbeit pro Frame außer zwei Uniforms).
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { waveUniforms } from './materials';
import { bendUniforms, BEND_GLSL } from './bend';

export class Ambient {
  readonly points: THREE.Points;
  private readonly mat: THREE.ShaderMaterial;

  constructor(colorA: number, colorB: number) {
    const A = TUNING.fx.ambient;
    const n = A.count;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    let s = 1234567;
    const rnd = (): number => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    for (let i = 0; i < n; i++) {
      // links/rechts neben und über der Fahrbahn, Mitte etwas lichter
      const side = rnd() < 0.5 ? -1 : 1;
      pos[i * 3] = side * (1.5 + rnd() * A.width);
      pos[i * 3 + 1] = rnd() * A.height;
      pos[i * 3 + 2] = -rnd() * A.depth;
      seed[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...waveUniforms,
        ...bendUniforms,
        uScroll: { value: 0 },
        uDepth: { value: A.depth },
        uHeight: { value: A.height },
        uSize: { value: A.size },
        uColA: { value: new THREE.Color(colorA) },
        uColB: { value: new THREE.Color(colorB) },
        uPx: { value: 1 },
        uStyle: { value: 0 },
      },
      vertexShader: /* glsl */ `
        ${BEND_GLSL}
        uniform float uScroll; uniform float uDepth; uniform float uHeight; uniform float uSize; uniform float uPx;
        uniform vec3 uWaveOrigin; uniform float uWaveRadius; uniform float uFrom; uniform float uTo;
        attribute float aSeed;
        varying float vDim; varying float vTw; varying float vFade;
        void main() {
          vec3 p = position;
          // Mit der Welt auf den Spieler zu, endlos umlaufend
          p.z = mod(p.z + uScroll, uDepth) - uDepth + 6.0;
          float d = distance(p, uWaveOrigin);
          vDim = d < uWaveRadius ? uTo : uFrom;
          // A: Glut steigt und taumelt, B: Glitzer schwebt langsam
          float rise = mix(0.6, 0.15, vDim);
          p.y = mod(p.y + uTime * rise * (0.5 + aSeed), uHeight);
          p.x += sin(uTime * (0.7 + aSeed) + aSeed * 30.0) * 0.4;
          vTw = mix(0.7 + 0.3 * sin(uTime * 6.0 + aSeed * 50.0), pow(0.5 + 0.5 * sin(uTime * 4.0 + aSeed * 80.0), 6.0), vDim);
          vFade = smoothstep(0.0, 1.0, p.y) * smoothstep(uHeight, uHeight - 1.5, p.y) * smoothstep(-uDepth + 6.0, -uDepth + 30.0, p.z);
          vec4 w = bendWorld(modelMatrix * vec4(p, 1.0));
          vec4 mv = viewMatrix * w;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uSize * uPx * (0.6 + aSeed * 0.8) / max(1.0, -mv.z) * 10.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColA; uniform vec3 uColB; uniform float uStyle;
        varying float vDim; varying float vTw; varying float vFade;
        void main() {
          vec2 q = gl_PointCoord - 0.5;
          float r = length(q);
          // B: Stern-Funkeln (Kreuz), A: weiche Glut
          float star = max(0.0, 1.0 - abs(q.x) * 9.0) * max(0.0, 1.0 - abs(q.y) * 2.2) + max(0.0, 1.0 - abs(q.y) * 9.0) * max(0.0, 1.0 - abs(q.x) * 2.2);
          float soft = smoothstep(0.5, 0.0, r);
          float a = mix(soft * soft, max(soft * soft * soft, star * 0.8), vDim) * vTw * vFade;
          // Pixel-Reich: eckige Pixel statt runder Glut
          if (abs(uStyle - 1.0) < 0.5) a = step(max(abs(q.x), abs(q.y)), 0.3) * vTw * vFade;
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(uColA, uColB, vDim) * a * 1.6, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
  }

  setWorld(colorA: number, colorB: number, style: number): void {
    (this.mat.uniforms.uColA.value as THREE.Color).setHex(colorA);
    (this.mat.uniforms.uColB.value as THREE.Color).setHex(colorB);
    this.mat.uniforms.uStyle.value = style;
  }

  /** scroll = gefahrene Strecke (m), px = aktuelle Pixel-Ratio. */
  update(scroll: number, px: number): void {
    this.mat.uniforms.uScroll.value = scroll % TUNING.fx.ambient.depth;
    this.mat.uniforms.uPx.value = px;
  }
}
