// Zustandsmaschine: boot → title → run (tutorial/gameover folgen).
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { Renderer } from '../render/Renderer';
import { PlayerModel } from '../player/PlayerModel';
import { Loop } from './Loop';
import { Events } from './Events';
import { DEBUG, DebugOverlay } from '../debug/Debug';
import { Screens } from '../ui/Screens';

export type GameState = 'boot' | 'title' | 'run' | 'gameover';

export class Game {
  state: GameState = 'boot';
  readonly events = new Events();
  private readonly gfx: Renderer;
  private readonly loop: Loop;
  private readonly player = new PlayerModel();
  private readonly screens: Screens;
  private readonly debug: DebugOverlay | null;
  private readonly grid: THREE.GridHelper;
  private readonly portal: THREE.Mesh;
  private t = 0;

  constructor(root: HTMLElement) {
    this.gfx = new Renderer(root);
    this.loop = new Loop(this.tick);
    this.loop.baseScale = DEBUG.slow;
    this.screens = new Screens(root);
    this.debug = DEBUG.debug ? new DebugOverlay(root) : null;

    const scene = this.gfx.scene;
    scene.add(new THREE.HemisphereLight(0xb088ff, 0x200830, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(3, 6, 4);
    scene.add(sun);

    // Boden-Raster als Platzhalter-Fahrbahn
    this.grid = new THREE.GridHelper(200, 100, 0x8a3cff, 0x3a1a6a);
    this.grid.position.set(0, -0.6, -60);
    scene.add(this.grid);

    // Portal am Horizont
    this.portal = new THREE.Mesh(
      new THREE.TorusGeometry(14, 1.2, 12, 48),
      new THREE.MeshBasicMaterial({ color: PALETTE.jetA, fog: false }),
    );
    this.portal.position.set(0, 8, -110);
    scene.add(this.portal);

    scene.add(this.player.root);
    this.gfx.camera.position.set(0, 1.6, 4.2);
    this.gfx.camera.lookAt(0, 0.3, 0);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.loop.stop();
      else this.loop.start();
    });
  }

  start(): void {
    this.setState('title');
    this.loop.start();
  }

  private setState(s: GameState): void {
    this.state = s;
    if (s === 'title') {
      this.screens.showTitle(() => this.setState('run'));
    } else if (s === 'run') {
      this.screens.hideAll();
      this.player.root.rotation.set(0, 0, 0);
    }
  }

  private tick = (dt: number, realDt: number): void => {
    this.t += dt;
    const p = this.player.root;
    if (this.state === 'title') {
      // Board dreht und schwebt
      p.rotation.y += dt * 0.8;
      p.position.y = Math.sin(this.t * 2) * 0.12;
    } else if (this.state === 'run') {
      p.position.y = Math.sin(this.t * 3) * 0.04;
      p.rotation.z = Math.sin(this.t * 1.3) * 0.08;
      // Raster läuft auf den Spieler zu (Platzhalter für Fahrt)
      this.grid.position.z = -60 + ((this.t * 20) % 2);
    }
    // Portal pulsiert zwischen A- und B-Farbe
    const mat = this.portal.material as THREE.MeshBasicMaterial;
    mat.color.setHex(Math.sin(this.t * 1.5) > 0 ? PALETTE.jetA : PALETTE.jetB);
    this.portal.rotation.z += dt * 0.3;

    this.player.update(dt);
    this.gfx.render(realDt);
    if (this.debug) {
      const info = this.gfx.renderer.info.render;
      this.debug.set('State', this.state);
      this.debug.update(realDt, { calls: info.calls, triangles: info.triangles, pixelRatio: this.gfx.quality.pixelRatio });
    }
  };
}
