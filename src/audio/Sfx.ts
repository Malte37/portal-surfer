// Synthetische Soundeffekte. Alle Synths werden einmal angelegt und wiederverwendet.
import type * as ToneNS from 'tone';
import { TUNING } from '../config/tuning';

type T = typeof ToneNS;

/** Perfect-Ping steigt mit der Kombo die Tonleiter hoch (d-Moll). */
const PERFECT_NOTES = ['D6', 'E6', 'F6', 'G6', 'A6', 'Bb6', 'C7', 'D7'];

export class Sfx {
  private readonly out: ToneNS.Gain;
  // Dauertöne
  private readonly jetGain: ToneNS.Gain;
  private readonly jetNoiseFilter: ToneNS.Filter;
  private readonly jetOsc: ToneNS.Oscillator;
  private readonly rumbleGain: ToneNS.Gain;
  private readonly riserGain: ToneNS.Gain;
  private readonly riserFilter: ToneNS.Filter;
  private readonly riserOsc: ToneNS.Oscillator;
  private readonly riserOscGain: ToneNS.Gain;
  // Einmal-Effekte
  private readonly whooshFilter: ToneNS.Filter;
  private readonly whooshNoise: ToneNS.NoiseSynth;
  private readonly zap: ToneNS.Synth;
  private readonly bell: ToneNS.PolySynth;
  private readonly sparkle: ToneNS.NoiseSynth;
  private readonly jumpSynth: ToneNS.Synth;
  private readonly puff: ToneNS.NoiseSynth;
  private readonly thump: ToneNS.MembraneSynth;
  private readonly swish: ToneNS.NoiseSynth;
  private readonly spinFilter: ToneNS.Filter;
  private readonly spin: ToneNS.NoiseSynth;
  private readonly boom: ToneNS.MembraneSynth;
  private readonly crunch: ToneNS.NoiseSynth;
  private readonly click: ToneNS.Synth;
  private jetOn = false;

  constructor(
    private readonly Tone: T,
    destination: ToneNS.InputNode,
  ) {
    const t = Tone;
    this.out = new t.Gain(1).connect(destination);

    // Düse: rauschender Schub + tiefes Brummen, Tonhöhe folgt dem Tempo
    this.jetGain = new t.Gain(0).connect(this.out);
    this.jetNoiseFilter = new t.Filter({ type: 'lowpass', frequency: 900, Q: 1.2 }).connect(this.jetGain);
    new t.Noise('pink').connect(this.jetNoiseFilter).start();
    const jetOscFilter = new t.Filter({ type: 'lowpass', frequency: 320 }).connect(this.jetGain);
    const jetOscGain = new t.Gain(0.5).connect(jetOscFilter);
    this.jetOsc = new t.Oscillator({ type: 'sawtooth', frequency: 55 }).connect(jetOscGain).start();

    // Kollaps-Grollen: lauter, je näher
    this.rumbleGain = new t.Gain(0).connect(this.out);
    const rumbleFilter = new t.Filter({ type: 'lowpass', frequency: 140, Q: 2 }).connect(this.rumbleGain);
    new t.Noise('brown').connect(rumbleFilter).start();

    // Riser vor Riss-Wänden: Rauschen + steigender Ton
    this.riserGain = new t.Gain(0).connect(this.out);
    this.riserFilter = new t.Filter({ type: 'bandpass', frequency: 400, Q: 2.5 }).connect(this.riserGain);
    new t.Noise('white').connect(this.riserFilter).start();
    this.riserOscGain = new t.Gain(0).connect(this.out);
    this.riserOsc = new t.Oscillator({ type: 'triangle', frequency: 200 }).connect(this.riserOscGain).start();

    // Dimensionssprung: Rausch-Fegen + Zap
    this.whooshFilter = new t.Filter({ type: 'bandpass', frequency: 1000, Q: 1.6 }).connect(this.out);
    this.whooshNoise = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.01, decay: 0.24, sustain: 0 }, volume: -6 }).connect(this.whooshFilter);
    this.zap = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.05 }, volume: -12 }).connect(this.out);

    // Perfect / Rettung: Glocke + Funkeln
    const bellVerb = new t.Reverb({ decay: 1.6, wet: 0.3 }).connect(this.out);
    this.bell = new t.PolySynth(t.FMSynth, {
      harmonicity: 4,
      modulationIndex: 6,
      envelope: { attack: 0.001, decay: 0.7, sustain: 0, release: 0.7 },
      modulationEnvelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.2 },
      volume: -9,
    }).connect(bellVerb);
    const sparkleFilter = new t.Filter({ type: 'highpass', frequency: 9000 }).connect(this.out);
    this.sparkle = new t.NoiseSynth({ envelope: { attack: 0.001, decay: 0.18, sustain: 0 }, volume: -16 }).connect(sparkleFilter);

    // Sprung, Landung, Spurwechsel, Trick
    this.jumpSynth = new t.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.002, decay: 0.16, sustain: 0, release: 0.05 }, volume: -14 }).connect(this.out);
    const puffFilter = new t.Filter({ type: 'bandpass', frequency: 1800, Q: 0.8 }).connect(this.out);
    this.puff = new t.NoiseSynth({ envelope: { attack: 0.005, decay: 0.12, sustain: 0 }, volume: -18 }).connect(puffFilter);
    this.thump = new t.MembraneSynth({ pitchDecay: 0.03, octaves: 3, envelope: { attack: 0.001, decay: 0.14, sustain: 0 }, volume: -10 }).connect(this.out);
    const swishFilter = new t.Filter({ type: 'bandpass', frequency: 3200, Q: 1.2 }).connect(this.out);
    this.swish = new t.NoiseSynth({ envelope: { attack: 0.004, decay: 0.07, sustain: 0 }, volume: -22 }).connect(swishFilter);
    this.spinFilter = new t.Filter({ type: 'bandpass', frequency: 800, Q: 2 }).connect(this.out);
    this.spin = new t.NoiseSynth({ envelope: { attack: 0.02, decay: 0.32, sustain: 0 }, volume: -14 }).connect(this.spinFilter);

    // Crash und Game Over
    const crunchDist = new t.Distortion(0.6).connect(this.out);
    const crunchFilter = new t.Filter({ type: 'lowpass', frequency: 1400 }).connect(crunchDist);
    this.crunch = new t.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.002, decay: 0.45, sustain: 0 }, volume: -6 }).connect(crunchFilter);
    this.boom = new t.MembraneSynth({ pitchDecay: 0.12, octaves: 5, envelope: { attack: 0.001, decay: 0.8, sustain: 0, release: 0.4 }, volume: -4 }).connect(this.out);
    this.click = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay: 0.06, sustain: 0 }, volume: -14 }).connect(this.out);
  }

  /** Letzte Startzeit je Instrument: Tone verlangt streng steigende Zeiten. */
  private readonly lastStart = new Map<object, number>();

  /** Startzeit für ein Instrument, mindestens 2 ms nach dessen letztem Start. */
  private at(inst: object, time: number): number {
    const last = this.lastStart.get(inst) ?? -1;
    const t = time > last + 0.002 ? time : last + 0.002;
    this.lastStart.set(inst, t);
    return t;
  }

  /** Audio darf das Spiel nie anhalten. */
  private safe(fn: () => void): void {
    try {
      fn();
    } catch (e) {
      console.warn('Sfx', e);
    }
  }

  get output(): ToneNS.Gain {
    return this.out;
  }

  /** Jede Frame-Aktualisierung nur alle ~0,1 s nötig. */
  setJet(speed: number, active: boolean): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const k = Math.min(1, Math.max(0, (speed - TUNING.speed.start) / (TUNING.speed.max - TUNING.speed.start)));
      this.jetNoiseFilter.frequency.rampTo(600 + k * 2400, 0.12, now);
      this.jetOsc.frequency.rampTo(45 + k * 55, 0.12, now);
      if (active !== this.jetOn) {
        this.jetOn = active;
        this.jetGain.gain.rampTo(active ? 0.07 : 0, active ? 0.4 : 0.25, now);
      } else if (active) {
        this.jetGain.gain.rampTo(0.055 + k * 0.04, 0.12, now);
      }
    });
  }

  /** collapse 0–100 → Grollen lauter, je näher der Kollaps. */
  setCollapse(value: number, active: boolean): void {
    this.safe(() => {
      const k = active ? Math.max(0, (55 - value) / 55) : 0;
      this.rumbleGain.gain.rampTo(k * k * 0.9, 0.15);
    });
  }

  /** Riser, der genau bei Aufprall endet. */
  riser(duration: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const end = now + Math.max(0.2, duration);
      for (const p of [this.riserGain.gain, this.riserOscGain.gain, this.riserFilter.frequency, this.riserOsc.frequency]) p.cancelScheduledValues(now);
      this.riserFilter.frequency.setValueAtTime(350, now);
      this.riserFilter.frequency.exponentialRampToValueAtTime(7000, end);
      this.riserOsc.frequency.setValueAtTime(180, now);
      this.riserOsc.frequency.exponentialRampToValueAtTime(1100, end);
      this.riserGain.gain.setValueAtTime(0, now);
      this.riserGain.gain.linearRampToValueAtTime(0.22, end);
      this.riserGain.gain.linearRampToValueAtTime(0, end + 0.06);
      this.riserOscGain.gain.setValueAtTime(0, now);
      this.riserOscGain.gain.linearRampToValueAtTime(0.05, end);
      this.riserOscGain.gain.linearRampToValueAtTime(0, end + 0.06);
    });
  }

  stopRiser(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      for (const g of [this.riserGain.gain, this.riserOscGain.gain]) {
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(0, now + 0.05);
      }
    });
  }

  /** Dimensionssprung: nach B fegt es hoch, nach A runter. */
  shift(toB: boolean): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.whooshFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(toB ? 500 : 5500, now);
      f.exponentialRampToValueAtTime(toB ? 6000 : 450, now + 0.22);
      this.whooshNoise.triggerAttackRelease(0.24, this.at(this.whooshNoise, now));
      this.zap.triggerAttack(toB ? 320 : 1300, this.at(this.zap, now));
      this.zap.frequency.exponentialRampToValueAtTime(toB ? 1300 : 320, now + 0.16);
      this.zap.triggerRelease(now + 0.18);
    });
  }

  perfect(combo: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const n = PERFECT_NOTES[Math.min(PERFECT_NOTES.length, Math.max(1, combo)) - 1];
      this.bell.triggerAttackRelease(n, '8n', this.at(this.bell, now), 0.9);
      this.bell.triggerAttackRelease(n.replace(/\d$/, (d) => String(Number(d) - 1)), '8n', this.at(this.bell, now + 0.05), 0.5);
      this.sparkle.triggerAttackRelease(0.15, this.at(this.sparkle, now));
    });
  }

  rescue(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      ['A5', 'D6', 'F6', 'A6'].forEach((n, i) => this.bell.triggerAttackRelease(n, '16n', this.at(this.bell, now + i * 0.045), 0.7));
      this.sparkle.triggerAttackRelease(0.2, this.at(this.sparkle, now));
    });
  }

  jump(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.jumpSynth.triggerAttack(240, this.at(this.jumpSynth, now));
      this.jumpSynth.frequency.exponentialRampToValueAtTime(720, now + 0.12);
      this.jumpSynth.triggerRelease(now + 0.14);
      this.puff.triggerAttackRelease(0.1, this.at(this.puff, now));
    });
  }

  land(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.thump.triggerAttackRelease('D2', '16n', this.at(this.thump, now), 0.9);
      this.puff.triggerAttackRelease(0.08, this.at(this.puff, now));
    });
  }

  lane(): void {
    this.safe(() => {
      this.swish.triggerAttackRelease(0.06, this.at(this.swish, this.Tone.immediate()));
    });
  }

  trick(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.spinFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(700, now);
      f.exponentialRampToValueAtTime(4200, now + 0.18);
      f.exponentialRampToValueAtTime(900, now + 0.34);
      this.spin.triggerAttackRelease(0.32, this.at(this.spin, now));
    });
  }

  crash(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.boom.triggerAttackRelease('G1', '8n', this.at(this.boom, now), 0.9);
      this.crunch.triggerAttackRelease(0.45, this.at(this.crunch, now));
    });
  }

  gameOver(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.boom.triggerAttackRelease('C1', '2n', this.at(this.boom, now), 1);
      this.crunch.triggerAttackRelease(0.8, this.at(this.crunch, now + 0.02));
    });
  }

  uiClick(): void {
    this.safe(() => {
      this.click.triggerAttackRelease('A5', '32n', this.at(this.click, this.Tone.immediate()), 0.8);
    });
  }
}
