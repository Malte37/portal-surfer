// Zustandsmaschine: boot → title → run (tutorial/gameover folgen).
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING, SECONDS_PER_BEAT } from '../config/tuning';
import { Renderer } from '../render/Renderer';
import { CameraRig } from '../render/CameraRig';
import { SpeedLines } from '../render/SpeedLines';
import { JetParticles } from '../render/Particles';
import { PlayerModel } from '../player/PlayerModel';
import { Player } from '../player/Player';
import { Track } from '../world/Track';
import { ObstacleField } from '../world/ObstacleField';
import { TestSpawner } from '../world/TestSpawner';
import { collides } from '../world/Collision';
import { Gestures, type Gesture } from '../input/Gestures';
import { Loop } from './Loop';
import { Events } from './Events';
import { DEBUG, DebugOverlay } from '../debug/Debug';
import { Screens } from '../ui/Screens';
import { Hud } from '../ui/Hud';

export type GameState = 'boot' | 'title' | 'run' | 'gameover';

const RAD = Math.PI / 180;
const CHUNK_SECONDS = TUNING.chunk.beats * SECONDS_PER_BEAT;

export class Game {
  state: GameState = 'boot';
  readonly events = new Events();
  private readonly gfx: Renderer;
  private readonly loop: Loop;
  private readonly model = new PlayerModel();
  private readonly player = new Player();
  private readonly track = new Track();
  private readonly obstacles = new ObstacleField();
  private readonly spawner: TestSpawner;
  private readonly rig: CameraRig;
  private readonly speedLines = new SpeedLines();
  private readonly jets = new JetParticles();
  private readonly screens: Screens;
  private readonly hud: Hud;
  private readonly debug: DebugOverlay | null;
  private readonly portal: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private t = 0;
  private runTime = 0;
  private speed = 0;
  private distance = 0;
  private crashes = 0;

  constructor(root: HTMLElement) {
    this.gfx = new Renderer(root);
    this.rig = new CameraRig(this.gfx.camera);
    this.loop = new Loop(this.tick);
    this.loop.baseScale = DEBUG.slow;
    this.screens = new Screens(root);
    this.hud = new Hud(root);
    this.debug = DEBUG.debug ? new DebugOverlay(root) : null;
    this.spawner = new TestSpawner((type, lanes, length) =>
      this.obstacles.spawn(type, lanes, length, -TUNING.testSpawner.spawnDistance),
    );

    const scene = this.gfx.scene;
    scene.add(new THREE.HemisphereLight(0xb088ff, 0x200830, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(3, 6, 4);
    scene.add(sun);

    // Portal am Horizont
    this.portal = new THREE.Mesh(
      new THREE.TorusGeometry(30, 2, 12, 48),
      new THREE.MeshBasicMaterial({ color: PALETTE.jetA, fog: false }),
    );
    this.portal.position.set(0, 18, -TUNING.world.viewDistance - 10);
    scene.add(this.portal);

    // Blob-Schatten statt Echtzeitschatten
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.set(0.8, 1.6, 1);

    scene.add(this.track.root, this.obstacles.root, this.shadow, this.model.root, this.speedLines.mesh, this.jets.mesh);

    const gestures = new Gestures(this.onGesture);
    gestures.attach(root);
    window.addEventListener('keydown', (e) => {
      const map: Record<string, Gesture> = { ArrowLeft: 'swipeL', ArrowRight: 'swipeR', ArrowUp: 'swipeUp', ArrowDown: 'swipeDown', ' ': 'tap' };
      const g = map[e.key];
      if (g) this.onGesture(g);
    });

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
      this.hud.show(false);
      this.screens.showTitle(() => this.setState('run'));
    } else if (s === 'run') {
      this.screens.hideAll();
      this.startRun();
    }
  }

  private startRun(): void {
    this.player.reset();
    this.obstacles.clear();
    this.spawner.reset();
    this.runTime = 0;
    this.distance = 0;
    this.crashes = 0;
    this.model.board.rotation.set(0, 0, 0);
    this.hud.setCrashes(0);
    this.hud.show(true);
  }

  private onGesture = (g: Gesture): void => {
    if (this.state !== 'run') return;
    const p = this.player;
    if (g === 'swipeL') p.move(-1);
    else if (g === 'swipeR') p.move(1);
    else if (g === 'swipeUp') p.jump();
    else if (g === 'swipeDown') p.down();
    // 'tap' = Dimensionssprung (M2)
  };

  /** Grundtempo nach Spielzeit (in M3 pro Chunk). */
  private baseSpeed(): number {
    if (DEBUG.speed !== null) return DEBUG.speed;
    const s = TUNING.speed;
    return Math.min(s.max, s.start + (this.runTime / CHUNK_SECONDS) * s.perChunk);
  }

  private tick = (dt: number, realDt: number): void => {
    this.t += dt;
    if (this.state === 'run') this.updateRun(dt);
    else this.updateTitle(dt);

    // Portal pulsiert zwischen A- und B-Farbe
    (this.portal.material as THREE.MeshBasicMaterial).color.setHex(Math.sin(this.t * 1.5) > 0 ? PALETTE.jetA : PALETTE.jetB);
    this.portal.rotation.z += dt * 0.3;

    this.gfx.render(realDt);
    if (this.debug) {
      const info = this.gfx.renderer.info.render;
      this.debug.set('State', this.state);
      this.debug.set('Speed', this.speed.toFixed(1));
      this.debug.set('Lane', this.player.lane);
      this.debug.update(realDt, { calls: info.calls, triangles: info.triangles, pixelRatio: this.gfx.quality.pixelRatio });
    }
  };

  private updateTitle(dt: number): void {
    const b = this.model.board;
    b.rotation.y += dt * 0.8;
    this.model.root.position.set(0, 0.5 + Math.sin(this.t * 2) * 0.12, 0);
    this.shadow.position.set(0, 0.02, 0);
    this.model.update(dt);
    this.model.updateNozzles();
    this.jets.update(dt, 0, this.model.nozzleWorld, false);
    this.speedLines.update(dt, 0);
    const cam = this.gfx.camera;
    cam.position.set(0, 2.2, 4.8);
    cam.lookAt(0, 0.6, 0);
  }

  private updateRun(dt: number): void {
    const p = this.player;
    this.runTime += dt;
    p.update(dt);
    this.speed = this.baseSpeed() * p.speedFactor;
    const dz = this.speed * dt;
    this.distance += dz;

    this.track.advance(dz);
    this.obstacles.advance(dz);
    this.spawner.update(dt, this.speed);

    // Kollision
    const probe = { lane: p.occupiedLane, y: p.y };
    for (const o of this.obstacles.active) {
      if (o.hit || !collides(probe, o)) continue;
      o.hit = true;
      if (!DEBUG.god && p.crash()) {
        this.crashes++;
        this.rig.crash();
        this.hud.flashCrash();
        this.hud.setCrashes(this.crashes);
        this.events.emit('crash', undefined);
      }
    }

    // Darstellung
    const hover = 0.35 + Math.sin(this.t * 6) * 0.03;
    this.model.root.position.set(p.x, p.y + hover, 0);
    const b = this.model.board;
    if (p.tumble > 0) {
      const k = 1 - p.tumble / TUNING.crash.tumble;
      b.rotation.set(Math.sin(k * Math.PI) * 0.6, k * Math.PI * 2, Math.sin(k * Math.PI * 2) * 0.4);
    } else {
      b.rotation.set(THREE.MathUtils.clamp(p.vy * 0.03, -0.3, 0.3), 0, -p.tilt * RAD);
    }
    this.model.root.visible = p.invulnerable <= 0 || p.tumble > 0 || Math.floor(this.t * 16) % 2 === 0;
    this.shadow.position.set(p.x, 0.02, 0.2);
    const sh = Math.max(0.3, 1 - p.y / 3);
    this.shadow.scale.set(0.8 * sh, 1.6 * sh, 1);

    this.model.update(dt, 0.8 + (this.speed / TUNING.speed.max) * 0.8);
    this.model.updateNozzles();
    this.jets.update(dt, this.speed, this.model.nozzleWorld, true);
    this.speedLines.update(dt, this.speed);
    this.rig.update(dt, p.x, p.y, this.speed);
    this.hud.setDistance(this.distance);
  }
}
