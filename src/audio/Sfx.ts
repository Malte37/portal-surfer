// Synthetische Soundeffekte. Alle Synths werden einmal angelegt und wiederverwendet.
import type * as ToneNS from 'tone';
import { TUNING } from '../config/tuning';
import { Gate } from './Gate';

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
  private readonly shiftFilter: ToneNS.Filter;
  private readonly shiftNoise: ToneNS.NoiseSynth;
  private readonly shiftTone: ToneNS.PolySynth;
  private readonly bell: ToneNS.PolySynth;
  private readonly sparkle: ToneNS.NoiseSynth;
  private readonly jumpFilter: ToneNS.Filter;
  private readonly jumpNoise: ToneNS.NoiseSynth;
  private readonly jumpSub: ToneNS.Synth;
  private readonly landThump: ToneNS.MembraneSynth;
  private readonly landSkid: ToneNS.NoiseSynth;
  private readonly laneFilter: ToneNS.Filter;
  private readonly lanePan: ToneNS.Panner;
  private readonly laneNoise: ToneNS.NoiseSynth;
  private readonly spinFilter: ToneNS.Filter;
  private readonly spinPan: ToneNS.Panner;
  private readonly spin: ToneNS.NoiseSynth;
  private readonly boom: ToneNS.MembraneSynth;
  // Boost, Grind, Bonus
  private readonly grindGain: ToneNS.Gain;
  private grindOn = false;
  private readonly grindOscs: ToneNS.Oscillator[] = [];
  private readonly grindHiss: ToneNS.Filter;
  private readonly clackPing: ToneNS.Synth;
  private readonly clackThock: ToneNS.MembraneSynth;
  private readonly clackNoise: ToneNS.NoiseSynth;
  private clackN = 0;
  private readonly flick: ToneNS.Synth;
  private readonly flickNoise: ToneNS.NoiseSynth;
  private readonly boostFilter: ToneNS.Filter;
  private readonly boostNoise: ToneNS.NoiseSynth;
  private readonly boostSub: ToneNS.Synth;
  private readonly boostChord: ToneNS.PolySynth;
  private readonly nearFilter: ToneNS.Filter;
  private readonly nearPan: ToneNS.Panner;
  private readonly nearNoise: ToneNS.NoiseSynth;
  private readonly shards: ToneNS.NoiseSynth;
  private ringCount = 0;
  private lastRing = -9;
  private readonly crunch: ToneNS.NoiseSynth;
  private readonly click: ToneNS.Synth;
  private readonly gemTone: ToneNS.Synth;
  private gemCount = 0;
  private lastGem = -9;
  private jetOn = false;

  /** Schleuse je Instrument (öffnet in at()). */
  private readonly duck: InstanceType<typeof import('tone').Synth>;
  private readonly gates = new Map<object, Gate>();
  private readonly jetGate: Gate;
  private readonly rumbleGate: Gate;
  private readonly riserGate: Gate;
  private readonly grindGate: Gate;

  constructor(
    private readonly Tone: T,
    destination: ToneNS.InputNode,
  ) {
    const t = Tone;
    this.out = new t.Gain(1).connect(destination);
    // Jeder Klang hängt an einer Schleuse: eingesteckt nur, solange er klingt (spart Rechenzeit und Akku)
    const gate = (tail: number): Gate => new Gate(t, this.out, tail);
    const jet = (this.jetGate = gate(0.5));
    const rumble = (this.rumbleGate = gate(0.5));
    const riser = (this.riserGate = gate(0.3));
    const shift = gate(1.6);
    const bell = gate(2.6);
    const sparkle = gate(0.6);
    const jump = gate(1);
    const land = gate(0.6);
    const lane = gate(0.5);
    const spin = gate(0.7);
    const crash = gate(2);
    const grind = (this.grindGate = gate(0.4));
    const clack = gate(0.4);
    const flick = gate(0.4);
    const boost = gate(1.5);
    const near = gate(0.6);
    const shard = gate(0.7);
    const click = gate(0.4);
    const gem = gate(0.6);

    // Düse: rauschender Schub + tiefes Brummen, Tonhöhe folgt dem Tempo
    this.jetGain = new t.Gain(0).connect(jet.input);
    this.jetNoiseFilter = new t.Filter({ type: 'lowpass', frequency: 900, Q: 1.2 }).connect(this.jetGain);
    new t.Noise('pink').connect(this.jetNoiseFilter).start();
    const jetOscFilter = new t.Filter({ type: 'lowpass', frequency: 320 }).connect(this.jetGain);
    const jetOscGain = new t.Gain(0.5).connect(jetOscFilter);
    this.jetOsc = new t.Oscillator({ type: 'sawtooth', frequency: 55 }).connect(jetOscGain).start();

    // Kollaps-Grollen: lauter, je näher
    this.rumbleGain = new t.Gain(0).connect(rumble.input);
    const rumbleFilter = new t.Filter({ type: 'lowpass', frequency: 140, Q: 2 }).connect(this.rumbleGain);
    new t.Noise('brown').connect(rumbleFilter).start();

    // Riser vor Riss-Wänden: Rauschen + steigender Ton
    this.riserGain = new t.Gain(0).connect(riser.input);
    this.riserFilter = new t.Filter({ type: 'bandpass', frequency: 400, Q: 2.5 }).connect(this.riserGain);
    new t.Noise('white').connect(this.riserFilter).start();
    this.riserOscGain = new t.Gain(0).connect(riser.input);
    this.riserOsc = new t.Oscillator({ type: 'triangle', frequency: 200 }).connect(this.riserOscGain).start();

    // Dimensionssprung: dezentes Schimmern – leises Luftfegen + weicher Zweiklang im Hall
    const shiftVerb = new t.Reverb({ decay: 1.2, wet: 0.45 }).connect(shift.input);
    this.shiftFilter = new t.Filter({ type: 'bandpass', frequency: 1500, Q: 0.9 }).connect(shiftVerb);
    this.shiftNoise = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.03, decay: 0.16, sustain: 0 }, volume: -14 }).connect(this.shiftFilter);
    this.shiftTone = new t.PolySynth(t.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.004, decay: 0.22, sustain: 0, release: 0.15 },
      volume: -21,
    }).connect(shiftVerb);

    // Perfect / Rettung: Glocke + Funkeln
    const bellVerb = new t.Reverb({ decay: 1.6, wet: 0.3 }).connect(bell.input);
    this.bell = new t.PolySynth(t.FMSynth, {
      harmonicity: 4,
      modulationIndex: 6,
      envelope: { attack: 0.001, decay: 0.7, sustain: 0, release: 0.7 },
      modulationEnvelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.2 },
      volume: -9,
    }).connect(bellVerb);
    const sparkleFilter = new t.Filter({ type: 'highpass', frequency: 9000 }).connect(sparkle.input);
    this.sparkle = new t.NoiseSynth({ envelope: { attack: 0.001, decay: 0.18, sustain: 0 }, volume: -16 }).connect(sparkleFilter);

    // Sprung: Düsenstoß – anschwellendes, sich öffnendes Rauschen + tiefer Schub-Puls
    this.jumpFilter = new t.Filter({ type: 'lowpass', frequency: 500, Q: 1.4 }).connect(jump.input);
    this.jumpNoise = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.012, decay: 0.34, sustain: 0 }, volume: -13 }).connect(this.jumpFilter);
    this.jumpSub = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.003, decay: 0.16, sustain: 0, release: 0.04 }, volume: -12 }).connect(jump.input);
    // Landung: weicher, tiefer Aufsetzer + kurzes Schleifen
    this.landThump = new t.MembraneSynth({ pitchDecay: 0.04, octaves: 2.5, envelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.05 }, volume: -13 }).connect(land.input);
    const skidFilter = new t.Filter({ type: 'bandpass', frequency: 1100, Q: 1.1 }).connect(land.input);
    this.landSkid = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.004, decay: 0.12, sustain: 0 }, volume: -24 }).connect(skidFilter);
    // Spurwechsel: kurzes Luft-„Fwip“ zur Seite, Stereo in Fahrtrichtung
    this.lanePan = new t.Panner(0).connect(lane.input);
    this.laneFilter = new t.Filter({ type: 'bandpass', frequency: 1200, Q: 0.9 }).connect(this.lanePan);
    this.laneNoise = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.018, decay: 0.11, sustain: 0 }, volume: 3 }).connect(this.laneFilter);
    // Trick: Wirbel, der einmal durchs Stereobild fegt
    this.spinPan = new t.Panner(0).connect(spin.input);
    this.spinFilter = new t.Filter({ type: 'bandpass', frequency: 800, Q: 1.6 }).connect(this.spinPan);
    this.spin = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.05, decay: 0.3, sustain: 0 }, volume: -1 }).connect(this.spinFilter);

    // Crash und Game Over
    const crunchDist = new t.Distortion(0.6).connect(crash.input);
    const crunchFilter = new t.Filter({ type: 'lowpass', frequency: 1400 }).connect(crunchDist);
    this.crunch = new t.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.002, decay: 0.45, sustain: 0 }, volume: -6 }).connect(crunchFilter);
    this.boom = new t.MembraneSynth({ pitchDecay: 0.12, octaves: 5, envelope: { attack: 0.001, decay: 0.8, sustain: 0, release: 0.4 }, volume: -4 }).connect(crash.input);
    // Grind: hohles metallisches Singen (unharmonische Teiltöne wie ein angeschlagenes Rohr)
    // + weiches Rutsch-Rauschen. Tonhöhe folgt dem Tempo. Pfosten klacken im Achteltakt.
    this.grindGain = new t.Gain(0).connect(grind.input);
    const grindHp = new t.Filter({ type: 'highpass', frequency: 280 }).connect(this.grindGain);
    const grindVib = new t.Vibrato({ frequency: 9, depth: 0.04 }).connect(grindHp);
    const partials: [number, number][] = [[1, 0.5], [2.71, 0.22], [4.13, 0.1]];
    for (const [ratio, amp] of partials) {
      const g = new t.Gain(amp).connect(grindVib);
      this.grindOscs.push(new t.Oscillator({ type: 'sine', frequency: 600 * ratio }).connect(g).start());
    }
    this.grindHiss = new t.Filter({ type: 'bandpass', frequency: 2400, Q: 0.8 }).connect(grindHp);
    const hissGain = new t.Gain(0.5).connect(this.grindHiss);
    new t.Noise('pink').connect(hissGain).start();
    this.clackPing = new t.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 }, volume: -20 }).connect(clack.input);
    this.clackThock = new t.MembraneSynth({ pitchDecay: 0.01, octaves: 1.5, envelope: { attack: 0.001, decay: 0.05, sustain: 0 }, volume: -16 }).connect(clack.input);
    const clackFilter = new t.Filter({ type: 'bandpass', frequency: 3800, Q: 1.5 }).connect(clack.input);
    this.clackNoise = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.025, sustain: 0 }, volume: -18 }).connect(clackFilter);

    // Kickflip: kurzes Holz-Klacken + Luftschnippen
    this.flick = new t.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.01 }, volume: -14 }).connect(flick.input);
    const flickFilter = new t.Filter({ type: 'highpass', frequency: 2500 }).connect(flick.input);
    this.flickNoise = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.005, decay: 0.12, sustain: 0 }, volume: -12 }).connect(flickFilter);
    // Boost: aufreißendes Rauschen, tiefer Absacker, heller Akkord-Stich (d-Moll)
    this.boostFilter = new t.Filter({ type: 'lowpass', frequency: 300, Q: 2 }).connect(boost.input);
    this.boostNoise = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.05, decay: 0.7, sustain: 0 }, volume: -8 }).connect(this.boostFilter);
    this.boostSub = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.003, decay: 0.6, sustain: 0, release: 0.1 }, volume: -6 }).connect(boost.input);
    const chordFilter = new t.Filter({ type: 'lowpass', frequency: 3200 }).connect(boost.input);
    this.boostChord = new t.PolySynth(t.Synth, {
      oscillator: { type: 'fatsawtooth', count: 2, spread: 25 },
      envelope: { attack: 0.005, decay: 0.45, sustain: 0, release: 0.2 },
      volume: -20,
    }).connect(chordFilter);
    // Knapp vorbei: Doppler-Fegen von einer Seite zur anderen
    this.nearPan = new t.Panner(0).connect(near.input);
    this.nearFilter = new t.Filter({ type: 'bandpass', frequency: 1800, Q: 1.5 }).connect(this.nearPan);
    this.nearNoise = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.02, decay: 0.2, sustain: 0 }, volume: 2 }).connect(this.nearFilter);
    // Durchbrechen: Splittern
    const shardFilter = new t.Filter({ type: 'highpass', frequency: 5000 }).connect(shard.input);
    this.shards = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.22, sustain: 0 }, volume: -14 }).connect(shardFilter);
    this.click = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.001, decay: 0.06, sustain: 0 }, volume: -14 }).connect(click.input);
    // Splitter: kurzer Glas-Ton
    this.gemTone = new t.Synth({ oscillator: { type: 'custom', partials: [1, 0, 0.18, 0, 0, 0.1] }, envelope: { attack: 0.002, decay: 0.16, sustain: 0, release: 0.05 }, volume: -21 }).connect(gem.input);
    // Ente: nasaler, abfallender Ton
    const quackFilter = new t.Filter({ type: 'bandpass', frequency: 1250, Q: 3 }).connect(gem.input);
    this.duck = new t.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.004, decay: 0.12, sustain: 0.1, release: 0.03 }, volume: -5 }).connect(quackFilter);
    const owners: [Gate, object[]][] = [
      [shift, [this.shiftNoise, this.shiftTone]],
      [bell, [this.bell]],
      [sparkle, [this.sparkle]],
      [jump, [this.jumpNoise, this.jumpSub]],
      [land, [this.landThump, this.landSkid]],
      [lane, [this.laneNoise]],
      [spin, [this.spin]],
      [crash, [this.crunch, this.boom]],
      [clack, [this.clackPing, this.clackThock, this.clackNoise]],
      [flick, [this.flick, this.flickNoise]],
      [boost, [this.boostNoise, this.boostSub, this.boostChord]],
      [near, [this.nearNoise]],
      [shard, [this.shards]],
      [click, [this.click]],
      [gem, [this.gemTone, this.duck]],
    ];
    for (const [g, list] of owners) for (const k of list) this.gates.set(k, g);
  }

  /** Letzte Startzeit je Instrument: Tone verlangt streng steigende Zeiten. */
  private readonly lastStart = new Map<object, number>();

  /** Startzeit für ein Instrument, mindestens 2 ms nach dessen letztem Start. */
  private at(inst: object, time: number): number {
    const last = this.lastStart.get(inst) ?? -1;
    const t = time > last + 0.002 ? time : last + 0.002;
    this.lastStart.set(inst, t);
    this.gates.get(inst)?.wake(t);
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
      if (active) this.jetGate.wake(now + 0.5);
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
      if (k > 0) this.rumbleGate.wake(this.Tone.immediate() + 0.5);
      this.rumbleGain.gain.rampTo(k * k * 0.9, 0.15);
    });
  }

  /** Riser, der genau bei Aufprall endet. */
  riser(duration: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const end = now + Math.max(0.2, duration);
      this.riserGate.wake(end);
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
  /** Dimensionssprung: nach B schimmert es nach oben, nach A nach unten. Bewusst leise. */
  shift(toB: boolean): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.shiftFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(toB ? 900 : 3200, now);
      f.exponentialRampToValueAtTime(toB ? 3200 : 900, now + 0.18);
      this.shiftNoise.triggerAttackRelease(0.18, this.at(this.shiftNoise, now));
      // Zweiklang aus der Song-Tonart (d-Moll)
      const notes = toB ? ['A5', 'D6'] : ['D5', 'A5'];
      this.shiftTone.triggerAttackRelease(notes, 0.2, this.at(this.shiftTone, now), 0.6);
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
      const f = this.jumpFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(380, now);
      f.exponentialRampToValueAtTime(2600, now + 0.09);
      f.exponentialRampToValueAtTime(700, now + 0.36);
      this.jumpNoise.triggerAttackRelease(0.36, this.at(this.jumpNoise, now));
      const t = this.at(this.jumpSub, now);
      this.jumpSub.triggerAttack(120, t);
      this.jumpSub.frequency.exponentialRampToValueAtTime(55, t + 0.14);
      this.jumpSub.triggerRelease(t + 0.15);
    });
  }

  land(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.landThump.triggerAttackRelease('A1', 0.1, this.at(this.landThump, now), 0.8);
      this.landSkid.triggerAttackRelease(0.12, this.at(this.landSkid, now + 0.01));
    });
  }

  /** Tentakel schlägt auf die Fahrbahn: tiefer, weicher Schlag mit etwas Matsch. */
  slam(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.landThump.triggerAttackRelease('D1', 0.25, this.at(this.landThump, now), 1);
      this.crunch.triggerAttackRelease(0.12, this.at(this.crunch, now + 0.02), 0.15);
    });
  }

  /** dir: −1 links, +1 rechts. */
  lane(dir: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.lanePan.pan.setValueAtTime(dir * 0.45, now);
      const f = this.laneFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(900, now);
      f.exponentialRampToValueAtTime(2400, now + 0.06);
      f.exponentialRampToValueAtTime(1300, now + 0.13);
      this.laneNoise.triggerAttackRelease(0.13, this.at(this.laneNoise, now));
    });
  }

  trick(dir: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.spinFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(600, now);
      f.exponentialRampToValueAtTime(3400, now + 0.17);
      f.exponentialRampToValueAtTime(800, now + 0.36);
      const p = this.spinPan.pan;
      p.cancelScheduledValues(now);
      p.setValueAtTime(-0.6 * dir, now);
      p.linearRampToValueAtTime(0.6 * dir, now + 0.36);
      this.spin.triggerAttackRelease(0.36, this.at(this.spin, now));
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

  /** Grind-Kratzen an/aus. */
  setGrind(on: boolean): void {
    this.safe(() => {
      if (on === this.grindOn) return;
      this.grindOn = on;
      this.grindGate.wake(this.Tone.immediate() + (on ? 0.5 : 0));
      this.grindGain.gain.rampTo(on ? 0.13 : 0, on ? 0.04 : 0.12, this.Tone.immediate());
    });
  }

  kickflip(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.flick.triggerAttackRelease(1250, 0.03, this.at(this.flick, now), 0.9);
      this.flick.triggerAttackRelease(980, 0.03, this.at(this.flick, now + 0.09), 0.6);
      this.flickNoise.triggerAttackRelease(0.12, this.at(this.flickNoise, now));
    });
  }

  /** Rampenkante: großer Düsenstoß. */
  ramp(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.jumpFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(300, now);
      f.exponentialRampToValueAtTime(4200, now + 0.18);
      f.exponentialRampToValueAtTime(600, now + 0.7);
      this.jumpNoise.triggerAttackRelease(0.6, this.at(this.jumpNoise, now), 1);
      const t = this.at(this.jumpSub, now);
      this.jumpSub.triggerAttack(150, t);
      this.jumpSub.frequency.exponentialRampToValueAtTime(48, t + 0.3);
      this.jumpSub.triggerRelease(t + 0.32);
    });
  }

  boost(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.boostFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(250, now);
      f.exponentialRampToValueAtTime(9000, now + 0.35);
      f.exponentialRampToValueAtTime(1200, now + 0.9);
      this.boostNoise.triggerAttackRelease(0.8, this.at(this.boostNoise, now));
      const t = this.at(this.boostSub, now);
      this.boostSub.triggerAttack(90, t);
      this.boostSub.frequency.exponentialRampToValueAtTime(38, t + 0.55);
      this.boostSub.triggerRelease(t + 0.6);
      this.boostChord.triggerAttackRelease(['D4', 'F4', 'A4', 'D5'], 0.4, this.at(this.boostChord, now + 0.02), 0.8);
    });
  }

  smash(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.crunch.triggerAttackRelease(0.18, this.at(this.crunch, now), 0.35);
      this.shards.triggerAttackRelease(0.22, this.at(this.shards, now + 0.01));
    });
  }

  /** dir: Richtung, in die ausgewichen wurde. */
  nearMiss(dir: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const p = this.nearPan.pan;
      p.cancelScheduledValues(now);
      p.setValueAtTime(-0.7 * dir, now);
      p.linearRampToValueAtTime(0.2 * dir, now + 0.22);
      const f = this.nearFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(2600, now);
      f.exponentialRampToValueAtTime(700, now + 0.22);
      this.nearNoise.triggerAttackRelease(0.22, this.at(this.nearNoise, now));
    });
  }

  /** Ringe hintereinander steigen die Tonleiter hoch. */
  ring(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.ringCount = now - this.lastRing < 1.6 ? this.ringCount + 1 : 0;
      this.lastRing = now;
      const notes = ['D6', 'F6', 'A6', 'C7', 'D7'];
      const n = notes[Math.min(this.ringCount, notes.length - 1)];
      this.bell.triggerAttackRelease(n, '16n', this.at(this.bell, now), 0.55);
      this.sparkle.triggerAttackRelease(0.12, this.at(this.sparkle, now));
    });
  }

  /** Splitter: spielt den Akkord der Musik hoch und runter – eine Spur klingt wie ein Arpeggio. */
  shard(chord: readonly string[] | null): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.gemCount = now - this.lastGem < 0.7 ? this.gemCount + 1 : 0;
      this.lastGem = now;
      const notes = chord && chord.length > 2 ? chord : PERFECT_NOTES;
      const len = Math.min(4, notes.length);
      const k = this.gemCount % (len * 2 - 2);
      this.gemTone.triggerAttackRelease(notes[k < len ? k : len * 2 - 2 - k], 0.12, this.at(this.gemTone, now), 0.8);
    });
  }

  /** Sauber gelandet: kurzes Glocken-Motiv, länger je mehr Tricks. */
  trickLanded(n: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const motif = ['A5', 'D6', 'F6', 'A6'];
      const count = Math.min(motif.length, 1 + n);
      for (let i = 0; i < count; i++) this.bell.triggerAttackRelease(motif[i], '16n', this.at(this.bell, now + i * 0.06), 0.6);
    });
  }

  /** Noch gedreht bei der Landung: dumpfer Plumps. */
  sloppy(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.landThump.triggerAttackRelease('E1', 0.15, this.at(this.landThump, now + 0.01), 0.55);
      this.landSkid.triggerAttackRelease(0.25, this.at(this.landSkid, now + 0.02));
    });
  }

  /** Grind-Tonhöhe folgt dem Tempo (alle ~0,1 s genügt). */
  setGrindSpeed(speed: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      if (this.grindOn) this.grindGate.wake(now + 0.5);
      const base = 520 + speed * 6;
      const ratios = [1, 2.71, 4.13];
      for (let i = 0; i < this.grindOscs.length; i++) this.grindOscs[i].frequency.rampTo(base * ratios[i], 0.1, now);
    });
  }

  /** Aufsetzen auf der Rail: metallisches „Klonk“. */
  grindStart(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.clackThock.triggerAttackRelease('G3', 0.06, this.at(this.clackThock, now), 1);
      this.clackPing.triggerAttackRelease('D6', 0.05, this.at(this.clackPing, now), 1);
      this.clackNoise.triggerAttackRelease(0.03, this.at(this.clackNoise, now), 1);
    });
  }

  /** Pfosten passiert: kurzes Klacken, abwechselnd hell/dunkel (im Achteltakt). */
  grindClack(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const hi = this.clackN++ % 2 === 0;
      this.clackPing.triggerAttackRelease(hi ? 'A6' : 'D6', 0.03, this.at(this.clackPing, now), hi ? 0.5 : 0.35);
      this.clackNoise.triggerAttackRelease(0.02, this.at(this.clackNoise, now), hi ? 0.7 : 0.45);
    });
  }

  /** Durchs Portal: großes Aufreißen + heller Akkord. */
  /** Power-up eingesammelt: aufsteigendes Glocken-Arpeggio, je Art eigene Tonfolge. */
  power(kind: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const seqs = [['D5', 'A5', 'D6', 'F6'], ['A5', 'E6', 'A6', 'E7'], ['F5', 'C6', 'F6', 'G#6']];
      seqs[kind % 3].forEach((n, i) => this.bell.triggerAttackRelease(n, '16n', this.at(this.bell, now + i * 0.06), 0.55));
      this.sparkle.triggerAttackRelease(0.3, this.at(this.sparkle, now));
    });
  }

  /** Zweites Ich fängt den Crash ab: Tausch-Wusch plus heller Akkord. */
  echoSave(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.boostNoise.triggerAttackRelease(0.35, this.at(this.boostNoise, now), 0.6);
      this.boostChord.triggerAttackRelease(['D5', 'F#5', 'A5'], 0.3, this.at(this.boostChord, now), 0.5);
    });
  }

  /** Augenstrahl brennt: abfallender Zapp mit Zischen. */
  beam(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const t = this.at(this.boostSub, now);
      this.boostSub.triggerAttack(330, t);
      this.boostSub.frequency.exponentialRampToValueAtTime(82, t + 0.35);
      this.boostSub.triggerRelease(t + 0.4);
      this.crunch.triggerAttackRelease(0.35, this.at(this.crunch, now), 0.3);
    });
  }

  /** Strahl lädt: Ton steigt. */
  aim(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const t = this.at(this.bell, now);
      ['D5', 'F5', 'A5'].forEach((n, i) => this.bell.triggerAttackRelease(n, '32n', this.at(this.bell, t + i * 0.09), 0.3 + i * 0.1));
    });
  }

  /** Beide Fäuste: Schockwelle. */
  shockwave(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.boom.triggerAttackRelease('C1', '2n', this.at(this.boom, now), 1);
      this.crunch.triggerAttackRelease(0.45, this.at(this.crunch, now + 0.02), 0.4);
    });
  }

  /** Trümmer fliegen. */
  hurl(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.boostFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(1800, now);
      f.exponentialRampToValueAtTime(300, now + 0.5);
      this.boostNoise.triggerAttackRelease(0.5, this.at(this.boostNoise, now), 0.45);
    });
  }

  /** Konter-Tor: heller Akkord, je länger die Serie, desto höher. */
  counter(streak: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const set = [['D5', 'A5'], ['F5', 'C6'], ['A5', 'D6'], ['C6', 'F6'], ['D6', 'A6']][Math.min(4, Math.max(0, streak - 1))];
      this.boostChord.triggerAttackRelease(set, 0.3, this.at(this.boostChord, now), 0.7);
      set.forEach((n, i) => this.bell.triggerAttackRelease(n, '8n', this.at(this.bell, now + i * 0.05), 0.8));
      const f = this.boostFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(700, now);
      f.exponentialRampToValueAtTime(9000, now + 0.35);
      this.boostNoise.triggerAttackRelease(0.35, this.at(this.boostNoise, now), 0.55);
    });
  }

  /** Easter Egg: n-mal quaken, jedes Mal etwas höher. */
  quack(n: number): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      for (let i = 0; i < n; i++) {
        const t = this.at(this.duck, now + i * 0.15);
        this.duck.triggerAttackRelease(330 * (1 + i * 0.14), 0.11, t);
        this.duck.frequency.exponentialRampToValueAtTime(215 * (1 + i * 0.14), t + 0.11);
      }
    });
  }

  /** Easter Egg: Schleudertrauma, eiernder Ton. */
  dizzy(): void {
    this.safe(() => {
      const t = this.at(this.gemTone, this.Tone.immediate());
      this.gemTone.triggerAttackRelease(880, 0.9, t);
      for (let i = 1; i < 9; i++) this.gemTone.frequency.linearRampToValueAtTime(i % 2 ? 620 - i * 25 : 900 - i * 40, t + i * 0.1);
    });
  }

  /** Easter Egg: der Endgegner gähnt. */
  yawn(): void {
    this.safe(() => {
      const t = this.at(this.boostSub, this.Tone.immediate());
      this.boostSub.triggerAttack(95, t);
      this.boostSub.frequency.linearRampToValueAtTime(190, t + 0.5);
      this.boostSub.frequency.exponentialRampToValueAtTime(58, t + 1.6);
      this.boostSub.triggerRelease(t + 1.6);
    });
  }

  /** Schlund löst sich: Klatschen, dann ein heranrasendes Heulen. */
  maw(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.crunch.triggerAttackRelease(0.12, this.at(this.crunch, now), 0.5);
      const t = this.at(this.boostSub, now + 0.05);
      this.boostSub.triggerAttack(62, t);
      this.boostSub.frequency.exponentialRampToValueAtTime(240, t + 1);
      this.boostSub.triggerRelease(t + 1.05);
      const f = this.boostFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(350, now);
      f.exponentialRampToValueAtTime(3800, now + 1);
      this.boostNoise.triggerAttackRelease(1, this.at(this.boostNoise, now), 0.45);
    });
  }

  /** Konter: Energie sammelt sich in der Hand (kurzer Sog nach oben). */
  charge(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const t = this.at(this.boostSub, now);
      this.boostSub.triggerAttack(70, t);
      this.boostSub.frequency.exponentialRampToValueAtTime(260, t + 0.24);
      this.boostSub.triggerRelease(t + 0.25);
    });
  }

  /** Konter löst sich: je Art ein eigener Klang. */
  cast(kind: 'spear' | 'blade' | 'swarm' | 'fist' | 'beam'): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.boostFilter.frequency;
      f.cancelScheduledValues(now);
      const sweep = (from: number, to: number, len: number, vol: number): void => {
        f.setValueAtTime(from, now);
        f.exponentialRampToValueAtTime(to, now + len);
        this.boostNoise.triggerAttackRelease(len, this.at(this.boostNoise, now), vol);
      };
      const ring = (notes: string[], step: number, vol: number): void => notes.forEach((n, i) => this.bell.triggerAttackRelease(n, '8n', this.at(this.bell, now + i * step), vol));
      if (kind === 'spear') sweep(9000, 900, 0.4, 0.6);
      else if (kind === 'blade') {
        sweep(2500, 12000, 0.3, 0.6);
        ring(['A6', 'E7'], 0.03, 0.7);
      } else if (kind === 'swarm') {
        sweep(1500, 6000, 0.5, 0.3);
        ring(['D6', 'F6', 'A6', 'C7', 'D7', 'F7'], 0.055, 0.5);
      } else if (kind === 'fist') {
        this.boom.triggerAttackRelease('D1', '8n', this.at(this.boom, now), 0.9);
        sweep(300, 3500, 0.45, 0.6);
      } else {
        this.boom.triggerAttackRelease('D1', '2n', this.at(this.boom, now), 1);
        sweep(600, 11000, 1, 0.8);
        this.boostChord.triggerAttackRelease(['D5', 'A5', 'D6'], 0.9, this.at(this.boostChord, now), 0.7);
      }
    });
  }

  /** Konter trifft (hard = Faust, Strahl). */
  spearHit(hard = false): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.boom.triggerAttackRelease(hard ? 'C1' : 'G1', hard ? '4n' : '8n', this.at(this.boom, now), hard ? 1 : 0.75);
      if (hard) this.crunch.triggerAttackRelease(0.3, this.at(this.crunch, now), 0.4);
      this.shards.triggerAttackRelease(0.2, this.at(this.shards, now));
    });
  }

  /** Panzer bricht: Knall und Scherbenregen. */
  armorBreak(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.boom.triggerAttackRelease('D1', '2n', this.at(this.boom, now), 1);
      this.crunch.triggerAttackRelease(0.6, this.at(this.crunch, now), 0.5);
      for (let i = 0; i < 3; i++) this.shards.triggerAttackRelease(0.25, this.at(this.shards, now + 0.05 + i * 0.13));
      ['D6', 'A5', 'F5', 'D5'].forEach((n, i) => this.bell.triggerAttackRelease(n, '8n', this.at(this.bell, now + 0.1 + i * 0.07), 0.6));
    });
  }

  /** Sieg: Fanfare in D-Dur. */
  victory(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const seq: [string[], number, number][] = [[['D4', 'A4', 'D5'], 0, 0.22], [['D4', 'A4', 'D5'], 0.26, 0.12], [['D4', 'A4', 'D5'], 0.4, 0.12], [['G4', 'B4', 'D5', 'G5'], 0.56, 0.4], [['A4', 'C#5', 'E5', 'A5'], 1.04, 0.4], [['D5', 'F#5', 'A5', 'D6'], 1.52, 1.6]];
      for (const [ch, t, d] of seq) this.boostChord.triggerAttackRelease(ch, d, this.at(this.boostChord, now + t), 0.75);
      ['D6', 'F#6', 'A6', 'D7'].forEach((n, i) => this.bell.triggerAttackRelease(n, '4n', this.at(this.bell, now + 1.6 + i * 0.09), 0.6));
      this.boom.triggerAttackRelease('D1', '2n', this.at(this.boom, now + 1.52), 0.9);
    });
  }

  /** Endgegner brüllt: tiefer, fallender Ton mit Knirschen. */
  roar(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const t = this.at(this.boostSub, now + 0.12);
      this.boostSub.triggerAttack(110, t);
      this.boostSub.frequency.exponentialRampToValueAtTime(46, t + 0.9);
      this.boostSub.triggerRelease(t + 1);
      this.boom.triggerAttackRelease('D1', '4n', this.at(this.boom, now + 0.12), 0.8);
      this.crunch.triggerAttackRelease(0.7, this.at(this.crunch, now + 0.14), 0.5);
    });
  }

  portal(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      const f = this.boostFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(400, now);
      f.exponentialRampToValueAtTime(10000, now + 0.25);
      f.exponentialRampToValueAtTime(800, now + 1.2);
      this.boostNoise.triggerAttackRelease(1.0, this.at(this.boostNoise, now), 0.8);
      this.boostChord.triggerAttackRelease(['A4', 'D5', 'F5', 'A5'], 0.6, this.at(this.boostChord, now), 0.6);
      this.bell.triggerAttackRelease('D7', '8n', this.at(this.bell, now + 0.05), 0.6);
    });
  }

  /** Rauschen mit wanderndem Filter (Start- und Zielfrequenz, Dauer, Stärke). */
  private sweep(from: number, to: number, time: number, vel: number): void {
    const now = this.Tone.immediate();
    const f = this.boostFilter.frequency;
    f.cancelScheduledValues(now);
    f.setValueAtTime(from, now);
    f.exponentialRampToValueAtTime(to, now + time);
    this.boostNoise.triggerAttackRelease(time, this.at(this.boostNoise, now), vel);
  }

  /** Die Welt reißt auf: trockener Knacks, dann zischt es heraus. */
  riftOpen(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.crunch.triggerAttackRelease(0.35, this.at(this.crunch, now), 0.6);
      this.sweep(9000, 1500, 0.7, 0.5);
      this.bell.triggerAttackRelease('D6', '8n', this.at(this.bell, now + 0.04), 0.4);
    });
  }

  /** Sog: das Rauschen steigt, bis man durch ist. */
  riftPull(time: number): void {
    this.safe(() => this.sweep(250, 7000, time, 0.7));
  }

  /** Eingetaucht: alles wird dumpf, ein Akkord schwebt. */
  riftEnter(): void {
    this.safe(() => {
      const now = this.Tone.immediate();
      this.sweep(5000, 220, 0.8, 0.6);
      this.boostChord.triggerAttackRelease(['D4', 'A4', 'E5', 'F5'], 1.1, this.at(this.boostChord, now + 0.12), 0.35);
      this.bell.triggerAttackRelease('A6', '16n', this.at(this.bell, now + 0.35), 0.3);
    });
  }

  /** Katapult: Anlauf bis zum Austritt. */
  riftLaunch(time: number): void {
    this.safe(() => this.sweep(300, 11000, time, 0.95));
  }
}
