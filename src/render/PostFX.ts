// Nachbearbeitung: Bloom (helle Stellen in Viertel-/Achtel-Auflösung weichgezeichnet),
// Radial-Blur beim Boost, Farbsaum beim Dimensionssprung, leichte Vignette. Ohne Zusatzmodule.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function pass(frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false });
}

const rt = (w: number, h: number, srgb = false): THREE.WebGLRenderTarget => {
  const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: srgb, type: THREE.UnsignedByteType });
  if (srgb) t.texture.colorSpace = THREE.SRGBColorSpace;
  t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter;
  t.texture.generateMipmaps = false;
  return t;
};

export class PostFX {
  enabled = true;
  /** 0..1: Radial-Blur (Boost). */
  radial = 0;
  /** 1 = Nacht (A), 0 = Tag (B): Tag bekommt weniger Belichtung und Bloom. */
  night = 1;
  /** Farbsaum-Stärke (klingt von selbst ab). */
  chroma = 0;
  private readonly scene: THREE.WebGLRenderTarget;
  private readonly bloomA: THREE.WebGLRenderTarget;
  private readonly bloomB: THREE.WebGLRenderTarget;
  private readonly wideA: THREE.WebGLRenderTarget;
  private readonly wideB: THREE.WebGLRenderTarget;
  private readonly quad: THREE.Mesh;
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly bright: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  private readonly comp: THREE.ShaderMaterial;
  private readonly copy: THREE.ShaderMaterial;
  private readonly size = new THREE.Vector2();

  constructor() {
    this.scene = rt(1, 1, true);
    this.bloomA = rt(1, 1);
    this.bloomB = rt(1, 1);
    this.wideA = rt(1, 1);
    this.wideB = rt(1, 1);
    this.bright = pass(
      `uniform sampler2D tDiffuse; uniform float uThreshold; uniform vec2 uTexel; varying vec2 vUv;
      void main() {
        // 4 Samples = sanftes Verkleinern
        vec3 c = texture2D(tDiffuse, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tDiffuse, vUv + uTexel * vec2(1.0, -1.0)).rgb
               + texture2D(tDiffuse, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tDiffuse, vUv + uTexel * vec2(1.0, 1.0)).rgb;
        c *= 0.25;
        float l = max(c.r, max(c.g, c.b));
        float k = smoothstep(uThreshold, uThreshold + 0.25, l);
        gl_FragColor = vec4(c * k, 1.0);
      }`,
      { tDiffuse: { value: null }, uThreshold: { value: TUNING.render.bloomThreshold }, uTexel: { value: new THREE.Vector2() } },
    );
    this.blur = pass(
      `uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227;
        c += (texture2D(tDiffuse, vUv + uDir * 1.385).rgb + texture2D(tDiffuse, vUv - uDir * 1.385).rgb) * 0.316;
        c += (texture2D(tDiffuse, vUv + uDir * 3.231).rgb + texture2D(tDiffuse, vUv - uDir * 3.231).rgb) * 0.070;
        gl_FragColor = vec4(c, 1.0);
      }`,
      { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } },
    );
    this.copy = pass(
      `uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = texture2D(tDiffuse, vUv); }`,
      { tDiffuse: { value: null } },
    );
    this.comp = pass(
      `uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tWide;
      uniform float uStrength; uniform float uRadial; uniform float uChroma; uniform float uSat; uniform float uContrast; uniform vec3 uShadowTint; uniform float uGrain; uniform float uTime; uniform float uExposure; varying vec2 vUv;
      void main() {
        vec2 dir = vUv - vec2(0.5, 0.55);
        vec3 c;
        if (uChroma > 0.0005) {
          vec2 o = dir * uChroma * 2.0;
          c = vec3(texture2D(tScene, vUv + o).r, texture2D(tScene, vUv).g, texture2D(tScene, vUv - o).b);
        } else {
          c = texture2D(tScene, vUv).rgb;
        }
        if (uRadial > 0.01) {
          // Radial-Blur: Rand verwischt in Richtung Bildmitte
          vec3 acc = c;
          for (int i = 1; i < 6; i++) acc += texture2D(tScene, vUv - dir * float(i) * 0.012 * uRadial).rgb;
          float edge = smoothstep(0.08, 0.5, length(dir));
          c = mix(c, acc / 6.0, edge);
        }
        c *= uExposure;
        c += (texture2D(tBloom, vUv).rgb + texture2D(tWide, vUv).rgb * 0.8) * uStrength;
        // weiche Schulter: Helles läuft nicht ins reine Weiß
        c = c / (1.0 + max(vec3(0.0), c - 0.75) * 0.9);
        c *= 1.0 - smoothstep(0.45, 0.95, length(dir * vec2(0.8, 1.0))) * 0.35;
        // Farbkorrektur: kräftiger, mehr Kontrast, Schatten leicht violett, feines Korn
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(vec3(0.0), mix(vec3(l), c, uSat));
        c = pow(c, vec3(uContrast));
        c += uShadowTint * (1.0 - smoothstep(0.0, 0.12, l));
        float n = fract(sin(dot(vUv * 913.7 + uTime, vec2(12.9898, 78.233))) * 43758.5453);
        c *= 1.0 + (n - 0.5) * uGrain;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
      {
        tScene: { value: this.scene.texture },
        tBloom: { value: this.bloomA.texture },
        tWide: { value: this.wideA.texture },
        uStrength: { value: TUNING.render.bloomStrength },
        uSat: { value: TUNING.render.saturation },
        uContrast: { value: TUNING.render.contrast },
        uShadowTint: { value: new THREE.Vector3(...TUNING.render.shadowTint) },
        uGrain: { value: TUNING.render.grain },
        uTime: { value: 0 },
        uExposure: { value: 1 },
        uRadial: { value: 0 },
        uChroma: { value: 0 },
      },
    );
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp);
    this.quad.frustumCulled = false;
  }

  private draw(r: THREE.WebGLRenderer, mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat;
    r.setRenderTarget(target);
    r.render(this.quad, this.cam);
  }

  private resizeIfNeeded(r: THREE.WebGLRenderer): void {
    r.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x);
    const h = Math.max(1, this.size.y);
    if (this.scene.width === w && this.scene.height === h) return;
    this.scene.setSize(w, h);
    const qw = Math.max(1, Math.round(w / 4));
    const qh = Math.max(1, Math.round(h / 4));
    this.bloomA.setSize(qw, qh);
    this.bloomB.setSize(qw, qh);
    this.wideA.setSize(Math.max(1, qw >> 1), Math.max(1, qh >> 1));
    this.wideB.setSize(Math.max(1, qw >> 1), Math.max(1, qh >> 1));
  }

  update(dt: number): void {
    this.comp.uniforms.uTime.value = (this.comp.uniforms.uTime.value + dt) % 10;
    this.chroma = Math.max(0, this.chroma - (dt * TUNING.render.chroma) / TUNING.render.chromaTime);
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    if (!this.enabled) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    this.resizeIfNeeded(r);
    r.setRenderTarget(this.scene);
    r.render(scene, camera);
    const autoClear = r.autoClear;
    r.autoClear = false;
    // Helle Stellen → Viertel-Auflösung, dann weichzeichnen
    this.bright.uniforms.tDiffuse.value = this.scene.texture;
    this.bright.uniforms.uThreshold.value = TUNING.render.bloomThreshold + (1 - this.night) * 0.25;
    this.bright.uniforms.uTexel.value.set(1 / this.scene.width, 1 / this.scene.height);
    this.draw(r, this.bright, this.bloomA);
    const bu = this.blur.uniforms;
    bu.tDiffuse.value = this.bloomA.texture;
    bu.uDir.value.set(1 / this.bloomA.width, 0);
    this.draw(r, this.blur, this.bloomB);
    bu.tDiffuse.value = this.bloomB.texture;
    bu.uDir.value.set(0, 1 / this.bloomA.height);
    this.draw(r, this.blur, this.bloomA);
    // Breiter Schein in Achtel-Auflösung
    this.copy.uniforms.tDiffuse.value = this.bloomA.texture;
    this.draw(r, this.copy, this.wideA);
    bu.tDiffuse.value = this.wideA.texture;
    bu.uDir.value.set(1 / this.wideA.width, 0);
    this.draw(r, this.blur, this.wideB);
    bu.tDiffuse.value = this.wideB.texture;
    bu.uDir.value.set(0, 1 / this.wideA.height);
    this.draw(r, this.blur, this.wideA);
    // Zusammensetzen
    this.comp.uniforms.uRadial.value = this.radial * TUNING.render.boostBlur;
    this.comp.uniforms.uChroma.value = this.chroma;
    const R = TUNING.render;
    this.comp.uniforms.uExposure.value = R.exposureDay + (1 - R.exposureDay) * this.night;
    this.comp.uniforms.uStrength.value = R.bloomStrength * (R.bloomDay + (1 - R.bloomDay) * this.night);
    this.draw(r, this.comp, null);
    r.autoClear = autoClear;
  }
}
