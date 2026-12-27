// Audio-Motor: lädt Tone.js nach, schaltet Audio auf dem iPhone beim ersten Tippen frei,
// verwaltet Musik/Effekte-Lautstärke und Pause.
import type * as ToneNS from 'tone';
import { TUNING } from '../config/tuning';
import { LeadIn } from './LeadIn';
import { Lobby } from './Lobby';
import { Music } from './Music';
import { Sfx } from './Sfx';
import { PUMPKIN_SONG } from './songs/pumpkin';
import { PIXEL_SONG } from './songs/pixel';
import { CLOCKWORK_SONG } from './songs/clockwork';
import { TOY_SONG } from './songs/toy';
import { DESERT_SONG } from './songs/desert';
import { JUNGLE_SONG } from './songs/jungle';
import { NEXUS_SONG } from './songs/nexus';

type T = typeof ToneNS;

const SONGS = [PUMPKIN_SONG, PIXEL_SONG, CLOCKWORK_SONG, TOY_SONG, DESERT_SONG, JUNGLE_SONG, NEXUS_SONG];

export const MAKEUP_GAIN = 1.9;

/**
 * Ereignisse, die den Ton freischalten. Auf dem iPhone zählt bei Touch erst das Loslassen (pointerup/touchend) als
 * erlaubte Nutzeraktion, das Aufsetzen allein nicht – sonst bliebe alles stumm bis zur nächsten Berührung.
 */
export const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;

export class AudioEngine {
  music: Music | null = null;
  sfx: Sfx | null = null;
  private ctx: AudioContext | null = null;
  private loading: Promise<T> | null = null;
  private musicVol: ToneNS.Gain | null = null;
  private sfxVol: ToneNS.Gain | null = null;
  private vol = { music: 0.8, sfx: 0.8 };
  readonly lobby = new Lobby();
  /** Vorspiel: braucht Tone.js nicht, klingt deshalb schon beim allerersten Start. */
  readonly leadIn = new LeadIn(SONGS);
  /** Absichtlich angehalten (Pause, App im Hintergrund): Berührungen wecken den Ton dann nicht. */
  private held = false;
  /** Wächter: letzte Audio-Zeit, wie lange sie schon steht (s). */
  private lastTime = -1;
  private stuck = 0;
  private wait = 0;
  /** Wird aufgerufen, sobald Musik und Effekte bereit sind. */
  onReady: (() => void) | null = null;

  get ready(): boolean {
    return this.music !== null;
  }

  /** Tone.js schon im Hintergrund laden (ohne AudioContext). */
  preload(): void {
    this.loading ??= import('tone');
  }

  /** Ton bei jeder erlaubten Berührung freischalten (vor allen anderen Handlern). */
  listen(): void {
    for (const e of UNLOCK_EVENTS) window.addEventListener(e, () => this.unlock(), { capture: true, passive: true });
  }

  /** MUSS synchron in einem Tipp-Handler aufgerufen werden (iOS). */
  unlock(): void {
    try {
      if (!this.ctx) {
        // Lautlos-Schalter des iPhones soll die Musik nicht stumm machen
        const nav = navigator as Navigator & { audioSession?: { type: string } };
        if (nav.audioSession) nav.audioSession.type = 'playback';
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC({ latencyHint: 'interactive' });
        // Stiller Puffer entsperrt die Audio-Ausgabe auf iOS
        const buf = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
        this.lobby.attach(this.ctx);
        this.leadIn.attach(this.ctx);
        this.build();
      }
      if (!this.held && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch (e) {
      console.warn('Audio nicht verfügbar', e);
    }
  }

  private build(): void {
    this.preload();
    void this.loading!.then((Tone) => {
      if (this.music || !this.ctx) return;
      // lookAhead ≥ Planung der Musik: Akkorde liegen dann sofort auf der Audio-Uhr und nicht in einem Timer, der beim Laden hängt.
      // Tone legt beim Import einen eigenen (gesperrten) Kontext an – den schließen wir (disposeOld)
      Tone.setContext(new Tone.Context({ context: this.ctx, lookAhead: TUNING.music.aheadBreak, updateInterval: 0.04, latencyHint: 'interactive' }), true);
      const limiter = new Tone.Limiter(-1).toDestination();
      // Aufholverstärkung: laut genug für Handy-Lautsprecher, Limiter fängt Spitzen
      const makeup = new Tone.Gain(MAKEUP_GAIN).connect(limiter);
      const comp = new Tone.Compressor({ threshold: -16, ratio: 3, attack: 0.005, release: 0.15 }).connect(makeup);
      this.musicVol = new Tone.Gain(this.vol.music).connect(comp);
      this.sfxVol = new Tone.Gain(this.vol.sfx).connect(comp);
      this.music = new Music(Tone, SONGS, this.musicVol);
      this.sfx = new Sfx(Tone, this.sfxVol);
      this.leadIn.route = (n) => Tone.connect(n, limiter);
      this.onReady?.();
    });
  }

  /** Kurzer Zustand für die Debug-Anzeige. */
  status(): string {
    if (!this.ctx) return 'aus';
    const m = this.music;
    return `${this.ctx.state} ${this.ctx.sampleRate}${this.lobby.playing ? ' Lobby' : ''} ${m ? `Musik ${m.stepsPlayed}${m.lastError ? ' ' + m.lastError.slice(0, 40) : ''}` : 'lädt'}`;
  }

  /** Wächter: Der Ton soll laufen, tut es aber nicht (iOS nach Anruf, App-Wechsel …) → wieder anwerfen. */
  watch(dt: number): void {
    const ctx = this.ctx;
    if (!ctx || this.held || (this.wait -= dt) > 0) return;
    const W = TUNING.audioWatch;
    this.wait = W.every;
    if (ctx.state !== 'running') {
      this.lastTime = -1;
      void ctx.resume().catch(() => {});
      return;
    }
    this.stuck = ctx.currentTime === this.lastTime ? this.stuck + W.every : 0;
    this.lastTime = ctx.currentTime;
    if (this.stuck < W.stuckAfter) return;
    // „Läuft“, aber die Uhr steht: einmal aus und wieder an
    this.stuck = 0;
    this.wait = W.retry;
    ctx.suspend().then(() => (this.held ? undefined : ctx.resume())).catch(() => {});
  }

  setVolumes(music: number, sfx: number): void {
    this.vol = { music, sfx };
    this.lobby.setVolume(music);
    this.leadIn.setVolume(music);
    this.musicVol?.gain.rampTo(music, 0.1);
    this.sfxVol?.gain.rampTo(sfx, 0.1);
  }

  /** App im Hintergrund: Audio anhalten. */
  suspend(): void {
    this.held = true;
    this.music?.pause();
    this.leadIn.pause();
    void this.ctx?.suspend().catch(() => {});
  }

  /** Pause endet gleich (Tipp auf „Weiter“): Ton schon im Handler wecken, die Musik folgt mit resume(). */
  wake(): void {
    this.held = false;
    this.unlock();
  }

  resume(): void {
    this.held = false;
    if (!this.ctx) return;
    void this.ctx.resume().catch(() => {});
    this.music?.resume();
  }
}
