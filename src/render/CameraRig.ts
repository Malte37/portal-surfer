// Kamera folgt dem Board, Sichtfeld wächst mit Tempo, Zittern ab 35 m/s.
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { bendUniforms, rollAt } from './bend';

const C = TUNING.camera;
const RIFT = TUNING.rift;
const RAD = Math.PI / 180;

export class CameraRig {
  private x = 0;
  private shakeT = 0;
  private crashShake = 0;
  private readonly target = new THREE.Vector3();
  noShake = false;
  /** Riss, je 0..1: Sog, Schweben, Katapult (Sichtfeld, sanftes Pendeln). */
  pull = 0;
  calm = 0;
  launch = 0;
  private tt = 0;
  private fovSmooth = 60;
  /** Kurzer Sichtfeld-Stoß (Dimensionssprung), klingt von selbst ab. */
  private punch = 0;

  fovPunch(deg: number): void {
    this.punch = Math.max(this.punch, deg);
  }

  constructor(private readonly cam: THREE.PerspectiveCamera) {}

  private dip = 0;
  /** Geglättete Bodenhöhe (Waggondach, Rail): Kamera steigt voll mit, nur der Sprung zählt halb. */
  private floor = 0;
  private roll = 0;
  /** Seitenwand −1..1: Kamera neigt sich mit. */
  wall = 0;

  /** Neuer Lauf: sofort hinter dem Board, ohne Nachschwingen vom letzten Mal. */
  reset(): void {
    this.x = this.floor = this.roll = this.dip = this.punch = this.wall = this.crashShake = 0;
    this.fovSmooth = this.baseFov();
  }

  crash(): void {
    this.crashShake = 1;
  }

  /** Kleiner Kamera-Ruck nach unten bei der Landung. */
  land(): void {
    this.dip = 1;
  }

  /** Kurzer Ruck (Perfect Shift). */
  kick(): void {
    this.dip = -1.4;
  }

  /** Sichtfeld fürs Hochformat: alle 3 Spuren am Board sichtbar halten. */
  private baseFov(): number {
    const d = Math.hypot(C.height, C.distance);
    const halfH = Math.atan(C.minVisibleWidth / 2 / d);
    const v = (2 * Math.atan(Math.tan(halfH) / this.cam.aspect)) / RAD;
    return Math.max(C.fovMin, v);
  }

  update(dt: number, playerX: number, playerY: number, speed: number, floorY = 0): void {
    const k = 1 - Math.exp(-C.followRate * dt);
    this.floor += (floorY - this.floor) * (1 - Math.exp(-C.floorRate * dt));
    const jumpY = Math.max(0, playerY - this.floor);
    const lift = this.floor * (1 + C.floorExtra);
    this.x += (playerX * C.followX - this.x) * k;

    const sp = Math.min(1, Math.max(0, (speed - TUNING.speed.start) / (TUNING.speed.max - TUNING.speed.start)));
    const fov = this.baseFov() + (C.fovMax - C.fovMin) * sp + this.pull * RIFT.fov[0] + this.calm * RIFT.fov[1] + this.launch * RIFT.fov[2];
    this.fovSmooth += (fov - this.fovSmooth) * k;
    this.punch -= this.punch * Math.min(1, dt * 7);
    const f = this.fovSmooth + this.punch;
    if (Math.abs(f - this.cam.fov) > 0.01) {
      this.cam.fov = f;
      this.cam.updateProjectionMatrix();
    }

    // Zittern
    this.shakeT += dt;
    this.crashShake = Math.max(0, this.crashShake - dt * 2.5);
    let amp = 0;
    if (!this.noShake) {
      if (speed > C.shakeFromSpeed) amp += C.shakeMax * Math.min(1, (speed - C.shakeFromSpeed) / (TUNING.speed.max - C.shakeFromSpeed));
      amp += C.crashShake * this.crashShake * this.crashShake;
    }
    const sx = amp * (Math.sin(this.shakeT * 53) + Math.sin(this.shakeT * 31)) * 0.5;
    const sy = amp * (Math.sin(this.shakeT * 47 + 1) + Math.sin(this.shakeT * 29)) * 0.5;

    this.dip -= this.dip * Math.min(1, dt * 12);
    const dipY = -this.dip * 0.12;
    this.cam.position.set(this.x + sx, C.height + lift + jumpY * 0.5 + sy + dipY, C.distance + this.floor * C.floorBack);
    // In Kurven/Hügel hineinschauen und mitneigen
    const B = TUNING.bend;
    const bend = bendUniforms.uBend.value;
    const la2 = B.camLookDist * B.camLookDist;
    this.target.set(this.x * 0.8 + bend.x * la2 * B.camLook, C.lookHeight + this.floor + jumpY * 0.4 + bend.y * la2 * B.camLook, -C.lookAhead);
    this.cam.lookAt(this.target);
    const roll = (-bend.x / (B.side * B.maxScale)) * B.camRoll * RAD + this.wall * TUNING.wallride.camRoll * RAD + rollAt(TUNING.roll.camAt) * TUNING.roll.camRoll;
    this.roll += (roll - this.roll) * k;
    this.tt += dt;
    this.cam.rotateZ(this.roll + Math.sin(this.tt * 1.4) * RIFT.roll * this.calm);
  }
}
