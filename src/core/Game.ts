// Zustandsmaschine: boot → title → intro (Portal-Start) → run → dying → gameover/victory.
import * as THREE from 'three';
import { PALETTE } from '../config/palette';
import { TUNING, SECONDS_PER_BEAT } from '../config/tuning';
import { Renderer } from '../render/Renderer';
import { Rift, RIFT_LAYER } from '../render/Rift';
import { ShiftFX } from '../render/ShiftFX';
import { CameraRig } from '../render/CameraRig';
import { SpeedLines } from '../render/SpeedLines';
import { JetParticles } from '../render/Particles';
import { JetTrail } from '../render/JetTrail';
import { Ambient } from '../render/Ambient';
import { GroundFog } from '../render/GroundFog';
import { Powers, POWER_NAMES } from '../player/Powers';
import { skinViews, setSkinInk, setSkinRim, skinGhostMaterial, skinUniforms } from '../render/skin';
import type { PowerKind } from '../world/PickupField';
import { DimensionWave } from '../render/materials';
import { BendDriver, bendMaterial, bendTree, bendUniforms, rollAt } from '../render/bend';
import { Backdrop } from '../render/Backdrop';
import { Scenery } from '../world/Scenery';
import { CAST_KINDS, PlayerModel } from '../player/PlayerModel';
import { Player } from '../player/Player';
import { Track } from '../world/Track';
import { ObstacleField, type Obstacle } from '../world/ObstacleField';
import { PickupField, interact, type PickupProbe } from '../world/PickupField';
import { Boost } from '../player/Boost';
import { Spawner } from '../world/Spawner';
import { ALL_CHUNKS, ChunkLibrary, isFair } from '../world/ChunkLibrary';
import { isFinale, roleOf, roundAtBeat, roundStartBeat, CHUNKS_PER_ROUND, PORTAL_SLOT } from '../world/RunPlan';
import type { ChunkItem } from '../world/Chunk';
import { ShardField } from '../world/ShardField';
import { Gates } from '../world/Gates';
import { Ducks } from '../world/Ducks';
import { Counters } from '../world/Counters';
import { StrikeGates } from '../world/StrikeGates';
import { BeatClock } from '../audio/BeatClock';
import { AudioEngine } from '../audio/AudioEngine';
import { collides, inDim, isFree, obstacleLength, otherDim, type PlayerProbe } from '../world/Collision';
import { WorldPlan, UPCOMING_WORLDS, WORLDS, type PlayMode } from '../world/worlds';
import { hazardCrumble, hazardStyle } from '../render/hazards';
import type { WorldConfig } from '../world/worlds/WorldConfig';
import { DimensionSystem, forcingThreat, isPerfectTime } from '../dimension/DimensionSystem';
import { Gestures, type Gesture } from '../input/Gestures';
import { Intro } from './Intro';
import { RiftRide } from './RiftRide';
import { Loop } from './Loop';
import { Events } from './Events';
import { DEBUG, DebugOverlay } from '../debug/Debug';
import { clockText, Screens } from '../ui/Screens';
import { Hud } from '../ui/Hud';
import type { Look } from '../config/looks';
import { Closet } from '../ui/Closet';
import { Save } from '../save/Save';
import { BossRig } from '../world/BossRig';
import { Boss, BOSS_PHASES } from '../world/Boss';
import { Collapse } from '../world/Collapse';

export type GameState = 'boot' | 'title' | 'intro' | 'run' | 'dying' | 'gameover' | 'victory';

const RAD = Math.PI / 180;
const DT = TUNING.dimension;
const hex = (n: number): string => '#' + n.toString(16).padStart(6, '0');

export class Game {
  state: GameState = 'boot';
  readonly events = new Events();
  /** Spielmodus: free = Welten zufällig hintereinander, level = nur eine Welt. */
  private mode: PlayMode = 'free';
  private levelWorld: string | null = null;
  private plan = new WorldPlan('free', DEBUG.world);
  private world: WorldConfig = this.plan.at(0);
  private rollAmp = 0;
  private rollDist = 0;
  private readonly libs = new Map<string, ChunkLibrary>();
  /** Welten, deren Geometrie noch vorgebaut werden muss (auf dem Startbildschirm). */
  private prepQueue: { world: string; run: () => void }[] = [];
  private prepWait = 0;
  private readonly gfx: Renderer;
  private readonly loop: Loop;
  private readonly model = new PlayerModel();
  private readonly player = new Player();
  private readonly dim = new DimensionSystem();
  private readonly save = new Save();
  private readonly collapse = new Collapse();
  private readonly wave = new DimensionWave();
  private readonly track: Track;
  private readonly obstacles: ObstacleField;
  private readonly pickups = new PickupField(this.world);
  private readonly shards = new ShardField(this.world);
  private readonly gates: Gates;
  /** Splitter in diesem Run. */
  private shardCount = 0;
  private readonly boost = new Boost();
  private readonly pickProbe: PickupProbe = { lane: 1, y: 0, airborne: false, prevY: 0, vy: 0, lift: false };
  private readonly powers = new Powers();
  /** Leuchthülle ums Board (Farbe je Power-up) und das Zweite Ich (Geisterkopie der Figur). */
  private readonly aura: THREE.Mesh;
  private readonly auraMat: THREE.ShaderMaterial;
  private readonly echo: THREE.Object3D;
  private readonly echoPairs: [THREE.Object3D, THREE.Object3D][] = [];
  private echoFade = 0;
  private readonly sparks = new JetParticles();
  private prevY = 0;
  private grindTime = 0;
  /** Boardslide-Drehung 0..1 (Brett quer auf der Rail). */
  private slide = 0;
  /** „Neuer Rekord“ in diesem Run schon gezeigt. */
  private recordShown = false;
  /** Trick-Namen im aktuellen Sprung (für das Popup). */
  private readonly tricks: string[] = [];
  private lastLaneFrom = -1;
  private lastLaneChange = -99;
  private grinding = false;
  /** Seitenwand: zuletzt benutzte Seite (für das Zurückneigen), Zeit an der Wand. */
  private wallSide = 0;
  private wallTime = 0;
  /** Hinweis „an die Wand wischen“: in den ersten Runs je einmal. */
  private grindSpark = 0;
  private boostHints = 0;
  /** Aktuelle Runde (0 = erste). */
  private round = 0;
  /** Farbdrehung des Himmels pro Runde. */
  private hue = 0;
  /** Riss zwischen den Welten: Fahrplan, Optik und der Weg, den er der Musik gerade voraus ist (m). */
  private readonly ride = new RiftRide();
  private readonly rift = new Rift();
  private rideOffset = 0;
  private riftStage = 0;
  private readonly bufSize = new THREE.Vector2();
  /** Zuletzt angekündigte Welt (Popup mit Weltnamen beim ersten Betreten). */
  private worldShown = '';
  /** Pause (App-Wechsel oder Pause-Knopf); Countdown > 0 = gleich geht es weiter. */
  private paused = false;
  private resumeIn = 0;
  private readonly spawner: Spawner;
  private readonly clock = new BeatClock();
  private readonly audio = new AudioEngine();
  private audioTick = 0;
  private readonly rig: CameraRig;
  private readonly speedLines = new SpeedLines();
  private readonly jets = new JetParticles();
  private readonly trail = new JetTrail();
  /** Noch so viele Bilder zeichnen, obwohl Pause ist (danach steht das Bild). */
  private pauseDraws = 0;
  private touchedAt = 0;
  private readonly screens: Screens;
  private readonly hud: Hud;
  private readonly closet: Closet;
  /** Titelbild: Kamera-Einstellung, Drehung der Figur, geglätteter Ort und Blickpunkt. */
  private view: keyof typeof TUNING.title.views = 'title';
  private turn = 0;
  private readonly viewPos = new THREE.Vector3();
  private readonly viewLook = new THREE.Vector3();
  /** Startanimation: Zeitplan und Ausgangslage von Kamera und Figur. */
  private readonly intro = new Intro();
  private readonly introCam = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60, yaw: 0, y: 0 };
  /** Boss ist frisch erwacht, Gebrüll und Banner kommen erst bei der Landung. */
  private bossFresh = false;
  private readonly debug: DebugOverlay | null;
  private readonly scenery = new Scenery(this.world);
  private readonly backdrop = new Backdrop(this.world);
  private readonly bossRig = new BossRig();
  /** Zeitlupe nach dem Todestreffer (s in echt). */
  private bossSlow = 0;
  /** „BOSS BESIEGT!“ erst, wenn man die Explosion gesehen hat (s). */
  private bossPopup = 0;
  /** Konter-Tore und Lichtspeere. */
  private readonly strikes = new StrikeGates();
  private readonly counters = new Counters();
  private readonly ducks = new Ducks();
  /** Easter Eggs: letzte Tipps (Schwindel), verpasste Tore in Folge, Titel-Salto, Dickkopf. */
  private readonly tapTimes = new Float32Array(TUNING.eggs.dizzyTaps);
  private tapAt = 0;
  private missRow = 0;
  private titleFlip = 0;
  private bigHead = false;
  /** Zuletzt gezeigte Konter-Art (kommt nicht zweimal hintereinander). */
  private castAt = 0;
  /** Sieg im Boss-Level: Bildschirm in … s (0 = nein). */
  private victoryIn = 0;
  /** Abgesprungene Panzerstufen, die schon zu sehen waren. */
  private brokenShown = 0;
  /** Finale / „Jetzt!“ in diesem Kampf schon angesagt. */
  private finaleShown = false;
  /** Portal am Rundenende, das wegfällt, weil er noch lebt (Beat, Tempo). */
  private readonly heldPortal: { item: ChunkItem | null; beat: number; speed: number } = { item: null, beat: 0, speed: 0 };
  private readonly bend = new BendDriver();
  private ambient!: Ambient;
  private readonly groundFog = new GroundFog();
  private ambientZ = 0;
  private nightFrom = 1;
  private nightTo = 1;
  private night = 1;
  private airPose = 0;
  private grabPose = 0;
  private readonly shadow: THREE.Mesh;
  private readonly hemi: THREE.HemisphereLight;
  private readonly fog: THREE.Fog;
  private readonly probe: PlayerProbe = { lane: 1, y: 0 };
  // Farben für die Überblendung von Himmel/Nebel/Licht
  private readonly colFrom = { sky: new THREE.Color(), fog: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color() };
  private readonly colTo = { sky: new THREE.Color(), fog: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color() };
  private readonly tmpCol = new THREE.Color();
  private readonly tmpV = new THREE.Vector3();
  private readonly tmpH = new THREE.Vector3();
  private readonly shiftFx = new ShiftFX();
  private readonly origin = new THREE.Vector3();
  private t = 0;
  private runTime = 0;
  private speed = 0;
  private distance = 0;
  private crashes = 0;
  private readonly boss = new Boss();
  /** Salto-Fortschritt 0..1 während des Sprungs. */
  private flip = 0;
  private perfectSlowmo = 0;
  private jetFlicker = 0;
  private perfects = 0;
  private style = 0;
  private combo = 1;
  private maxCombo = 1;
  private dying = 0;

  constructor(private readonly root: HTMLElement) {
    this.gfx = new Renderer(root);
    this.fog = this.gfx.scene.fog as THREE.Fog;
    this.rig = new CameraRig(this.gfx.camera);
    this.loop = new Loop(this.tick);
    this.loop.baseScale = DEBUG.slow;
    this.screens = new Screens(root);
    this.hud = new Hud(root);
    this.closet = new Closet(root, this.save, {
      view: (v) => {
        this.view = v;
        this.turn = 0;
        // Drehwinkel auf eine Umdrehung kürzen, damit er auf kurzem Weg nach vorn schaut
        const r = this.model.body.rotation;
        r.y = Math.PI + Math.atan2(Math.sin(r.y - Math.PI), Math.cos(r.y - Math.PI));
      },
      dress: (look) => this.dress(look),
      turn: (rad) => (this.turn += rad),
      sound: () => this.audio.sfx?.uiClick(),
      close: () => {
        this.view = 'title';
        this.showMenu();
      },
    });
    this.model.dress(this.save.data.look);
    this.debug = DEBUG.debug ? new DebugOverlay(root) : null;
    this.track = new Track(this.world);
    this.obstacles = new ObstacleField(this.world);
    this.spawner = new Spawner(
      (index) => this.libFor(index),
      // Im Sog und nach dem Katapult ist die Strecke der Musik kurz voraus oder hinterher
      (item, beatsAhead, speed) => this.spawnItem(item, beatsAhead - this.rideOffset / (SECONDS_PER_BEAT * speed), speed),
      (index) => this.chunkSpeed(index),
      Math.random,
      DEBUG.chunk,
    );

    this.spawner.trail = DEBUG.shards;
    if (DEBUG.boss) this.spawner.bossRound = (round) => (this.plan.at(round) === this.world && this.boss.active && !this.boss.alive ? -2 : this.plan.bossRound(round));
    this.gates = new Gates(this.world, this.obstacles.skinMaterialBoth);
    this.spawner.onChunk = (sc, ahead) => {
      if (DEBUG.gates && !sc.def.id.endsWith('_portal')) this.gates.spawn(this.rideOffset - ahead * SECONDS_PER_BEAT * sc.speed);
    };

    const scene = this.gfx.scene;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1.2);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(3, 6, 4);
    scene.add(sun);

    scene.add(this.rift.root, this.shiftFx.root);

    // Blob-Schatten statt Echtzeitschatten
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.set(0.8, 1.6, 1);

    this.sparks.setColor(0xffc23a);
    scene.add(this.sparks.mesh);
    scene.add(this.track.root, this.obstacles.root, this.pickups.root, this.shards.mesh, this.gates.root, this.strikes.root, this.counters.root, this.ducks.mesh, this.shadow, this.model.root, this.speedLines.mesh, this.jets.mesh, this.trail.mesh);
    scene.add(this.backdrop.sky, this.backdrop.skyline, this.scenery.root, this.bossRig.root, ...this.bossRig.worldParts);
    this.ambient = new Ambient(this.world.A.edge, this.world.B.edge);
    scene.add(this.ambient.points, this.groundFog.mesh);
    // Power-up-Optik
    this.auraMat = skinGhostMaterial(0xffffff, 'any');
    this.aura = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), this.auraMat);
    this.aura.visible = false;
    this.echo = this.model.root.clone(true);
    const echoMat = skinGhostMaterial(TUNING.power.colors[0], 'any');
    echoMat.uniforms.uOpacity.value = 0.04;
    echoMat.uniforms.uRimK.value = 0.5;
    this.echo.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = echoMat;
    });
    const src: THREE.Object3D[] = [];
    const dst: THREE.Object3D[] = [];
    this.model.root.traverse((o) => src.push(o));
    this.echo.traverse((o) => dst.push(o));
    for (let i = 1; i < src.length && i < dst.length; i++) this.echoPairs.push([src[i], dst[i]]);
    this.echo.visible = false;
    scene.add(this.aura, this.echo);
    // Im Riss-Raum sieht die Kamera nur Licht und Figur; die feste Figur wird erst nach dem Riss gezeichnet
    for (const o of [this.hemi, sun, this.model.root, this.jets.mesh, this.trail.mesh, this.sparks.mesh, this.aura, this.echo, this.shiftFx.root]) o.traverse((x) => x.layers.enable(RIFT_LAYER));
    this.model.root.traverse((x) => (x.renderOrder = 20));
    // Kurven/Hügel: alle Welt-Materialien biegen (Figur, Partikel, Speedlines nicht – sie sind nah)
    bendTree(this.track.root);
    bendMaterial(this.shadow.material as THREE.Material);
    this.obstacles.bend();
    this.pickups.bend();
    this.bend.reset();
    this.applyWorld(this.world);
    this.applyDimInstant('A');
    this.prewarm();
    this.queueWorldPrep();

    // Audio: Tone.js und Lobby-Musik im Hintergrund vorbereiten, bei jeder Berührung freischalten/fortsetzen
    setTimeout(() => this.audio.preload(), 300);
    setTimeout(() => this.audio.lobby.prepare(), 500);
    this.audio.listen();
    root.addEventListener('pointerdown', () => (this.touchedAt = performance.now()), { capture: true });
    window.addEventListener('resize', () => (this.pauseDraws = 3));
    this.audio.setVolumes(this.save.data.settings.music, this.save.data.settings.sfx);
    this.clock.setSource(() => this.audio.music?.time() ?? null);
    this.audio.onReady = () => {
      this.audio.music!.syncSource = () => this.clock.time;
      // Jede Welt hat ihren Song; Teil richtet sich nach dem wievielten Besuch
      this.audio.music!.songFor = (round) => ({ id: this.plan.at(round).id, visit: this.plan.visit(round), boss: Math.max(0, this.plan.bossRound(round)) });
      // Erster Run: Musik setzt an der aktuellen Stelle ein
      if (this.state === 'run') this.audio.music!.start(this.dim.active, this.clock.time);
    };

    const gestures = new Gestures(this.onGesture);
    gestures.attach(root);
    window.addEventListener('keydown', (e) => {
      const map: Record<string, Gesture> = { ArrowLeft: 'swipeL', ArrowRight: 'swipeR', ArrowUp: 'swipeUp', ArrowDown: 'swipeDown', ' ': 'tap' };
      const g = map[e.key];
      if (g) this.onGesture(g);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.state === 'run') this.pause();
        this.loop.stop();
        this.audio.suspend();
      } else {
        // Im Lauf: Pause-Bildschirm, erst nach Tippen + Countdown geht es weiter
        if (!this.paused) this.audio.resume();
        this.pauseDraws = 3;
        this.loop.start();
      }
    });
    this.hud.onPause = () => {
      if (this.state === 'run' && !this.paused) this.pause();
    };
  }

  /** Alle Shader vorab kompilieren (sonst ruckelt es, wenn ein Hindernis zum ersten Mal auftaucht). */
  private prewarm(): void {
    const r = this.gfx.renderer;
    const scene = this.gfx.scene;
    const cam = this.gfx.camera;
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    // Wie im Spiel in einen Puffer rendern – für den Bildschirm entstünden andere (nutzlose) Shader-Varianten
    r.setRenderTarget(this.gfx.warmTarget);
    r.compile(scene, cam);
    // Wechsel-Materialien (Geist/Massiv/Riss) an passenden Meshes kompilieren
    let skinProbe: THREE.Mesh | null = null;
    let plainProbe: THREE.Mesh | null = null;
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.geometry.attributes.aPack) skinProbe ??= m;
      else plainProbe ??= m;
    });
    for (const mat of [...this.obstacles.materials(), ...this.pickups.materials()]) {
      const probe = (mat instanceof THREE.MeshToonMaterial || mat instanceof THREE.ShaderMaterial ? skinProbe : plainProbe) as THREE.Mesh | null;
      if (!probe) continue;
      const prev = probe.material;
      probe.material = mat;
      r.compile(probe, cam, scene);
      probe.material = prev;
    }
    r.setRenderTarget(null);
    for (const o of hidden) o.visible = false;
    // Nachbearbeitung einmal durchlaufen lassen
    this.gfx.render(0);
  }

  /** Spiel anhalten: Pause-Bildschirm, Musik steht. */
  private pause(): void {
    if (this.paused || !DEBUG.autoPause) return;
    this.paused = true;
    this.pauseDraws = 2;
    this.root.classList.add('is-paused');
    this.resumeIn = 0;
    this.audio.suspend();
    this.screens.showPause({
      resume: () => {
        this.resumeIn = TUNING.pause.countdown;
        // Ton schon im Handler wecken (iPhone-Regel), die Musik folgt nach dem Countdown
        this.audio.wake();
      },
      restart: () => this.quitRun(true),
      menu: () => this.quitRun(false),
    });
  }

  /** Countdown nach dem Tippen, dann weiter. */
  private updatePause(realDt: number): void {
    if (this.resumeIn <= 0) return;
    this.resumeIn -= realDt;
    this.screens.setPauseCount(Math.ceil(this.resumeIn));
    if (this.resumeIn <= 0) {
      this.paused = false;
      this.root.classList.remove('is-paused');
      this.screens.hidePause();
      this.audio.resume();
    }
  }

  /** Aus der Pause heraus aufhören: Punkte zählen trotzdem, dann neu starten oder ins Menü. */
  private quitRun(again: boolean): void {
    this.bank();
    this.paused = false;
    this.resumeIn = 0;
    this.root.classList.remove('is-paused');
    this.screens.hidePause();
    this.silence(0.3);
    this.audio.resume();
    this.audio.sfx?.uiClick();
    this.hud.show(false);
    if (again) this.again();
    else this.setState('title');
  }

  /** Alle Dauertöne und die Spielmusik beenden. */
  private silence(fade?: number): void {
    const { sfx, music } = this.audio;
    sfx?.stopRiser();
    sfx?.setJet(0, false);
    sfx?.setGrind(false);
    sfx?.setCollapse(100, false);
    music?.setBoost(false);
    music?.stop(fade);
    this.boost.time = 0;
    this.hud.setCue(0, '#fff');
    this.hud.setHint(false, '#fff');
  }

  /** Ergebnis eintragen (Rekord, Splitter). Boss-Level: keine Punkte-Rekorde. */
  private bank(): boolean {
    if (this.bossLevel) {
      this.save.write();
      return false;
    }
    return this.mode === 'level' && this.levelWorld ? this.save.submitLevel(this.levelWorld, this.score, this.distance) : this.save.submitRun(this.score, this.distance, 0);
  }

  private get bossLevel(): boolean {
    return this.mode === 'level' && DEBUG.boss && this.world.boss !== undefined;
  }

  /** Aussehen anziehen; das Zweite Ich trägt dasselbe. */
  private dress(look: Look): void {
    this.model.dress(look);
    for (const [a, b] of this.echoPairs) {
      b.visible = a.visible;
      if ((a as THREE.Mesh).isMesh) (b as THREE.Mesh).geometry = (a as THREE.Mesh).geometry;
    }
  }

  start(): void {
    this.setState('title');
    this.loop.start();
  }

  private setState(s: GameState): void {
    this.state = s;
    if (s === 'title') {
      this.screens.hideAll();
      this.closet.hide();
      this.hud.show(false);
      this.resetStage();
      // Titel zeigt schon die (zufällige) Startwelt des nächsten freien Spiels
      this.plan = new WorldPlan('free', DEBUG.world);
      this.setWorld(this.plan.at(0));
      this.applyDimInstant('A');
      this.view = 'title';
      this.viewPos.set(0, 0, 0);
      this.audio.lobby.set(true);
      this.showMenu();
    } else if (s === 'run') {
      this.screens.hideAll();
    } else if (s === 'dying') {
      // Der Kollaps verschluckt dich
      this.dying = TUNING.collapse.swallowTime;
      this.screens.showSwallow();
      this.audio.sfx?.gameOver();
      this.silence();
    } else if (s === 'victory') {
      this.loop.timeScale = 1;
      this.hud.show(false);
      this.silence(1.6);
      this.audio.sfx?.victory();
      const b = this.boss;
      const best = this.save.data.bossBest?.time ?? 0;
      const record = this.save.submitBoss(b.time, b.grade);
      this.screens.showVictory({ boss: this.world.boss ?? '', time: b.time, hits: b.hits, offered: b.offered, crashes: b.crashes, grade: b.grade, record, best }, ...this.overButtons());
    } else if (s === 'gameover') {
      this.loop.timeScale = 1;
      this.audio.sfx?.setCollapse(100, false);
      this.hud.show(false);
      const score = this.score;
      const prevBest = this.save.best(this.levelWorld);
      // Boss-Level: keine Punkte-Rekorde, sondern wie weit der Kampf war
      const fight = this.bossLevel ? { phase: this.phaseTitle(), left: this.boss.hp, hits: this.boss.hits, offered: this.boss.offered, time: this.boss.time } : undefined;
      const record = this.bank();
      this.screens.showGameOver(
        { score, distance: this.distance, world: `${this.mode === 'level' ? 'Level ' : ''}${this.world.name} · Runde ${this.round + 1}`, record, best: prevBest, perfects: this.perfects, maxCombo: this.maxCombo, shards: this.shardCount, fight },
        ...this.overButtons(),
      );
    }
  }

  /** Nochmal (gleicher Modus, im freien Spiel neue zufällige Reihenfolge) / Menü. */
  private overButtons(): [() => void, () => void] {
    return [
      () => {
        this.audio.sfx?.uiClick();
        this.again();
      },
      () => {
        this.audio.sfx?.uiClick();
        this.setState('title');
      },
    ];
  }

  /** Noch ein Lauf im gleichen Modus (kurze Startanimation). */
  private again(): void {
    this.plan = this.mode === 'level' ? new WorldPlan('level', this.levelWorld) : new WorldPlan('free', DEBUG.world);
    this.launch(true);
  }

  /** Startmenü zeigen (Rekorde und Splitter aktuell). */
  private showMenu(): void {
    this.screens.onPoke = DEBUG.eggs ? (n) => this.pokeHero(n) : null;
    this.screens.onCloset = () => {
      this.audio.sfx?.uiClick();
      this.closet.show();
    };
    this.screens.showTitle(
      { freeBest: this.save.data.bestScore, shards: this.save.data.shards, upcoming: UPCOMING_WORLDS, worlds: WORLDS.map((w) => ({ id: w.id, name: w.name, nameB: w.nameB, best: this.save.best(w.id), color: hex(w.A.edge), colorB: hex(w.B.edge), note: w.boss ? this.bossNote() : undefined })) },
      (world) => {
        this.audio.sfx?.uiClick();
        this.mode = world ? 'level' : 'free';
        this.levelWorld = world;
        // Freies Spiel startet in der Welt, die schon im Titel zu sehen ist
        if (world) this.plan = new WorldPlan('level', world);
        this.launch(false);
      },
    );
  }

  /** Bühne leer räumen: nichts vom letzten Lauf darf im Titelbild hängen bleiben. */
  private resetStage(): void {
    this.clearField();
    this.loop.timeScale = 1;
    this.perfectSlowmo = this.bossSlow = this.bossPopup = this.victoryIn = 0;
    this.dim.reset('A');
    this.player.reset();
    this.powers.reset();
    this.collapse.reset();
    this.boost.time = 0;
    this.grinding = false;
    this.wallSide = this.slide = this.flip = this.echoFade = this.airPose = this.grabPose = this.jetFlicker = 0;
    // Kein Endgegner auf dem Titelbild
    this.boss.reset();
    this.bossRig.hide();
    this.backdrop.setFury(0);
    this.backdrop.setHit(0);
    this.hud.setBoss(null, 0);
    this.round = this.hue = this.speed = 0;
    this.aura.visible = this.echo.visible = false;
    this.stopRide();
    this.shiftFx.hide();
    this.speedLines.update(0, 0);
    this.resetFigure();
    this.audio.sfx?.setJet(0, false);
    this.audio.sfx?.setCollapse(100, false);
  }

  private clearField(): void {
    this.obstacles.clear();
    this.pickups.clear();
    this.shards.clear();
    this.gates.clear();
    this.strikes.clear();
    this.counters.clear();
    this.ducks.clear();
  }

  /** Figur aufrecht und vollständig (nach Wallride, Blinken, Tumble, Boost …). */
  private resetFigure(): void {
    const m = this.model;
    m.root.visible = true;
    m.root.rotation.set(0, 0, 0);
    m.deck.rotation.set(0, 0, 0);
    m.body.rotation.set(0, 0, 0);
    m.body.scale.set(1, 1, 1);
    m.boost = 0;
    m.pose(0, 0, 0);
    m.emote('calm', 0);
  }

  /** Karte des Boss-Levels: Bestzeit und Note statt Punkten. */
  private bossNote(): string {
    const b = this.save.data.bossBest;
    return b ? `Besiegt ${clockText(b.time)} · Note ${b.grade}` : 'Endgegner';
  }

  private phaseTitle(): string {
    const B = TUNING.boss;
    return this.boss.frenzy > 0 ? B.frenzyName : `PHASE ${this.boss.phase + 1} · ${B.phases[this.boss.phase].name}`;
  }

  // ---------- Start ----------

  /** Lauf starten: mit Portal-Animation (short = schon im Tunnel) oder – Debug – sofort. */
  private launch(short: boolean): void {
    this.audio.lobby.set(false, short ? undefined : TUNING.intro.exitAt);
    this.stopRide();
    if (!DEBUG.intro || !DEBUG.rift || DEBUG.round > 0) {
      this.trail.reset();
      this.prepareRun();
      this.beginRun();
      return;
    }
    this.state = 'intro';
    this.gfx.quality.settle();
    this.riftStage = 0;
    this.round = this.hue = 0;
    const I = this.intro;
    I.begin(short, this.chunkSpeed(0));
    const cam = this.gfx.camera;
    const from = this.introCam;
    from.pos.copy(cam.position);
    from.quat.copy(cam.quaternion);
    from.fov = cam.fov;
    from.y = this.model.root.position.y;
    // Kürzester Weg nach vorn
    const yaw = this.model.body.rotation.y;
    from.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    this.rig.reset();
    this.trail.reset();
    this.titleFlip = 0;
    if (short) {
      this.screens.hideAll();
      this.resetStage();
      from.yaw = 0;
    } else {
      this.screens.leaveTitle();
      this.model.emote('wide', TUNING.intro.enterAt + 0.5);
    }
    const s = SECONDS_PER_BEAT;
    this.ride.begin(TUNING.intro.enterAt / s, TUNING.intro.exitAt / s, 1, 1);
    this.rift.setTint(this.world.A.edge);
    if (short) {
      this.introSwap();
      this.hud.flashShift('#ffffff', false);
    }
    this.poseRide();
  }

  /** Riss in der Startanimation: gleicher Ablauf wie im Lauf, nur steht der Eingang hinter der Figur. */
  private poseRide(): void {
    const I = this.intro;
    this.ride.update(I.t / SECONDS_PER_BEAT);
    if (this.ride.mode !== 'ahead') return;
    this.ride.z = Math.min(-0.05, I.mouth);
    this.ride.open = I.open * this.ride.gulp(this.ride.z);
  }

  /** Im Riss, unsichtbar: Welt tauschen und die Strecke so aufbauen, dass sie bei der Landung genau im Takt liegt. */
  private introSwap(): void {
    this.riftStage = 3;
    this.prepareRun();
    const base = this.baseSpeed();
    this.spawner.update(0, Math.min(TUNING.spawner.maxLookaheadBeats, TUNING.spawner.spawnDistance / (SECONDS_PER_BEAT * base)));
    this.advanceField(-this.intro.distanceLeft, 0);
  }

  /** Alles, was auf der Strecke steht, mitbewegen (ohne Spielregeln). */
  private advanceField(dz: number, dt: number): void {
    this.obstacles.cameraX = this.gfx.camera.position.x;
    this.obstacles.advance(dz, dt);
    this.pickups.advance(dz);
    this.shards.advance(dz, dt, 0, 0, false);
    this.gates.advance(dz);
    this.strikes.advance(dz, dt, -1);
    this.strikes.missed = 0;
  }

  private updateIntro(dt: number): void {
    const I = this.intro;
    const V = TUNING.intro;
    const before = I.phase;
    const dz = I.step(dt);
    const now = I.phase;
    this.speed = I.speed;
    // Vor dem Eintauchen die gewählte Welt fertig bauen (ein Teil pro Bild)
    if (now === 'crack') this.prepWorld(this.plan.at(0).id);
    if (this.riftStage === 0 && I.t >= V.crackAt) {
      this.riftStage = 1;
      this.audio.sfx?.riftOpen();
      this.rig.kick();
    }
    if (before === 'crack' && now === 'pull') this.audio.sfx?.riftPull(V.enterAt - V.pullAt);
    if (before === 'pull' && now === 'rift') this.audio.sfx?.riftEnter();

    this.track.advance(dz);
    this.ambientZ += dz;
    this.scenery.advance(dz);
    if (this.riftStage >= 3) this.advanceField(dz, dt);
    if (this.riftStage === 1 && I.t >= V.enterAt + V.swapAfter) this.introSwap();
    const launchAt = V.exitAt - TUNING.rift.launch * SECONDS_PER_BEAT;
    if (this.riftStage === 3 && I.t >= launchAt) {
      this.riftStage = 4;
      this.audio.sfx?.riftLaunch(V.exitAt - I.t);
    }
    if (before === 'rift' && now !== 'rift') {
      // In die neue Welt geschossen
      this.hud.flashShift('#ffffff', false);
      this.rig.fovPunch(V.punch);
      this.jets.burst(0, 0.6, 0, 30, this.speed);
      this.audio.sfx?.ramp();
    }
    this.poseRide();
    this.poseIntro(dt);
    this.shiftFx.update(dt, dz);
    this.speedLines.update(dt, this.speed);
    this.steerRig();
    this.rig.update(dt, 0, I.y, this.speed);
    const k = I.camera;
    if (k < 1) {
      const cam = this.gfx.camera;
      const from = this.introCam;
      cam.position.lerpVectors(from.pos, cam.position, k);
      cam.quaternion.slerpQuaternions(from.quat, cam.quaternion, k);
      cam.fov = from.fov + (cam.fov - from.fov) * k;
      cam.updateProjectionMatrix();
    }
    if (now === 'done') this.landIntro();
  }

  /** Haltung und Lage der Figur in der Startanimation. */
  private poseIntro(dt: number): void {
    const I = this.intro;
    const m = this.model;
    const R = this.ride;
    const phase = I.phase;
    const settle = I.short ? 1 : Math.min(1, I.t / TUNING.intro.pullAt);
    const hover = 0.35 + Math.sin(this.t * 6) * 0.03;
    // Vom Sog gepackt: Board voran nach hinten weggezogen, Arme fliegen hoch; im Riss schwebt sie und dreht sich nach vorn
    const grip = phase === 'pull' ? Math.min(1, (I.t - TUNING.intro.pullAt) * 5) : phase === 'rift' && !I.short ? 1 - I.turn : 0;
    m.root.position.set(0, this.introCam.y + (hover - this.introCam.y) * settle + I.y + R.calm * TUNING.rift.float + grip * 0.5, I.z);
    const k = I.dropK;
    const salto = k * k * (3 - 2 * k) * Math.PI * 2;
    // Erst ein Blick über die Schulter, dann die Drehung
    const glance = phase === 'crack' ? 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, (I.t - 0.2) / 0.5))) : 0;
    m.body.rotation.set(salto + grip * 0.5 + R.calm * 0.12, this.introCam.yaw * (1 - I.turn) + glance, Math.sin(this.t * 1.9) * 0.16 * R.calm);
    m.boost = R.launch * (1 - k);
    const air = Math.max(grip, k > 0 ? 1 : 0, R.calm * 0.55);
    this.airPose += (air - this.airPose) * Math.min(1, dt * 12);
    m.pose(this.airPose, 0, 0);
    m.rhythm(this.beatNow, Math.min(1, this.speed / TUNING.speed.max), 0);
    m.update(dt, 1.2);
    m.updateNozzles();
    this.jets.update(dt, this.speed, m.nozzleWorld, true);
    this.sparks.update(dt, this.speed, m.nozzleWorld, false);
    if (I.turn < 1) this.trail.reset();
    else this.trail.update(dt, this.speed, m.nozzleWorld, m.boost);
    this.track.setBoard(0, 0.5, I.y, m.boost);
    this.shadow.position.set(0, 0.02, 0.2 + I.z);
    const sh = Math.max(0.3, 1 - I.y / 4);
    this.shadow.scale.set(0.8 * sh, 1.6 * sh, 1);
  }

  /** Aufgesetzt: ab hier läuft das Spiel, die Musik setzt mit der Landung ein. */
  private landIntro(): void {
    this.stopRide();
    this.beginRun();
    this.model.body.rotation.set(0, 0, 0);
    this.model.land();
    this.rig.land();
    this.jets.burst(0, 0.1, 0.3, 26, this.speed);
    this.audio.sfx?.land();
    this.audio.sfx?.slam();
  }

  /** Alles für einen frischen Lauf zurücksetzen und die Startwelt einsetzen. */
  private prepareRun(): void {
    this.powers.reset();
    if (DEBUG.power !== null) this.powers.grant(DEBUG.power);
    this.player.reset();
    this.dim.reset(DEBUG.dim);
    this.round = DEBUG.round;
    this.hue = 0;
    this.setWorld(this.plan.at(DEBUG.round));
    this.worldShown = this.world.id;
    this.applyDimInstant(DEBUG.dim);
    this.clearField();
    this.tapTimes.fill(-99);
    this.missRow = 0;
    this.heldPortal.item = null;
    this.perfectSlowmo = this.victoryIn = this.bossSlow = 0;
    this.shardCount = 0;
    this.hud.setShards(0);
    this.boost.reset(DEBUG.boost);
    this.boss.reset();
    this.bossPopup = 0;
    this.enterBoss();
    this.tricks.length = 0;
    this.lastLaneFrom = -1;
    this.lastLaneChange = -99;
    this.grinding = false;
    this.wallTime = 0;
    this.wallSide = 0;
    this.grindTime = 0;
    this.slide = 0;
    this.recordShown = false;
    this.clock.reset();
    if (DEBUG.round > 0) {
      // Debug: zwei Takte vor Runde N einsteigen (Portal-Übergang inklusive)
      const start = roundStartBeat(DEBUG.round);
      this.spawner.reset(DEBUG.round * CHUNKS_PER_ROUND, start);
      this.clock.time = (start - TUNING.spawner.firstChunkBeat) * SECONDS_PER_BEAT;
    } else this.spawner.reset();
    this.runTime = this.distance = this.crashes = this.perfects = this.style = 0;
    this.combo = this.maxCombo = 1;
    this.collapse.reset();
    this.loop.timeScale = 1;
  }

  /** Der Lauf beginnt: Anzeige, Endgegner, Musik. */
  private beginRun(): void {
    this.setState('run');
    this.gfx.quality.settle();
    this.resetFigure();
    this.flip = 0;
    this.speed = this.baseSpeed();
    this.hud.setCombo(1);
    this.hud.setBoost(this.boost.value, false, false);
    this.hud.show(true);
    this.showBoss();
    this.audio.music?.start(this.dim.active, this.clock.time);
  }

  // ---------- Eingabe ----------

  private onGesture = (g: Gesture): void => {
    if (this.state !== 'run' || this.paused) return;
    const p = this.player;
    const sfx = this.audio.sfx;
    if (p.wall !== 0) {
      // An der Wand: zur Mitte wischen oder hoch = abspringen, runter = Boost, Tippen = Dimension
      const dir = g === 'swipeL' ? -1 : g === 'swipeR' ? 1 : 0;
      if (dir === -p.wall || g === 'swipeUp') this.leaveWall(false);
      else if (g === 'swipeDown' && this.boost.full) this.igniteBoost();
      else if (g === 'tap') this.onTap();
      return;
    }
    if (g === 'swipeL' || g === 'swipeR') {
      const air = p.airborne;
      const dir = g === 'swipeL' ? -1 : 1;
      const from = p.lane;
      // Von der Randspur nach außen: an die Seitenwand
      const r = this.pickups.result;
      const wallHere = dir === -1 ? from === 0 && r.wallL : from === 2 && r.wallR;
      if (wallHere && p.canAct && !this.grinding && !r.onDeck) {
        p.attachWall(dir);
        this.wallSide = dir;
        this.wallTime = 0;
        this.tricks.length = 0;
        sfx?.trick(dir);
        sfx?.grindStart();
        this.rig.kick();
        this.sparks.burst(dir * TUNING.wallride.rideX, TUNING.wallride.rideY, 0.3, 16, this.speed);
        return;
      }
      // Auf der Rail: Wischen = Absprung mit Drehung zur Nachbarspur (Rail-Hüpfer)
      if (this.grinding && !air && p.canAct) p.jump();
      if (p.move(dir)) {
        this.lastLaneFrom = from;
        this.lastLaneChange = this.runTime;
        if (air || p.airborne) {
          sfx?.trick(dir);
          this.tricks.push('SCHRAUBE');
        } else sfx?.lane(dir);
      }
    } else if (g === 'swipeUp') {
      if (p.airborne) {
        if (p.kickflip()) {
          sfx?.kickflip();
          this.tricks.push('KICKFLIP');
        }
      } else if (p.jump()) sfx?.jump();
    } else if (g === 'swipeDown') {
      // Am Boden mit voller Leiste: Boost zünden, sonst (Luft) schnelle Landung
      if (!p.airborne && this.boost.full && p.canAct) this.igniteBoost();
      else p.down();
    } else if (g === 'tap') this.onTap();
  };

  private onTap(): void {
    const list = this.obstacles.active;
    this.updateProbe();
    if (this.dim.rescuing) {
      // Rettung in letzter Sekunde
      if (this.dim.tryRescue(isFree(this.probe, list, otherDim(this.dim.active)))) {
        this.loop.timeScale = 1;
        this.onShifted(false);
        this.style += TUNING.score.rescue * this.combo;
        this.audio.sfx?.rescue();
        this.hud.popup('GERETTET!', 'rescue');
      }
      return;
    }
    if (DEBUG.eggs) this.countTap();
    const threat = forcingThreat(list, this.player.occupiedLane, this.dim.active, this.speed);
    if (!this.dim.shift()) return;
    const perfect = isPerfectTime(threat);
    this.onShifted(perfect);
    if (threat !== null) {
      // Erzwungener Wechsel: Perfect erhöht die Kombo, sonst zurück auf ×1
      this.save.data.hintShifts++;
      this.combo = perfect ? Math.min(TUNING.combo.max, this.combo + 1) : 1;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.hud.setCombo(this.combo);
    }
    if (perfect) {
      this.boost.add(TUNING.boost.fromPerfect);
      this.perfects++;
      this.style += TUNING.score.perfect * this.combo;
      this.collapse.perfect();
      this.hurtBoss(TUNING.boss.perfect);
      this.audio.sfx?.perfect(this.combo);
      this.perfectSlowmo = DT.perfectSlowmo;
      this.rig.kick();
      // Text nur bei hoher Kombo – sonst reichen Ruck, Ping und Farbsaum
      if (this.combo >= 4) this.hud.popup(`PERFECT ×${this.combo}`, 'perfect');
      this.hud.gain(TUNING.score.perfect * this.combo);
      this.events.emit('perfect', undefined);
    }
  }

  /** Optik nach jedem Dimensionswechsel (Logik ist schon umgeschaltet). */
  private onShifted(strong: boolean): void {
    const d = this.dim.active;
    this.origin.set(this.player.x, 0, 0);
    this.wave.start(d, this.origin);
    this.obstacles.scheduleSwitch(this.t);
    this.pickups.setDim(d);
    this.startColorBlend(otherDim(d), d);
    this.hud.flashShift(hex(this.world[d].jet), strong);
    this.gfx.fx.chroma = TUNING.render.chroma * (strong ? 1.7 : 1);
    if (DEBUG.shiftFx) {
      // Riss zwischen den Welten: Kugel, Bodenwelle, Splitter der alten Welt, Schockwelle im Bild
      const p = this.player;
      this.shiftFx.trigger(p.x, this.world[d].jet, this.world[otherDim(d)].jet, strong);
      this.tmpV.set(p.x, p.y + 1, 0).project(this.gfx.camera);
      this.gfx.fx.shock(this.tmpV.x * 0.5 + 0.5, this.tmpV.y * 0.5 + 0.5, this.world[d].jet, strong ? 1.4 : 1);
      this.rig.fovPunch(TUNING.shiftFx.fovPunch * (strong ? 1.4 : 1));
      this.jets.burst(p.x, p.y + 0.4, 0.2, strong ? 40 : 24, this.speed);
    }
    this.jetFlicker = 0;
    this.audio.sfx?.shift(d === 'B');
    this.audio.sfx?.stopRiser();
    this.audio.music?.setDimension(d);
    this.events.emit('shift', { to: d });
  }

  // ---------- Welten ----------

  /** Chunk-Bibliothek für Abschnitt `index` (jede Runde ihre Welt). */
  private libFor(index: number): ChunkLibrary {
    const w = this.plan.at(roleOf(index).round);
    let lib = this.libs.get(w.id);
    if (!lib) {
      lib = new ChunkLibrary(w.id, undefined, w.borrow);
      this.libs.set(w.id, lib);
    }
    return lib;
  }

  /** Schrauben-Rollen (nur Welten mit roll): Stärke gleitet beim Weltwechsel weich ein/aus, Phase folgt der Strecke. */
  private updateRoll(dt: number): void {
    const R = TUNING.roll;
    const target = this.world.roll && DEBUG.roll ? R.amount : 0;
    this.rollAmp += (target - this.rollAmp) * (1 - Math.exp(-R.ease * dt));
    if (target === 0 && this.rollAmp < 1e-3) this.rollAmp = 0;
    this.rollDist += dt * (this.state === 'title' ? 8 : this.state === 'run' || this.state === 'intro' ? this.speed : 0);
    const kz = (Math.PI * 2) / R.wavelength;
    this.rollDist %= R.wavelength;
    bendUniforms.uRoll.value.set(this.rollAmp, this.rollDist * kz, kz);
  }

  /** Welt wechseln (im Tunnel bzw. beim Start): Optik, Farben, Shader-Stil. */
  private setWorld(w: WorldConfig): void {
    if (w === this.world) return;
    this.world = w;
    this.applyWorld(w);
    const d = this.dim.active;
    this.startColorBlend(d, d);
    this.blendColors(1);
    this.setJetColor(w[d].jet);
  }

  private applyWorld(w: WorldConfig): void {
    this.track.setWorld(w);
    this.scenery.setWorld(w);
    this.backdrop.setWorld(w);
    this.obstacles.setWorld(w);
    this.pickups.setWorld(w);
    this.shards.setWorld(w);
    this.gates.setWorld(w);
    this.ambient.setWorld(w.particles?.[0] ?? w.A.edge, w.particles?.[1] ?? w.B.edge, w.style);
    setSkinRim(w.A.rim, w.B.rim);
    setSkinInk(w.B.glow, w.A.glow);
    skinUniforms.uSkinStyle.value = w.style;
    skinUniforms.uCalmSat.value = w.calm?.sat ?? TUNING.render.scenerySat;
    skinUniforms.uCalmDim.value = w.calm?.dim ?? TUNING.render.sceneryDim;
    hazardStyle.value = w.style;
  }

  /** Geometrie der anderen Welten auf dem Startbildschirm vorbauen (ein Teil pro Frame). */
  private queueWorldPrep(): void {
    for (const w of [this.world, ...WORLDS.filter((x) => x !== this.world)]) {
      const add = (run: () => void): void => void this.prepQueue.push({ world: w.id, run });
      // Abschnitte prüfen (sonst stockt es, wenn der erste dieser Welt gebraucht wird)
      const defs = ALL_CHUNKS.filter((c) => c.world === w.id || c.world === 'any' || c.world === w.borrow);
      for (let i = 0; i < defs.length; i += 2) add(() => defs.slice(i, i + 2).forEach(isFair));
      if (w === this.world) continue;
      // Bauen und gleich auf die GPU laden, in kleinen Häppchen
      const warm = (geos: readonly THREE.BufferGeometry[], mat: THREE.Material): void => this.gfx.warm(geos.flatMap(skinViews).map((g) => new THREE.Mesh(g, mat)));
      for (let i = 0; i < TUNING.scenery.variants; i++) add(() => warm([this.scenery.prepareVariant(w, i)], this.scenery.mat));
      add(() => this.gfx.warm([this.track.prepare(w)]));
      add(() => warm([this.backdrop.prepare(w)], this.backdrop.skyline.material as THREE.Material));
      if (w.boss) {
        add(() => void this.bossRig.prepare());
        add(() => {
          const k = this.bossRig.prepare();
          warm(k.skins, k.mats[1]);
          this.gfx.warm(k.extra);
        });
      }
      add(() => void this.obstacles.prepare(w));
      add(() => {
        const k = this.obstacles.prepare(w);
        const all = [...k.lowVariants, ...k.wallVariants, k.mover, k.riftFrame, k.tentacle, k.gear, k.marble, k.seesaw, k.seesawBase, k.trap, k.trapBase, k.claw, k.meteor, k.long, k.dancer, k.sweep];
        warm(all.filter((g): g is THREE.BufferGeometry => g !== undefined), this.obstacles.skinMaterialBoth);
      });
      add(() => {
        const g = this.pickups.prepare(w);
        warm([g.car, g.ramp, this.gates.prepare(w)], this.obstacles.skinMaterialBoth);
      });
    }
  }

  /** Schnell losgespielt, bevor alles vorgebaut war? Dann die nächste Welt nebenbei in Häppchen fertig bauen. */
  private prepNext(dt: number): void {
    if (!this.prepQueue.length || (this.prepWait -= dt) > 0) return;
    this.prepWait = 0.7;
    this.prepWorld(this.plan.at(this.round + 1).id);
  }

  /** Ein Teil dieser Welt vorbauen, falls noch einer fehlt. */
  private prepWorld(id: string): void {
    const i = this.prepQueue.findIndex((q) => q.world === id);
    if (i >= 0) this.prepQueue.splice(i, 1)[0].run();
  }

  // ---------- Farben ----------

  private setCols(target: typeof this.colTo, d: 'A' | 'B'): void {
    const c = this.world[d];
    // Jede Runde dreht sich die Himmelsfarbe ein Stück weiter – frischer Look
    target.sky.setHex(c.sky).offsetHSL(this.hue, 0, 0);
    target.fog.setHex(c.fog).offsetHSL(this.hue, 0, 0);
    target.hs.setHex(c.hemiSky).offsetHSL(this.hue, 0, 0);
    target.hg.setHex(c.hemiGround);
  }

  private startColorBlend(from: 'A' | 'B', to: 'A' | 'B'): void {
    this.setCols(this.colFrom, from);
    this.setCols(this.colTo, to);
    this.nightFrom = this.night;
    this.nightTo = this.world[to].night;
  }

  private applyDimInstant(d: 'A' | 'B'): void {
    this.wave.reset(d);
    this.startColorBlend(d, d);
    this.blendColors(1);
    this.setJetColor(this.world[d].jet);
  }

  private blendColors(k: number): void {
    const f = this.colFrom;
    const t = this.colTo;
    this.gfx.renderer.setClearColor(this.tmpCol.copy(f.sky).lerp(t.sky, k));
    this.fog.color.copy(f.fog).lerp(t.fog, k);
    skinUniforms.uHaze.value.copy(this.fog.color);
    this.hemi.color.copy(f.hs).lerp(t.hs, k);
    this.hemi.groundColor.copy(f.hg).lerp(t.hg, k);
  }

  private setJetColor(c: number): void {
    this.model.setJetColor(c);
    this.jets.setColor(c);
    this.trail.setColor(c);
    this.track.setBoardColor(c);
  }

  // ---------- Spielschleife ----------

  /** Tempo eines Chunks: steigt pro Chunk, Kombo-Bonus wird beim Einplanen festgelegt (bleibt im Takt). */
  private chunkSpeed(index: number): number {
    if (DEBUG.speed !== null) return DEBUG.speed;
    const s = TUNING.speed;
    const comboBonus = 1 + ((this.combo - 1) / (TUNING.combo.max - 1)) * TUNING.combo.maxSpeedBonus;
    // Jede Runde schneller, innerhalb der Runde steigt es pro Abschnitt
    const { round, slot } = roleOf(index);
    // Bosskampf: eigenes Tempo je Phase, unabhängig von Runde und Kombo
    const br = DEBUG.boss ? this.plan.bossRound(round) : -1;
    if (br >= 0) {
      const B = TUNING.boss;
      const p = B.phases[Math.min(br, B.phases.length - 1)];
      return p.speed + slot * p.perSlot + Math.max(0, br - BOSS_PHASES + 1) * B.frenzySpeed;
    }
    return Math.min(s.max, s.start + round * TUNING.run.speedPerRound + slot * s.perChunk) * comboBonus;
  }

  /** Grundtempo = Tempo des Chunks unter dem Spieler. */
  private baseSpeed(): number {
    const cur = this.spawner.current(this.clock.beat);
    return cur ? cur.speed : this.chunkSpeed(0);
  }

  /** Chunk-Item in die Welt setzen: Vorderkante erreicht das Board genau auf dem Beat. */
  private spawnItem(item: ChunkItem, beatsAhead: number, speed: number): void {
    const m = SECONDS_PER_BEAT * speed;
    // Endgegner schon besiegt: freie Bahn, nur noch Belohnungen und das Portal
    const fight = DEBUG.boss && this.world.boss !== undefined;
    if (fight && !this.boss.alive && item.type !== 'portal' && item.type !== 'shard' && item.type !== 'power' && item.type !== 'ring' && item.type !== 'ramp') return;
    if (item.type === 'strike') {
      if (fight && DEBUG.strike) this.strikes.spawn(item.lanes![0], -beatsAhead * m);
      return;
    }
    if (item.type === 'portal') {
      if (fight && this.boss.alive) {
        // Er steht noch: kein Portal, der Kampf geht in die nächste Phase (nach der dritten: Raserei)
        Object.assign(this.heldPortal, { item, beat: this.clock.beat + beatsAhead, speed });
        if (this.plan.bossRound(this.round) >= BOSS_PHASES - 1) this.plan.prolong(this.round);
        return;
      }
      if (fight && this.mode === 'level') return;
      if (!DEBUG.rift) return;
      // Der Riss erreicht das Board auf seinem Beat und spuckt es genau zum Rundenwechsel (Abschnittsende) wieder aus
      const enter = this.clock.beat + beatsAhead;
      this.ride.begin(enter, enter + TUNING.chunk.beats - item.beat, m, SECONDS_PER_BEAT * this.chunkSpeed((this.round + 1) * CHUNKS_PER_ROUND));
      this.rift.setTint(this.world.A.edge);
      this.riftStage = 0;
      return;
    }
    if (item.type === 'shard') {
      const s = TUNING.shards;
      this.shards.spawn(TUNING.lanes.x[item.lanes![0]], s.y + (item.height ?? 0) + (item.deck ? TUNING.wagon.height : 0), -beatsAhead * m);
      return;
    }
    if (item.type === 'wagon') {
      const len = (item.length ?? 2) * m;
      for (const l of item.lanes!) this.pickups.spawn('wagon', l, 'both', len, -beatsAhead * m - len / 2, false, this.dim.active, false, 1, item.ramp ? 1 : 0);
      return;
    }
    if (item.type === 'power') {
      const kind = DEBUG.power ?? this.powers.pick();
      this.pickups.spawn('power', item.lanes![0], 'both', 0.6, -beatsAhead * m, item.high === true, this.dim.active, false, 1, item.deck ? 2 : 0, kind);
      return;
    }
    if (item.type === 'wallride') {
      if (!DEBUG.wallride) return;
      const len = (item.length ?? 2) * m;
      this.pickups.spawn('wall', item.lanes![0], item.dim, len, -beatsAhead * m - len / 2, false, this.dim.active);
      return;
    }
    if (item.type === 'ring' && item.wall) {
      if (DEBUG.wallride) this.pickups.spawn('ring', item.lanes![0], item.dim, 0.3, -beatsAhead * m, false, this.dim.active, false, 1, 4);
      return;
    }
    if (item.type === 'ramp' || item.type === 'rail' || item.type === 'ring') {
      const lane = item.lanes![0];
      const lanes = item.type === 'ramp' ? item.lanes! : [lane];
      for (const l of lanes) {
        if (item.type === 'ramp') {
          // Kante (hinten) erreicht das Board genau auf dem Beat
          const len = TUNING.ramp.length;
          this.pickups.spawn('ramp', l, item.dim, len, -beatsAhead * m + len / 2, false, this.dim.active);
        } else if (item.type === 'rail') {
          const len = (item.length ?? 1) * m;
          // Pfosten im Abstand eines halben Beats → Klacken im Achteltakt der Musik
          this.pickups.spawn('rail', l, item.dim, len, -beatsAhead * m - len / 2, false, this.dim.active, false, m / 2);
        } else {
          this.pickups.spawn('ring', l, item.dim, 0.3, -beatsAhead * m, item.high === true, this.dim.active, item.onRail === true, 1, item.deck ? 2 : 0);
        }
      }
      return;
    }
    if (item.type === 'gear' && (!DEBUG.gear || !this.obstacles.prepare(this.world).gear)) {
      // Debug aus (oder Welt ohne Zahnrad): als normale Wände auf den anderen Spuren
      this.spawnItem({ ...item, type: 'wall', lanes: [0, 1, 2].filter((l) => l !== item.lanes![0]) }, beatsAhead, speed);
      return;
    }
    if (item.type === 'marble' && (!DEBUG.marble || !this.obstacles.prepare(this.world).marble)) {
      // Debug aus (oder Welt ohne Flummi): Wand in der Landespur
      this.spawnItem({ ...item, type: 'wall' }, beatsAhead, speed);
      return;
    }
    if (item.type === 'seesaw' && (!DEBUG.seesaw || !this.obstacles.prepare(this.world).seesaw)) {
      // Debug aus (oder Welt ohne Wippe): Wand in der Mitte, Hürde auf der tiefen Seite
      this.spawnItem({ ...item, type: 'wall', lanes: [1] }, beatsAhead, speed);
      this.spawnItem({ ...item, type: 'low' }, beatsAhead, speed);
      return;
    }
    if (item.type === 'trap' && (!DEBUG.trap || !this.obstacles.prepare(this.world).trap)) {
      // Debug aus (oder Welt ohne Stachelfalle): Hürde in der Sprung-Spur, Wände daneben
      this.spawnItem({ ...item, type: 'wall', lanes: [0, 1, 2].filter((l) => l !== item.lanes![0]) }, beatsAhead, speed);
      this.spawnItem({ ...item, type: 'low' }, beatsAhead, speed);
      return;
    }
    if (item.type === 'claw' && (!DEBUG.claw || !this.obstacles.prepare(this.world).claw)) {
      // Debug aus (oder Welt ohne Krallen): Wände auf den anderen beiden Spuren
      this.spawnItem({ ...item, type: 'wall', lanes: [0, 1, 2].filter((l) => l !== item.lanes![0]) }, beatsAhead, speed);
      return;
    }
    // Debug aus: einfache Hindernisse an denselben Stellen
    if ((item.type === 'laser' && !DEBUG.laser) || (item.type === 'meteor' && !DEBUG.meteor)) {
      this.spawnItem({ ...item, type: 'wall' }, beatsAhead, speed);
      return;
    }
    if ((item.type === 'cut' && !DEBUG.cut) || (item.type === 'wave' && !DEBUG.wave)) {
      this.spawnItem({ ...item, type: 'low', lanes: [0, 1, 2] }, beatsAhead, speed);
      return;
    }
    if ((item.type === 'long' && !DEBUG.long) || (item.type === 'dancer' && !DEBUG.dancer)) {
      // Debug aus: normale Wand
      this.spawnItem({ ...item, type: 'wall' }, beatsAhead, speed);
      return;
    }
    if (item.type === 'sweep' && (!DEBUG.sweep || !this.obstacles.prepare(this.world).sweep)) {
      // Debug aus (oder Welt ohne Riesenarm): Hürden auf allen Spuren
      this.spawnItem({ ...item, type: 'low', lanes: [0, 1, 2] }, beatsAhead, speed);
      return;
    }
    const gearLane = item.type === 'dancer' || item.type === 'cut' || item.type === 'sweep' || item.type === 'claw' || item.type === 'gear' || item.type === 'marble' || item.type === 'seesaw' || item.type === 'trap' ? item.lanes![0] : -1;
    const lanes = item.type === 'riftwall' || item.type === 'trap' || item.type === 'claw' || item.type === 'sweep' || item.type === 'cut' || item.type === 'wave' ? 7 : item.type === 'gear' ? 7 & ~(1 << gearLane) : item.type === 'seesaw' ? (1 << gearLane) | 2 : (item.lanes ?? []).reduce((acc, l) => acc | (1 << l), 0);
    const len = item.type === 'gap' || item.type === 'laser' ? (item.length ?? 1) * m : obstacleLength(item.type);
    const z = -beatsAhead * m - TUNING.player.halfLength - len / 2;
    const moveTo = item.type === 'mover' ? item.to![0] : -1;
    const moveDist = item.type === 'mover' ? (item.beat - item.moveBeat!) * m : 0;
    this.obstacles.spawn(item.type, lanes, item.dim, len, z, this.dim.active, moveTo, moveDist, gearLane, item.maw === true && DEBUG.maw);
  }

  /** Takt für Licht und Bewegung: im Lauf der Beat, in der Startanimation zählt er auf die Landung herunter. */
  private get beatNow(): number {
    return this.state === 'run' ? this.clock.beat : (this.state === 'intro' ? -this.intro.left : this.t) / SECONDS_PER_BEAT;
  }

  private get score(): number {
    return this.distance + this.style;
  }

  private tick = (dt: number, realDt: number): void => {
    this.audio.watch(realDt);
    if (this.paused) {
      dt = 0;
      this.updatePause(realDt);
      // Das Bild steht: nicht jedes Mal neu zeichnen
      if (this.paused && this.pauseDraws-- <= 0) return;
    }
    // Menü ohne Berührung: halbe Bildrate reicht
    const menu = this.state === 'title' || this.state === 'gameover';
    this.loop.maxFps = menu && performance.now() - this.touchedAt > TUNING.render.idleAfter * 1000 ? 30 : 60;
    this.t += dt;
    if (this.state === 'run' && !this.paused) {
      this.updateRun(dt, realDt);
      this.prepNext(dt);
    }
    else if (this.state === 'intro') this.updateIntro(dt);
    else if (this.state === 'dying') this.updateDying(dt, realDt);
    else if (this.state === 'victory') this.updateVictory(dt);
    else if (this.state === 'title') {
      this.updateTitle(dt);
      this.prepQueue.shift()?.run();
    }
    // Riss-Licht und Warnpfeile pulsieren im Beat der Musik
    const beat = this.beatNow;
    this.obstacles.pulse(beat - Math.floor(beat));
    skinUniforms.uBeat.value = beat;

    this.wave.update(dt);
    this.blendColors(this.wave.progress);
    this.night = this.nightFrom + (this.nightTo - this.nightFrom) * this.wave.progress;
    bendUniforms.uTime.value += dt;
    this.bend.update(dt, this.state === 'title' ? 0 : this.round, this.state === 'title' ? 8 : this.speed);
    this.updateRoll(dt);
    this.backdrop.update(dt, this.tmpCol, this.fog.color, this.night, this.gfx.camera, this.wave.dimT, rollAt(1e4) - rollAt(TUNING.roll.camAt) * TUNING.roll.camRoll);
    this.gfx.fx.radial = Math.max(this.model.boost, this.state === 'run' && this.gfx.quality.lowRate ? TUNING.render.lowRateBlur : 0);
    this.model.cruise = this.ride.calm;
    this.drawRift(dt);
    this.gfx.fx.update(dt);
    this.ambient.update(this.ambientZ, this.gfx.quality.pixelRatio);
    this.groundFog.update(this.ambientZ, this.fog.color);

    // Nur zeichnen, was gerade zu sehen ist (aktive Dimension, fern ohne Kontur)
    this.scenery.updateViews();
    this.backdrop.updateViews();
    this.obstacles.updateViews();
    this.pickups.updateViews();
    this.gfx.render(menu || this.state === 'intro' ? 0 : realDt);
    if (this.debug) {
      const info = this.gfx.renderer.info.render;
      const th = forcingThreat(this.obstacles.active, this.player.occupiedLane, this.dim.active, this.speed);
      this.debug.set('State', this.state);
      this.debug.set('Speed', this.speed.toFixed(1));
      this.debug.set('Dim', this.dim.active);
      this.debug.set('Threat', th === null ? '-' : th.toFixed(2));
      this.debug.set('Perfect', this.perfects);
      const cur = this.spawner.current(this.clock.beat);
      this.debug.set('Chunk', cur ? `${cur.index} ${cur.def.id}` : '-');
      this.debug.set('Beat', this.clock.beat.toFixed(1));
      this.debug.set('Kollaps', this.collapse.value.toFixed(0));
      this.debug.set('Audio', this.audio.status());
      this.debug.update(realDt, { calls: info.calls, triangles: info.triangles, pixelRatio: this.gfx.quality.pixelRatio });
    }
  };

  private updateTitle(dt: number): void {
    const b = this.model.body;
    const V = TUNING.title;
    const ease = 1 - Math.exp(-V.ease * dt);
    // Schaut zur Kamera und wiegt sich leicht (Umkleide: lässt sich drehen)
    b.rotation.y += (Math.PI + (this.view === 'title' ? 0 : this.turn) + Math.sin(this.t * 0.9) * V.sway - b.rotation.y) * ease;
    // Easter Egg: Salto nach Antippen
    this.titleFlip = Math.max(0, this.titleFlip - dt * 1.4);
    const flip = 1 - this.titleFlip;
    b.rotation.x = -Math.PI * 2 * flip * flip * (3 - 2 * flip);
    this.model.root.position.set(0, 0.5 + Math.sin(this.t * 2) * 0.12 + Math.sin(Math.PI * this.titleFlip) * 1.1, 0);
    this.shadow.position.set(0, 0.02, 0);
    this.model.rhythm(this.t * 1.6, 0.2, 0);
    this.model.update(dt);
    this.model.updateNozzles();
    this.jets.update(dt, 0, this.model.nozzleWorld, false);
    this.sparks.update(dt, 0, this.model.nozzleWorld, false);
    this.trail.reset();
    this.track.setBoard(0, 0.3, 0.3, 0);
    this.speedLines.update(dt, 0);
    const cam = this.gfx.camera;
    const [px, py, pz, lx, ly, lz] = V.views[this.view];
    // Beim Betreten sofort da, zwischen den Ansichten gleiten
    const k = this.viewPos.z === 0 ? 1 : ease;
    this.viewPos.lerp(this.tmpV.set(px, py, pz), k);
    this.viewLook.lerp(this.tmpV.set(lx, ly, lz), k);
    cam.position.copy(this.viewPos);
    cam.lookAt(this.viewLook);
    if (cam.fov !== V.fov) {
      cam.fov = V.fov;
      cam.updateProjectionMatrix();
    }
  }

  private updateProbe(): void {
    this.probe.lane = this.player.occupiedLane;
    this.probe.y = this.player.y;
  }

  private crash(): void {
    if (DEBUG.god || this.boost.active) return;
    // Zweites Ich: tauscht mit dir und fängt den Crash ab
    if (this.player.invulnerable <= 0 && this.powers.consumeEcho()) {
      this.player.invulnerable = TUNING.power.echoSave;
      this.echoFade = 1;
      this.jets.burst(this.player.x, 1, 0, 30, this.speed);
      this.hud.flashShift(hex(TUNING.power.colors[0]), true);
      this.rig.kick();
      this.audio.sfx?.echoSave();
      return;
    }
    if (!this.player.crash()) return;
    if (this.player.wall !== 0) this.leaveWall(false);
    this.tricks.length = 0;
    this.crashes++;
    if (this.ducks.scatter()) this.audio.sfx?.quack(4);
    this.model.emote('wide', 1);
    this.rig.crash();
    this.hud.flashCrash();
    this.collapse.crash();
    this.boss.crash();
    if (this.boss.alive) this.hud.setBoss(this.world.boss ?? null, this.boss.hp);
    this.combo = 1;
    this.hud.setCombo(1);
    this.audio.sfx?.crash();
    this.audio.sfx?.setGrind(false);
    this.audio.music?.dip();
    this.events.emit('crash', undefined);
  }

  /** Verschluck-Animation, Welt läuft in Zeitlupe weiter. */
  private updateDying(dt: number, realDt: number): void {
    this.loop.timeScale = 0.35;
    this.dying -= realDt;
    this.glide(dt);
    if (this.dying <= 0) {
      this.save.write();
      this.setState('gameover');
    }
  }

  /** Hinter dem Sieg-Bildschirm gleitet der Surfer weiter durch die Trümmer. */
  private updateVictory(dt: number): void {
    this.speed += (TUNING.boss.phases[0].speed - this.speed) * Math.min(1, dt);
    this.player.update(dt);
    this.glide(dt);
    this.boss.update(dt);
    skinUniforms.uBoss.value = this.boss.presence;
    this.backdrop.setHit(this.boss.flash);
    this.backdrop.setFury(this.boss.fury);
    this.bossRig.update(dt, this.t / SECONDS_PER_BEAT, this.obstacles.active, this.speed, false, 0, this.player.x);
  }

  /** Welt weiterlaufen lassen, ohne Spiel. */
  private glide(dt: number): void {
    const dz = this.speed * dt;
    this.track.advance(dz);
    this.ambientZ += dz;
    this.scenery.advance(dz);
    this.advanceField(dz, dt);
    if (this.ride.mode === 'ahead' && (this.ride.z += dz) > -2) this.stopRide();
    this.updateCounters(dt);
    this.updatePlayerVisuals(dt);
    this.speedLines.update(dt, this.speed);
    this.rig.update(dt, this.player.x, this.player.y, this.speed);
  }

  private updateRun(dt: number, realDt: number): void {
    const p = this.player;
    // Rettungsfenster abgelaufen → doch Crash
    if (this.dim.update(dt, realDt)) this.crash();
    if (this.perfectSlowmo > 0) this.perfectSlowmo -= realDt;
    if (this.bossSlow > 0) this.bossSlow -= realDt;
    this.loop.timeScale = this.dim.rescuing ? DT.rescueTimeScale : this.bossSlow > 0 ? TUNING.boss.slowmoScale : this.perfectSlowmo > 0 ? DT.perfectTimeScale : 1;

    this.runTime += dt;
    this.prevY = p.y;
    p.update(dt);
    // Beat-Uhr läuft in Echtzeit (wie die Musik), nur Debug-Zeitlupe bremst sie
    this.clock.update(realDt * this.loop.baseScale);
    if (this.boost.update(dt)) this.endBoost();
    this.powers.update(dt);
    this.player.jumpHeightScale = this.powers.moon ? TUNING.power.moonHeight : 1;
    this.player.jumpAirScale = this.powers.moon ? TUNING.power.moonAir : 1;
    const grindBonus = this.grinding ? 1 + TUNING.grind.speedBonus : 1;
    this.speed = this.baseSpeed() * p.speedFactor * this.boost.speedFactor * grindBonus;
    let dz = this.speed * dt;
    const ahead = this.ride.offset(this.clock.beat);
    if (ahead !== this.rideOffset) {
      // Sog, Schweben, Katapult: das Tempo weicht ab, der Weg bis zur nächsten Runde bleibt gleich
      dz = Math.max(0, dz + ahead - this.rideOffset);
      if (dt > 0) this.speed = dz / dt;
      this.rideOffset = ahead;
    }
    this.distance += dz;
    const scoreBefore = this.score - dz;

    this.track.advance(dz);
    this.ambientZ += dz;
    this.scenery.advance(dz);
    this.obstacles.cameraX = this.gfx.camera.position.x;
    this.obstacles.advance(dz, dt);
    this.obstacles.updateSwitches(this.t, this.dim.active);
    if (this.obstacles.slams > 0) {
      // Tentakel schlägt auf: Kamera-Ruck, dumpfer Aufprall
      this.obstacles.slams = 0;
      this.rig.land();
      this.audio.sfx?.slam();
    }
    this.pickups.advance(dz);
    this.pickups.update(dt, this.clock.beat % 1);
    this.updatePickups(dt);
    this.gates.advance(dz);
    this.collectShards(this.shards.advance(dz, dt, p.x, p.y, p.wall === 0));
    this.updateStrikes(dz, dt);
    if (DEBUG.eggs) this.updateDucks(dz, dt);
    this.shiftFx.update(dt, dz);
    this.updateRide();
    const r = roundAtBeat(this.clock.beat);
    if (r > this.round) this.startRound(r);
    const base = this.baseSpeed();
    hazardCrumble.value = Math.max(TUNING.pixel.crumbleMin, this.speed * TUNING.pixel.crumbleTime);
    const lookahead = Math.min(TUNING.spawner.maxLookaheadBeats, TUNING.spawner.spawnDistance / (SECONDS_PER_BEAT * base));
    this.spawner.update(this.clock.beat, lookahead);

    // Kollision (gilt sofort in der aktiven Dimension)
    this.updateProbe();
    const list = this.obstacles.active;
    for (const o of list) {
      if (!o.passed && o.z - o.length / 2 > 0) {
        o.passed = true;
        this.checkNearMiss(o);
        if (o.type === 'trap' && !o.hit && o.smashT < 0) this.save.data.hintJumps++;
        if ((o.type === 'cut' || o.type === 'wave') && !o.hit && o.smashT < 0) this.save.data.hintJumps++;
      }
      if (o.hit || !collides(this.probe, o, this.dim.active)) continue;
      // An der Seitenwand: über allem – nur die Riss-Wand reicht bis dorthin
      if (p.wall !== 0 && o.type !== 'riftwall') continue;
      // Phasenriss: Hindernisse nur einer Dimension sind durchlässig
      if (this.powers.phase && o.dim !== 'both') continue;
      o.hit = true;
      if (this.boost.active) {
        // Boost: durchbrechen statt crashen (über Lücken schwebt man)
        if (o.type !== 'gap') this.smash(o);
        continue;
      }
      if (DEBUG.god || p.invulnerable > 0 || this.dim.rescuing) continue;
      if (o.dim !== 'both' && isFree(this.probe, list, otherDim(this.dim.active))) {
        this.dim.startRescue(); // Zeitlupe, Tippen rettet
      } else {
        this.crash();
      }
    }

    this.collapse.update(dt, 0, this.boss.alive);
    this.boss.update(dt);
    skinUniforms.uBoss.value = this.boss.presence;
    this.backdrop.setHit(this.boss.flash);
    this.backdrop.setFury(this.boss.fury);
    this.hud.setFury(this.boss.fury);
    this.updateBossRig(dt);
    // Raserei: hier lässt sich nichts mehr sammeln – nur noch der Sieg zählt
    if (this.boss.alive && this.boss.frenzy > 0) this.style -= Math.max(0, this.score - scoreBefore);
    this.updateWarnings(list);
    this.updateCue();
    this.updatePlayerVisuals(dt);
    this.speedLines.update(dt, this.speed);
    this.steerRig();
    this.rig.wall = this.wallSide * p.wallT * p.wallT * (3 - 2 * p.wallT);
    this.rig.update(dt, p.x, p.y, this.speed, p.groundY + (p.wall !== 0 ? TUNING.wallride.rideY : 0));
    this.hud.setStats(this.score, this.distance, this.collapse.value, this.mode === 'level' && DEBUG.boss && this.world.boss ? this.boss.time : -1);
    const best = this.save.best(this.levelWorld);
    if (!this.recordShown && best > 0 && this.score > best) {
      this.recordShown = true;
      this.hud.popup('NEUER REKORD!', 'record');
    }
    this.hud.setBoost(this.boost.value, this.boost.active, this.boost.full && this.boostHints < TUNING.boost.hintRuns);
    // Audio-Parameter ~10× pro Sekunde
    this.audioTick -= realDt;
    if (this.audioTick <= 0 && this.audio.sfx) {
      this.audioTick = 0.1;
      this.audio.sfx.setJet(this.speed, true);
      this.audio.sfx.setCollapse(this.collapse.value, true);
      this.audio.music?.setCombo(this.combo);
      this.audio.music?.setDanger(Math.max(0, (35 - this.collapse.value) / 35));
    }
    if (this.collapse.swallowed) this.setState('dying');
    else if (this.victoryIn > 0 && (this.victoryIn -= dt) <= 0) this.setState('victory');
  }

  // ---------- Runden ----------

  /** Riss im Lauf: Ablauf ausrechnen, Töne setzen, die Welt darin tauschen. */
  private updateRide(): void {
    const R = this.ride;
    const beat = this.clock.beat;
    R.update(beat);
    if (R.mode === 'off') return;
    const sfx = this.audio.sfx;
    if (this.riftStage === 0 && beat >= R.enter - TUNING.rift.pullBeats) {
      this.riftStage = 1;
      sfx?.riftPull((R.enter - beat) * SECONDS_PER_BEAT);
    }
    if (this.riftStage === 1 && beat >= R.enter) {
      this.riftStage = 2;
      sfx?.riftEnter();
      this.audio.music?.dip((R.exit - beat) * SECONDS_PER_BEAT);
    }
    if (this.riftStage === 2 && beat >= R.enter + 0.25) {
      // Rundum nur Riss-Raum: Welt der nächsten Runde einsetzen
      this.riftStage = 3;
      this.setWorld(this.plan.at(this.round + 1));
    }
    if (this.riftStage === 3 && beat >= R.exit - TUNING.rift.launch) {
      this.riftStage = 4;
      sfx?.riftLaunch((R.exit - beat) * SECONDS_PER_BEAT);
    }
  }

  /** Kamera bekommt Sog, Schweben und Katapult mit. */
  private steerRig(): void {
    this.rig.pull = this.ride.pull;
    this.rig.calm = this.ride.calm;
    this.rig.launch = this.ride.launch;
  }

  private stopRide(): void {
    this.ride.stop();
    this.rift.hide();
    this.rideOffset = 0;
    this.steerRig();
  }

  /** Riss zeichnen. Innen wird die Welt gar nicht erst gerechnet, nur Figur und Licht. */
  private drawRift(dt: number): void {
    const R = this.ride;
    const cam = this.gfx.camera;
    this.gfx.renderer.getDrawingBufferSize(this.bufSize).multiplyScalar(this.gfx.quality.scale);
    this.rift.update(R, dt, cam, this.bufSize.x, this.bufSize.y, this.model.root.position.z - 1.5);
    const inside = R.mode === 'inside';
    cam.layers.set(inside ? RIFT_LAYER : 0);
    // Durchscheinendes vor der Figur würde über dem Riss-Raum liegen
    this.shadow.visible = this.ambient.points.visible = this.groundFog.mesh.visible = R.mode !== 'exit';
    // Der Riss-Raum ist Nacht; mit dem Ausgang kommt das Licht der neuen Welt
    const dark = inside ? 1 : R.mode === 'exit' ? Math.max(0, 1 - R.open) : 0;
    this.gfx.fx.night = this.night + (1 - this.night) * dark;
  }

  /** Durchs Portal: neue Runde – schneller, andere Song-Variation, neue Himmelsfarbe. */
  private startRound(r: number): void {
    const before = this.world;
    this.setWorld(this.plan.at(r));
    const fresh = before !== this.world || this.worldShown !== this.world.id;
    this.worldShown = this.world.id;
    this.round = r;
    // Himmelsfarbe dreht sich erst weiter, wenn eine Welt erneut drankommt
    this.hue = this.world.boss ? 0 : this.plan.visit(r) * TUNING.run.hueShift;
    this.startColorBlend(this.dim.active, this.dim.active);
    this.blendColors(1);
    this.collapse.portal();
    this.rig.kick();
    this.heldPortal.item = null;
    if (DEBUG.boss && this.world.boss && !fresh) {
      if (this.boss.alive) this.nextPhase();
      return;
    }
    this.hud.flashShift('#ffffff', false);
    this.hud.popup(fresh ? this.world.name.toUpperCase() : `RUNDE ${r + 1}`, 'round');
    this.audio.sfx?.portal();
    this.enterBoss();
    this.showBoss();
  }

  // ---------- Endgegner (Nexus) ----------

  /** Welt betreten: ist hier ein Endgegner, erwacht er (nur Logik). */
  private enterBoss(): void {
    this.bossFresh = this.boss.enter(DEBUG.boss && this.world.boss ? Math.max(0, this.plan.bossRound(this.round)) : -1);
    this.brokenShown = this.boss.broken;
    this.finaleShown = false;
  }

  /** Lebensleiste und Figur zeigen oder verstecken, frisch erwacht mit Gebrüll. */
  private showBoss(): void {
    const name = DEBUG.boss ? this.world.boss : undefined;
    this.hud.setBoss(name ?? null, this.boss.hp);
    if (name) this.bossRig.wake(this.bossFresh, this.brokenShown);
    else this.bossRig.hide();
    if (this.bossFresh) {
      this.bossFresh = false;
      this.audio.sfx?.roar();
      this.hud.banner(`PHASE ${this.boss.phase + 1}`, TUNING.boss.phases[this.boss.phase].name);
    }
  }

  /** Runde vorbei, er steht noch: nächste Phase (oder Raserei) – Gebrüll, Druckwelle, Banner. */
  private nextPhase(): void {
    this.boss.enter(Math.max(0, this.plan.bossRound(this.round)));
    const B = TUNING.boss;
    this.hud.banner(this.boss.frenzy > 0 ? 'ER GIBT NICHT AUF' : `PHASE ${this.boss.phase + 1}`, this.boss.frenzy > 0 ? B.frenzyName : B.phases[this.boss.phase].name);
    this.hud.flashShift(hex(PALETTE.danger), true);
    this.bossRig.roar();
    this.audio.music?.impact();
    this.audio.sfx?.roar();
    this.audio.sfx?.shockwave();
    this.rig.land();
  }

  /** Konter-Tore: durchfahren = die Figur holt aus und greift an; der Schaden zählt beim Einschlag. */
  private updateDucks(dz: number, dt: number): void {
    const p = this.player;
    this.ducks.update(dz, dt, p.x, p.y, p.wall !== 0 ? -1 : p.occupiedLane, p.wall);
    const n = this.ducks.joined;
    if (n === 0) return;
    this.ducks.joined = 0;
    this.audio.sfx?.quack(n);
    this.model.emote('happy', 1.6);
  }

  /** Zu viele Dimensionswechsel in kurzer Zeit: der Figur wird schwindlig (nur Mimik). */
  private countTap(): void {
    const E = TUNING.eggs;
    this.tapTimes[this.tapAt] = this.runTime;
    this.tapAt = (this.tapAt + 1) % E.dizzyTaps;
    if (this.runTime - this.tapTimes[this.tapAt] > E.dizzyWindow) return;
    this.tapTimes.fill(-99);
    this.model.emote('dizzy', E.dizzyTime);
    this.audio.sfx?.dizzy();
    this.hud.popup('MIR IST SCHLECHT …', 'near');
  }

  /** Titelbild: die Figur reagiert auf Antippen. */
  private pokeHero(n: number): string | null {
    const E = TUNING.eggs;
    const sfx = this.audio.sfx;
    if (n % E.bigHeadPokes === 0) {
      this.bigHead = !this.bigHead;
      this.model.bigHead(this.bigHead);
      this.model.emote('wide', 1.5);
      sfx?.quack(3);
      return this.bigHead ? 'DICKKOPF-MODUS!' : 'WIEDER NORMAL';
    }
    const k = n % E.bigHeadPokes;
    if (k === 9) {
      this.model.emote('dizzy', 2.4);
      sfx?.dizzy();
      return 'GLEICH PASSIERT WAS …';
    }
    if (k === 3 || k === 7) this.titleFlip = 1;
    else this.model.cast(CAST_KINDS[k % CAST_KINDS.length]);
    this.model.emote(k > 6 ? 'wide' : 'happy', 1.4);
    sfx?.uiClick();
    return k === 1 ? 'HEY!' : k === 5 ? 'DAS KITZELT!' : null;
  }

  private updateStrikes(dz: number, dt: number): void {
    const S = this.strikes;
    const p = this.player;
    S.advance(dz, dt, p.wall !== 0 ? -1 : p.occupiedLane);
    if (S.missed > 0) {
      this.missRow += S.missed;
      S.missed = 0;
      if (this.boss.alive) this.boss.miss();
      if (DEBUG.eggs && this.missRow >= TUNING.eggs.yawnMisses && this.boss.alive) {
        this.missRow = 0;
        this.bossRig.yawn();
        this.audio.sfx?.yawn();
        this.hud.popup('*GÄHN*', 'near');
      }
    }
    if (S.passed > 0) {
      S.passed = this.missRow = 0;
      if (this.boss.alive) {
        this.boss.counter();
        this.strike();
        this.collapse.gain(TUNING.boss.spearCollapse);
        this.style += TUNING.boss.spearStyle;
        if (this.mode === 'free') this.hud.gain(TUNING.boss.spearStyle);
        this.audio.sfx?.counter(this.boss.streak);
      }
    }
    this.updateCounters(dt);
  }

  /** Die Figur führt den Konter aus: vier Arten im Wechsel, für den letzten Schlag der große Strahl. */
  private strike(): void {
    const last = this.boss.finale && this.boss.onBrink;
    this.castAt = (this.castAt + 1 + Math.floor(Math.random() * 2)) % CAST_KINDS.length;
    const kind = DEBUG.cast ?? (last ? 'beam' : CAST_KINDS[this.castAt]);
    const S = TUNING.strike;
    this.counters.start(kind, this.boss.spear, this.model.cast(kind), 1 + Math.min(S.growthMax, Math.max(0, this.boss.streak - 1)) * S.growth);
    this.audio.sfx?.charge();
  }

  /** Fliegende Konter weiterführen: Loslassen und Einschlag mit Ruck, Licht und Ton. */
  private updateCounters(dt: number): void {
    const C = this.counters;
    C.update(dt, this.model.handWorld(this.tmpH), this.bossRig.eye(this.tmpV));
    for (const k of C.released) {
      if (k === 'beam') this.hud.flashShift('#ffffff', true);
      this.jets.burst(this.player.x, this.player.y + 1.4, -0.6, 22, this.speed);
      this.rig.kick();
      if (k === 'fist') this.rig.land();
      if (k === 'beam') this.bossSlow = TUNING.boss.slowmo;
      this.audio.sfx?.cast(k);
    }
    C.released.length = 0;
    for (const h of C.impacts) {
      this.audio.sfx?.spearHit(h.kind === 'fist' || h.kind === 'beam');
      this.rig.kick();
      if (h.kind === 'fist' || h.kind === 'beam') {
        this.rig.land();
        this.hud.flashShift('#ffffff', false);
      }
      this.bossRig.jolt(h.kind, h.side);
      this.hurtBoss(h.damage, true);
    }
    C.impacts.length = 0;
  }

  /** Riesenarme, Strahlen, Besiegt-Szene: Optik weiterlaufen lassen und auf Einschläge reagieren. */
  private updateBossRig(dt: number): void {
    const r = this.bossRig;
    const b = this.boss;
    b.finale = b.alive && (b.frenzy > 0 || (b.phase === BOSS_PHASES - 1 && isFinale(this.clock.beat)));
    b.pace = b.frenzy > 0 ? 1 : Math.min(1, Math.max(0, (this.clock.beat - roundStartBeat(this.round)) / (PORTAL_SLOT * TUNING.chunk.beats)));
    const last = b.finale && b.onBrink;
    this.strikes.setGold(last);
    this.counters.setGold(last || b.hp <= 0);
    if (last && !this.finaleShown) {
      // Der nächste Speer entscheidet
      this.finaleShown = true;
      this.hud.banner('EIN TREFFER NOCH', 'JETZT!', 'gold');
      this.audio.sfx?.roar();
      this.rig.land();
    }
    r.update(dt, this.clock.beat, this.obstacles.active, this.speed, b.alive, b.fury, this.player.x, b.onBrink);
    const e = r.events;
    if (e.slams > 0) {
      e.slams = 0;
      this.rig.land();
      this.audio.sfx?.slam();
    }
    if (e.waves > 0) {
      e.waves = 0;
      this.rig.land();
      this.rig.kick();
      this.audio.sfx?.shockwave();
    }
    if (e.claps > 0) {
      e.claps = 0;
      this.rig.kick();
      this.audio.sfx?.maw();
    }
    if (e.throws > 0) {
      e.throws = 0;
      this.audio.sfx?.hurl();
    }
    if (e.aims > 0) {
      e.aims = 0;
      this.audio.sfx?.aim();
    }
    if (e.beams > 0) {
      e.beams = 0;
      this.audio.sfx?.beam();
    }
    if (this.bossPopup > 0 && (this.bossPopup -= dt) <= 0) this.hud.banner(this.world.boss ?? '', 'BESIEGT!', 'gold');
    if (e.exploded) {
      e.exploded = false;
      this.bossDefeated();
      this.bossPopup = TUNING.boss.popupAfter;
      if (this.mode === 'level') this.victoryIn = TUNING.boss.victoryAfter;
    }
  }

  /** spear: Treffer durch einen Konter (nur der kann ihn im Finale fällen). */
  private hurtBoss(amount: number, spear = false): void {
    const r = this.boss.damage(amount, spear);
    if (r === 'none') return;
    this.hud.setBoss(this.world.boss ?? null, this.boss.hp, spear);
    if (spear) this.bossRig.hit(true);
    if (r !== 'dead') {
      if (this.boss.broken > this.brokenShown) this.breakArmor();
      return;
    }
    // Todestreffer: Zeitlupe, alle Hindernisse zerbrechen – Zeit zum Zuschauen
    this.bossSlow = TUNING.boss.slowmo;
    this.bossRig.die();
    // Musik taucht ab und kommt mit der Explosion zurück
    this.audio.music?.dip();
    this.obstacles.smashAll();
    this.strikes.clear();
    this.hud.flashShift('#ffffff', true);
    this.rig.kick();
    this.audio.sfx?.roar();
    this.audio.sfx?.smash();
    // Das Portal war schon abgesagt: doch noch aufstellen, wenn es sich ausgeht
    const h = this.heldPortal;
    if (h.item && this.mode === 'free' && h.beat - this.clock.beat > 3) {
      this.plan.shorten(this.round);
      this.spawnItem(h.item, h.beat - this.clock.beat, h.speed);
    }
    h.item = null;
  }

  /** Ein Drittel ist weg: Panzer bricht, kurze Zeitlupe, der Kollaps weicht. */
  private breakArmor(): void {
    while (this.brokenShown < this.boss.broken) this.bossRig.breakArmor(this.brokenShown++);
    this.bossSlow = TUNING.boss.slowmo;
    this.collapse.gain(TUNING.boss.breakCollapse);
    this.hud.banner('TREFFER', 'PANZER BRICHT!', 'gold');
    this.hud.flashShift('#ffffff', true);
    this.rig.kick();
    this.rig.land();
    this.audio.sfx?.armorBreak();
    this.audio.music?.impact();
  }

  /** Die große Explosion: Punkteregen, Kollaps weit weg, Boost voll. */
  private bossDefeated(): void {
    const W = TUNING.boss;
    this.style += W.winStyle;
    if (this.mode === 'free') this.hud.gain(W.winStyle);
    this.collapse.bossDown();
    this.audio.music?.impact();
    this.boost.add(W.winBoost);
    this.hud.flashShift('#ffffff', true);
    this.rig.kick();
    this.rig.land();
    this.jets.burst(this.player.x, 1.5, -1, 60, this.speed);
    this.audio.sfx?.roar();
    this.audio.sfx?.portal();
  }

  // ---------- Boost, Tricks, Bonus ----------

  private igniteBoost(): void {
    if (!this.boost.ignite()) return;
    this.boostHints++;
    this.collapse.boost();
    this.rig.kick();
    this.hud.flashShift(hex(PALETTE.boost), true);
    this.audio.sfx?.boost();
    this.audio.music?.setBoost(true);
  }

  private endBoost(): void {
    this.audio.music?.setBoost(false);
    // Kurz unverwundbar nach dem Boost, damit man nicht direkt in etwas kracht
    this.player.invulnerable = Math.max(this.player.invulnerable, 0.5);
  }

  private smash(o: Obstacle): void {
    this.obstacles.smash(o);
    this.style += TUNING.boost.smashStyle * this.combo;
    this.hurtBoss(TUNING.boss.smash);
    this.jets.burst(this.player.x, 1, -0.5, 24, this.speed);
    this.rig.kick();
    this.audio.sfx?.smash();
  }

  /** Knapp vorbei: kurz vorher aus der Spur des Hindernisses gewechselt. */
  private checkNearMiss(o: Obstacle): void {
    if (o.hit || o.smashT >= 0 || (o.type !== 'wall' && o.type !== 'meteor' && o.type !== 'mover' && o.type !== 'long' && o.type !== 'dancer')) return;
    if (!inDim(o, this.dim.active) || this.state !== 'run') return;
    const lane = this.player.occupiedLane;
    const from = this.lastLaneFrom;
    if (from < 0 || this.runTime - this.lastLaneChange > TUNING.nearMiss.window) return;
    if ((o.lanes & (1 << from)) === 0 || (o.lanes & (1 << lane)) !== 0 || Math.abs(lane - from) !== 1) return;
    this.lastLaneFrom = -1; // pro Ausweichen nur einmal
    this.boost.add(TUNING.nearMiss.boostGain);
    this.style += TUNING.nearMiss.style * this.combo;
    this.hud.gain(TUNING.nearMiss.style * this.combo);
    this.audio.sfx?.nearMiss(lane < from ? -1 : 1);
    if (DEBUG.eggs && o.type === 'dancer') this.model.emote('happy', 1.4);
  }

  /** Splitter: kleine Punkte, etwas Boost, ein Ton aus dem Akkord der Musik. */
  private collectShards(n: number): void {
    if (n <= 0) return;
    const S = TUNING.shards;
    this.shardCount += n * S.worth;
    this.save.data.shards += n * S.worth;
    this.style += S.style * n * this.combo;
    this.boost.add(S.boost * n);
    this.hud.setShards(this.shardCount);
    this.audio.sfx?.shard(this.audio.music?.chordNow ?? null);
  }

  private grantPower(k: PowerKind): void {
    this.powers.grant(k);
    this.hud.flashShift(hex(TUNING.power.colors[k]), true);
    this.jets.burst(this.player.x, this.player.y + 1, 0, 24, this.speed);
    this.audio.sfx?.power(k);
  }

  /** Leuchthülle, Zweites Ich, HUD-Anzeige. */
  private updatePowerVisuals(dt: number): void {
    const pw = this.powers;
    const root = this.model.root;
    const k = pw.kind;
    // Kurz vor Ablauf blinkt die Hülle
    const blink = pw.left < 2 && k >= 0 ? Math.floor(this.t * 10) % 2 === 0 : true;
    this.aura.visible = (k === 1 || k === 2) && blink && this.state === 'run';
    if (this.aura.visible) {
      const col = k === 2 && Math.floor(this.t * 8) % 2 === 0 ? TUNING.power.colors[3] : TUNING.power.colors[k];
      (this.auraMat.uniforms.uColor.value as THREE.Color).setHex(col);
      const s = 1.05 + Math.sin(this.t * 7) * 0.05;
      this.aura.position.set(root.position.x, root.position.y + 0.85, 0);
      this.aura.scale.set(s * 0.85, s * 1.15, s * 0.85);
    }
    // Zweites Ich schwebt versetzt hinter dir, macht alles mit
    this.echoFade = Math.max(0, this.echoFade - dt * 2.5);
    const showEcho = (pw.echo && blink) || this.echoFade > 0;
    this.echo.visible = showEcho && this.state === 'run';
    if (this.echo.visible) {
      for (const [a, b] of this.echoPairs) {
        b.position.copy(a.position);
        b.quaternion.copy(a.quaternion);
        b.scale.copy(a.scale);
      }
      const side = this.player.lane === 2 ? -1 : 1;
      const lag = this.echoFade > 0 ? 1 + (1 - this.echoFade) * 2 : 1;
      // Schräg vor dir, etwas höher und kleiner – verdeckt nicht die Sicht
      this.echo.position.set(root.position.x + side * 0.85 * lag, root.position.y + 0.5 + Math.sin(this.t * 3) * 0.1, -1.6 * lag);
      this.echo.rotation.copy(root.rotation);
      const sc = (this.echoFade > 0 ? 1 + (1 - this.echoFade) : 1) * 0.7;
      this.echo.scale.setScalar(sc);
    }
    if (k === 2) this.gfx.fx.chroma = Math.max(this.gfx.fx.chroma, TUNING.render.chroma * 0.35);
    this.hud.setPower(k, k >= 0 ? POWER_NAMES[k] : '', k >= 0 ? hex(TUNING.power.colors[k]) : '#fff', pw.fraction);
  }

  /** Rampen, Rails, Ringe. */
  private updatePickups(dt: number): void {
    const p = this.player;
    const pr = this.pickProbe;
    pr.lane = p.occupiedLane;
    pr.y = p.y;
    pr.airborne = p.airborne;
    pr.prevY = this.prevY;
    pr.vy = p.vy;
    pr.lift = this.boost.active || p.invulnerable > 0;
    pr.wall = p.wall;
    const r = interact(this.pickups.active, pr, this.dim.active, this.pickups.result);
    if (p.wall !== 0) {
      // Seitenwand: Punkte und Boost laden, Funken an der Wand; Wand zu Ende (oder weg in dieser Dimension) → runter
      if (!(p.wall < 0 ? r.wallL : r.wallR)) this.leaveWall(true);
      else {
        this.wallTime += dt;
        this.boost.add(TUNING.wallride.boostPerSec * dt);
        this.grindSpark -= dt;
        if (this.grindSpark <= 0) {
          this.grindSpark = 0.04;
          this.sparks.burst(p.wall * (TUNING.wallride.wallX - 0.05), p.y - 0.3, 0.4, 2, this.speed);
        }
      }
    }
    p.groundY = r.groundY;
    // Rail ist massiv: am Boden dagegen = Crash (im Boost schwebt man durch)
    if ((r.railHit || r.wagonHit) && p.invulnerable <= 0 && !this.dim.rescuing) this.crash();
    if (r.power >= 0) this.grantPower(r.power as PowerKind);
    if (r.launch && p.canAct) {
      p.launch();
      this.tricks.length = 0;
      this.rig.kick();
      this.audio.sfx?.ramp();
    }
    // Grinden: hohe Rail, Board quer, Funken, Klacken an jedem Pfosten (im Achteltakt)
    const grind = r.grinding && p.canAct && !p.airborne;
    if (grind !== this.grinding) {
      this.grinding = grind;
      if (grind) {
        this.grindTime = 0;
        this.audio.sfx?.grindStart();
        this.sparks.burst(p.x, TUNING.grind.railHeight, 0.3, 16, this.speed);
      } else {
        // Rail-Ende: kleiner Hüpfer runter statt plumpem Fallen
        if (!p.airborne && p.y > 0.3) p.pop();
        const pts = Math.round(TUNING.grind.stylePerSec * this.grindTime * (1 + this.grindTime * TUNING.grind.growth) * this.combo);
        if (pts > 0) this.hud.gain(pts);
      }
      this.audio.sfx?.setGrind(grind);
    }
    if (grind) {
      this.grindTime += dt;
      // Je länger der Grind, desto mehr Punkte pro Sekunde
      this.style += TUNING.grind.stylePerSec * (1 + this.grindTime * TUNING.grind.growth * 2) * dt * this.combo;
      this.boost.add(TUNING.grind.boostPerSec * dt);
      this.audio.sfx?.setGrindSpeed(this.speed);
      this.grindSpark -= dt;
      if (this.grindSpark <= 0) {
        this.grindSpark = 0.025;
        this.sparks.burst(p.x + (Math.random() - 0.5) * 0.3, TUNING.grind.railHeight + 0.05, 0.5, 3, this.speed);
      }
      if (r.clack) {
        this.audio.sfx?.grindClack();
        this.sparks.burst(p.x, TUNING.grind.railHeight, 0.4, 6, this.speed);
      }
    }
    // Ringe
    for (let i = 0; i < r.rings; i++) {
      this.boost.add(TUNING.boost.fromRing);
      this.hurtBoss(TUNING.boss.ring);
      this.style += TUNING.ring.style * this.combo;
      this.hud.gain(TUNING.ring.style * this.combo);
      this.audio.sfx?.ring();
      this.jets.burst(r.ringX, r.ringY, 0, 14, this.speed);
    }
  }

  /** Von der Seitenwand runter: Punkte für die Zeit, Bonus wer bis zum Ende drangeblieben ist. */
  private leaveWall(ended: boolean): void {
    const p = this.player;
    if (p.wall === 0) return;
    p.leaveWall();
    this.audio.sfx?.setGrind(false);
    this.audio.sfx?.jump();
    const W = TUNING.wallride;
    const full = ended && this.wallTime > 0.8;
    const pts = Math.round((W.stylePerSec * this.wallTime + (full ? W.endBonus : 0)) * this.combo);
    if (pts > 0) {
      this.style += pts;
      this.hud.gain(pts);
    }
    this.wallTime = 0;
  }

  /** Landung: Tricks werten – sauber gelandet = Style + Boost, sonst nichts. */
  private landTricks(): void {
    const p = this.player;
    const n = p.airTricks;
    if (n > 0) {
      if (p.landedClean) {
        let mult = 0;
        for (let i = 0; i < n; i++) mult += 1 + i * TUNING.trick.chainBonus;
        const pts = TUNING.trick.style * mult * this.combo;
        this.style += pts;
        this.boost.add(TUNING.trick.boostGain * n);
        // Kein Text pro Trick – Punkte leuchten am Score auf, Glocken-Motiv bestätigt
        this.hud.gain(Math.round(pts));
        this.audio.sfx?.trickLanded(n);
      } else {
        this.audio.sfx?.sloppy();
      }
    }
    this.tricks.length = 0;
    p.airTricks = 0;
  }

  /** Bildrand glüht in der Zielfarbe, je näher der Zwang; im Perfect-Fenster pulsiert er. */
  private updateCue(): void {
    const th = forcingThreat(this.obstacles.active, this.player.occupiedLane, this.dim.active, this.speed);
    const target = hex(this.world[otherDim(this.dim.active)].jet);
    let k = 0;
    if (th !== null && th < DT.cueFrom && this.dim.cooldown <= 0) {
      const beat = this.clock.beat % 1;
      k = isPerfectTime(th) ? 0.75 + 0.25 * Math.cos(beat * Math.PI * 2) : 0.1 + 0.45 * (1 - th / DT.cueFrom);
    }
    this.hud.setCue(k, target);
    // Erste Runs: „TIPPEN!“ als Hinweis
    const tap = this.save.data.hintShifts < DT.hintShifts && th !== null && th < 0.8;
    const jump = !tap && this.save.data.hintJumps < TUNING.obstacles.trapHints && this.trapAhead();
    this.hud.setHint(tap || jump, jump ? '#ffd36a' : target, jump ? 'SPRINGEN!' : 'TIPPEN!');
  }

  /** Steht direkt vor dem Board eine Stachelfalle (oder Feuerlinie/Schockwelle) und ist es schon in der Sprung-Spur? */
  private trapAhead(): boolean {
    for (const o of this.obstacles.active) {
      if (o.ghost || o.smashT >= 0 || (o.type !== 'cut' && o.type !== 'wave' && (o.type !== 'trap' || o.gearLane !== this.player.occupiedLane))) continue;
      const t = -(o.z + o.length / 2 + TUNING.player.halfLength) / Math.max(1, this.speed);
      if (t > 0.05 && t < 0.5) return this.player.y < 0.1;
    }
    return false;
  }

  /** Risse auf der Fahrbahn vor Riss-Wände der aktiven Dimension, Düsen-Flackern. */
  private updateWarnings(list: readonly Obstacle[]): void {
    const hl = TUNING.player.halfLength;
    const beatPulse = 0.5 + 0.5 * Math.cos((this.clock.beat % 1) * Math.PI * 2);
    for (const o of list) {
      if (!o.crack) continue;
      const dist = (-(o.z + o.length / 2) - hl) * (o.maw ? TUNING.obstacles.waveFactor : 1);
      const t = this.speed > 0 ? dist / (this.speed * (o.maw ? TUNING.obstacles.waveFactor : 1)) : 99;
      const show = !o.ghost && t < DT.crackWarn && dist > 0;
      o.crack.visible = show;
      if (!show || o.smashT >= 0) {
        o.crack.visible = false;
        continue;
      }
      if (!o.warned) {
        o.warned = true;
        this.jetFlicker = DT.jetFlicker;
        this.audio.sfx?.riser(t);
      }
      const k = 1 - t / DT.crackWarn;
      o.crack.scale.z = Math.max(0.01, Math.min(dist, k * dist * 1.1));
      const mat = o.crack.material as THREE.MeshBasicMaterial;
      // Im Perfect-Fenster pulsiert der Riss hell im Beat
      mat.opacity = isPerfectTime(t) ? 0.7 + 0.3 * beatPulse : 0.25 + 0.5 * k;
      mat.color.setHex(isPerfectTime(t) ? 0xffffff : PALETTE.danger);
    }
  }

  private updatePlayerVisuals(dt: number): void {
    const p = this.player;
    const hover = 0.35 + Math.sin(this.t * 6) * 0.03;
    // Auf der Rail gleitet das Board sichtbar höher, mit leichtem Wackeln
    // Auf der Rail sitzt das Brett direkt auf dem Rohr (weniger Schweben)
    this.slide += ((this.grinding ? 1 : 0) - this.slide) * Math.min(1, dt * 18);
    // Seitenwand: Board quer an der Wand, Figur zeigt zur Straße
    const wt = p.wallT * p.wallT * (3 - 2 * p.wallT);
    const hov = hover * (1 - this.slide * 0.75) * (1 - wt);
    this.model.root.position.set(p.x - this.wallSide * hover * 0.6 * wt, p.y + hov + this.ride.calm * TUNING.rift.float, 0);
    this.model.root.rotation.z = this.wallSide * TUNING.wallride.roll * RAD * wt;
    // Kickflip: nur das Brett dreht sich um die Längsachse
    const kf = p.flipT;
    this.model.deck.rotation.z = kf < 1 ? (kf * kf * (3 - 2 * kf)) * Math.PI * 2 : 0;
    this.model.boost += ((this.boost.active || this.ride.launch > 0.3 ? 1 : 0) - this.model.boost) * Math.min(1, dt * 8);
    const b = this.model.body;
    if (p.airborne) {
      // Salto: endet genau zur Landung, bei schneller Landung beschleunigt
      const rate = p.fastLanding ? 6 : 1 / (p.bigAir ? TUNING.ramp.airTime : TUNING.jump.airTime);
      this.flip = Math.min(1, this.flip + dt * rate);
    } else {
      this.flip = 0;
    }
    if (p.justLanded && this.state === 'run') this.landTricks();
    if (p.justLanded) {
      this.audio.sfx?.land();
      this.model.land();
      this.jets.burst(p.x, 0.1, 0.3, 18, this.speed);
      this.rig.land();
    }
    if (p.tumble > 0) {
      const k = 1 - p.tumble / TUNING.crash.tumble;
      b.rotation.set(Math.sin(k * Math.PI) * 0.6, k * Math.PI * 2, Math.sin(k * Math.PI * 2) * 0.4);
    } else {
      const f = this.flip;
      const flipEase = f * f * (3 - 2 * f);
      const s = p.spinT;
      const spinEase = 1 - (1 - s) * (1 - s);
      // Boardslide: Brett quer, leicht wackelnd, Figur geht in die Hocke
      const sl = this.slide;
      const wobble = sl * Math.sin(this.t * 22) * 0.06;
      b.rotation.set(flipEase * Math.PI * 2, (s < 1 ? -p.spinDir * spinEase * Math.PI * 2 : 0) + sl * Math.PI * 0.5, -p.tilt * RAD + wobble + Math.sin(this.t * 1.9) * 0.2 * this.ride.calm);
      b.scale.set(1, 1 - sl * 0.12, 1);
    }
    this.model.root.visible = p.invulnerable <= 0 || p.tumble > 0 || this.echoFade > 0 || Math.floor(this.t * 16) % 2 === 0;
    this.updatePowerVisuals(dt);
    this.shadow.position.set(p.x, p.groundY + 0.02, 0.2);
    const sh = Math.max(0.3, 1 - (p.y - p.groundY) / 4) * (1 - wt);
    this.shadow.scale.set(0.8 * sh, 1.6 * sh, 1);

    // Düsenfarbe = Dimension, flackert kurz in der anderen Farbe als Warnung
    const d = this.dim.active;
    if (this.boost.active) {
      this.setJetColor(PALETTE.boost);
    } else if (this.jetFlicker > 0) {
      this.jetFlicker -= dt;
      const alt = Math.floor(this.t * 24) % 2 === 0;
      this.setJetColor(this.world[alt ? otherDim(d) : d].jet);
    } else {
      this.setJetColor(this.world[d].jet);
    }

    // Haltung: in der Luft Arme hoch, beim großen Sprung ohne Trick greift die Hand ans Brett (Grab)
    const k = Math.min(1, dt * 10);
    this.airPose += ((p.airborne ? 1 : this.ride.calm * 0.55) - this.airPose) * k;
    const grab = p.airborne && p.bigAir && p.spinT >= 1 && p.flipT >= 1 && p.y > 1.2 ? 1 : 0;
    this.grabPose += (grab - this.grabPose) * k;
    this.model.pose(this.airPose, this.grabPose, -p.tilt / 25);
    this.model.rhythm(this.clock.beat, Math.min(1, Math.max(0, (this.speed - TUNING.speed.start) / (TUNING.speed.max - TUNING.speed.start))), this.slide);
    this.model.update(dt, 0.8 + (this.speed / TUNING.speed.max) * 0.8);
    this.model.updateNozzles();
    this.jets.update(dt, this.speed, this.model.nozzleWorld, true);
    this.trail.update(dt, this.speed, this.model.nozzleWorld, this.model.boost);
    this.track.setBoard(p.x, 0.9, p.y, this.model.boost);
    this.sparks.update(dt, this.speed, this.model.nozzleWorld, false);
  }
}
