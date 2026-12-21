// WebGLRenderer, Kamera, Größe und Auto-Qualität.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING } from '../config/tuning';
import { AutoQuality } from './AutoQuality';
import { PostFX } from './PostFX';
import { DEBUG } from '../debug/Debug';

export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly quality: AutoQuality;
  readonly fx = new PostFX();

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    // Statistik über alle Passes eines Frames (Szene + Nachbearbeitung)
    this.renderer.info.autoReset = false;
    this.quality = new AutoQuality(window.devicePixelRatio || 1);
    this.renderer.setPixelRatio(this.quality.pixelRatio);
    this.renderer.setClearColor(PALETTE.background);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(TUNING.camera.fovMin, 1, 0.1, TUNING.world.viewDistance + TUNING.world.skyMargin);
    this.scene.fog = new THREE.Fog(PALETTE.background, TUNING.world.fogStart, TUNING.world.viewDistance);

    this.resize();
    window.addEventListener('resize', this.resize);
    window.visualViewport?.addEventListener('resize', this.resize);
  }

  resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private readonly warmScene = new THREE.Scene();
  /** Ziel fürs Vorkompilieren: Shader hängen vom Ausgabeformat ab – muss ein Puffer sein wie im Spiel, nicht der Bildschirm. */
  readonly warmTarget = new THREE.WebGLRenderTarget(4, 4);

  /**
   * Geometrien/Materialien schon jetzt auf die GPU laden und übersetzen (winziges, unsichtbares Bild),
   * damit beim ersten Auftauchen im Spiel nichts stockt. Licht und Nebel wie in der echten Szene.
   */
  warm(meshes: readonly THREE.Mesh[]): void {
    const w = this.warmScene;
    if (!w.children.length) {
      w.fog = this.scene.fog;
      for (const o of this.scene.children) if ((o as THREE.Light).isLight) w.add(o.clone());
    }
    for (const m of meshes) {
      m.frustumCulled = false;
      w.add(m);
    }
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.warmTarget);
    this.renderer.render(w, this.camera);
    this.renderer.setRenderTarget(prev);
    w.remove(...meshes);
  }

  render(realDt: number): void {
    if (this.quality.update(realDt)) {
      this.renderer.setPixelRatio(this.quality.pixelRatio);
      this.resize();
    }
    this.renderer.info.reset();
    this.fx.enabled = DEBUG.fx;
    this.fx.bloomOn = this.quality.bloom;
    this.fx.setSharp(this.quality.sharp);
    this.fx.render(this.renderer, this.scene, this.camera);
  }
}
