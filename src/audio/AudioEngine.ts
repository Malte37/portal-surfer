// Audio-Motor: lädt Tone.js nach, schaltet Audio auf dem iPhone beim ersten Tippen frei,
// verwaltet Musik/Effekte-Lautstärke und Pause.
import type * as ToneNS from 'tone';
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

export const MAKEUP_GAIN = 1.9;

export class AudioEngine {
  music: Music | null = null;
  sfx: Sfx | null = null;
  private ctx: AudioContext | null = null;
  private loading: Promise<T> | null = null;
  private musicVol: ToneNS.Gain | null = null;
  private sfxVol: ToneNS.Gain | null = null;
  private vol = { music: 0.8, sfx: 0.8 };
  /** Wird aufgerufen, sobald Musik und Effekte bereit sind. */
  onReady: (() => void) | null = null;

  get ready(): boolean {
    return this.music !== null;
  }

  /** Tone.js schon im Hintergrund laden (ohne AudioContext). */
  preload(): void {
    this.loading ??= import('tone');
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
        this.build();
      }
      if (this.ctx.state !== 'running') void this.ctx.resume();
    } catch (e) {
      console.warn('Audio nicht verfügbar', e);
    }
  }

  private build(): void {
    this.preload();
    void this.loading!.then((Tone) => {
      if (this.music || !this.ctx) return;
      // Tone legt beim Import einen eigenen (gesperrten) Kontext an – den schließen wir (disposeOld)
      Tone.setContext(new Tone.Context({ context: this.ctx, lookAhead: 0.08, latencyHint: 'interactive' }), true);
      const limiter = new Tone.Limiter(-1).toDestination();
      // Aufholverstärkung: laut genug für Handy-Lautsprecher, Limiter fängt Spitzen
      const makeup = new Tone.Gain(MAKEUP_GAIN).connect(limiter);
      const comp = new Tone.Compressor({ threshold: -16, ratio: 3, attack: 0.005, release: 0.15 }).connect(makeup);
      this.musicVol = new Tone.Gain(this.vol.music).connect(comp);
      this.sfxVol = new Tone.Gain(this.vol.sfx).connect(comp);
      this.music = new Music(Tone, [PUMPKIN_SONG, PIXEL_SONG, CLOCKWORK_SONG, TOY_SONG, DESERT_SONG, JUNGLE_SONG, NEXUS_SONG], this.musicVol);
      this.sfx = new Sfx(Tone, this.sfxVol);
      this.onReady?.();
    });
  }

  /** Kurzer Zustand für die Debug-Anzeige. */
  status(): string {
    if (!this.ctx) return 'aus';
    const m = this.music;
    return `${this.ctx.state} ${this.ctx.sampleRate} ${m ? `Musik ${m.stepsPlayed}${m.lastError ? ' ' + m.lastError.slice(0, 40) : ''}` : 'lädt'}`;
  }

  setVolumes(music: number, sfx: number): void {
    this.vol = { music, sfx };
    this.musicVol?.gain.rampTo(music, 0.1);
    this.sfxVol?.gain.rampTo(sfx, 0.1);
  }

  /** App im Hintergrund: Audio anhalten. */
  suspend(): void {
    this.music?.pause();
    void this.ctx?.suspend().catch(() => {});
  }

  resume(): void {
    if (!this.ctx) return;
    void this.ctx.resume().catch(() => {});
    this.music?.resume();
  }
}
