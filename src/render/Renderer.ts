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
    this.renderer.setPixelRatio(this.quality.maxPixelRatio);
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

  /**
   * Als App vom Homescreen meldet iOS manchmal eine Höhe ohne die Statusleiste – unten bliebe ein schwarzer Streifen.
   * Dann die echte Bildschirmhöhe nehmen; die Anzeigen (--ih) bleiben im gemeldeten Bereich und so immer sichtbar.
   */
  private fullHeight(w: number): number {
    const inner = window.innerHeight;
    const nav = navigator as Navigator & { standalone?: boolean };
    const app = nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
    const missing = window.screen.height - inner;
    const h = app && inner > w && window.screen.width === w && missing > 0 && missing < TUNING.render.maxMissingHeight ? window.screen.height : inner;
    const style = document.documentElement.style;
    style.setProperty('--fh', `${h}px`);
    style.setProperty('--ih', `${inner}px`);
    return h;
  }

  resize = (): void => {
    const w = window.innerWidth;
    const h = this.fullHeight(w);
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
    this.quality.update(realDt);
    this.renderer.info.reset();
    this.fx.enabled = DEBUG.fx;
    this.fx.bloomOn = this.quality.bloom;
    this.fx.scale = this.quality.scale;
    this.fx.render(this.renderer, this.scene, this.camera);
  }
}
