// Prozedurale Musik: Song in Version A und B laufen parallel, Umblenden in 80 ms beim Dimensionssprung.
// Ein Sequencer-Callback pro Sechzehntel spielt beide Versionen synchron.
import type * as ToneNS from 'tone';
import { TUNING } from '../config/tuning';
import { melodyEvents, transpose, type NoteEvent, type SongDef, type SongPart } from './songs/SongDef';
import { arrangementAt } from './levels';

/** Song-Teil in einer Tonart, fertig umgerechnet (wird zwischengespeichert). */
interface PreparedPart {
  src: SongPart;
  chords: string[][];
  chordsUp: string[][];
  chordsUp2: string[][];
  roots: string[];
  leads: NoteEvent[][];
  leadsUp: string[][];
  bassNotes: Record<string, string>[];
}

type T = typeof ToneNS;

const DB = {
  kick: -5,
  snare: -13,
  hat: -21,
  openHat: -22,
  crash: -20,
  bassA: -11,
  bassB: -15,
  organA: -21,
  glockB: -17,
  padA: -27,
  padB: -27,
  arpA: -23,
  arpB: -28,
  leadA: -17,
  leadB: -22,
};

export class Music {
  private readonly busA: ToneNS.Gain;
  private readonly busB: ToneNS.Gain;
  private dimNow: 'A' | 'B' = 'A';
  private gainFix = false;
  private readonly duck: ToneNS.Gain;
  private readonly filter: ToneNS.Filter;
  readonly out: ToneNS.Gain;
  /** Dauer eines Sechzehntels in Sekunden. */
  private readonly stepDur: number;
  /** Kontextzeit, zu der Songposition 0 erklingt. */
  private startTime = 0;
  private nextIndex = 0;
  private nextTime = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Für die Debug-Anzeige. */
  stepsPlayed = 0;
  /** Liefert die Spielzeit, falls die Audio-Uhr erst später anläuft (iOS). */
  syncSource: (() => number) | null = null;
  private waiting = false;
  private readonly openFreq: number;
  lastError = '';

  // Schlagzeug (für beide Dimensionen gleich)
  private readonly kick: ToneNS.MembraneSynth;
  private readonly snare: ToneNS.NoiseSynth;
  private readonly snareBody: ToneNS.MembraneSynth;
  private readonly hat: ToneNS.NoiseSynth;
  private readonly openHat: ToneNS.NoiseSynth;
  private readonly crashCym: ToneNS.NoiseSynth;
  // Dimension A
  private readonly bassA: ToneNS.MonoSynth;
  private readonly organA: ToneNS.PolySynth;
  private readonly padA: ToneNS.PolySynth;
  private readonly arpA: ToneNS.Synth;
  private readonly leadA: ToneNS.Synth;
  // Dimension B
  private readonly bassB: ToneNS.Synth;
  private readonly glockB: ToneNS.PolySynth;
  private readonly padB: ToneNS.PolySynth;
  private readonly arpB: ToneNS.Synth;
  private readonly leadB: ToneNS.Synth;

  // Boost-Drop (für beide Dimensionen gleich)
  private readonly dropBass: ToneNS.MonoSynth;
  private readonly dropStab: ToneNS.PolySynth;
  private readonly dangerFilter: ToneNS.Filter;
  private boosting = false;
  private dropHit = false;
  private danger = 0;

  private readonly prepared = new Map<string, PreparedPart>();
  private readonly riserNoise: ToneNS.NoiseSynth;
  private readonly riserFilter: ToneNS.Filter;
  private level = 0;
  private wasBreak = false;
  private combo = 1;
  private playing = false;

  constructor(
    private readonly Tone: T,
    private readonly song: SongDef,
    destination: ToneNS.InputNode,
  ) {
    const t = Tone;
    this.stepDur = 60 / song.bpm / 4;
    // Offener Filter knapp unter Nyquist (manche iPhones laufen mit niedriger Abtastrate)
    this.openFreq = Math.min(18000, t.getContext().sampleRate * 0.45);

    // --- Busse ---
    this.out = new t.Gain(1).connect(destination);
    // Gefahr: alles wird dumpfer, je näher der Kollaps
    this.dangerFilter = new t.Filter({ type: 'lowpass', frequency: this.openFreq, Q: 0.9 }).connect(this.out);
    this.filter = new t.Filter({ type: 'lowpass', frequency: this.openFreq, Q: 0.7 }).connect(this.dangerFilter);
    this.duck = new t.Gain(1).connect(this.filter); // Sidechain-Pumpen auf allen Synths
    this.busA = new t.Gain(1).connect(this.duck);
    this.busB = new t.Gain(0).connect(this.duck);
    const drums = new t.Gain(1).connect(this.filter);
    // Faltungshall: läuft nativ im Browser (Freeverb rechnet in JavaScript → zu teuer fürs iPhone)
    const reverb = new t.Reverb({ decay: 2.4, preDelay: 0.01, wet: 1 }).connect(this.duck);
    const revSend = new t.Gain(0.22).connect(reverb);
    const delay = new t.FeedbackDelay({ delayTime: '8n.', feedback: 0.32, wet: 1 }).connect(this.duck);
    const delSendA = new t.Gain(0.2).connect(delay);
    const delSendB = new t.Gain(0.14).connect(delay);

    // --- Schlagzeug ---
    // Etwas Verzerrung: Obertöne machen die Kick auch auf Handy-Lautsprechern hörbar
    const kickDist = new t.Distortion(0.28).connect(drums);
    this.kick = new t.MembraneSynth({
      pitchDecay: 0.045,
      octaves: 6,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.34, sustain: 0, release: 0.1 },
      volume: DB.kick,
    }).connect(kickDist);
    const snareFilter = new t.Filter({ type: 'bandpass', frequency: 1900, Q: 0.7 }).connect(drums);
    snareFilter.connect(revSend);
    this.snare = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.17, sustain: 0 }, volume: DB.snare }).connect(snareFilter);
    this.snareBody = new t.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 2,
      envelope: { attack: 0.001, decay: 0.12, sustain: 0 },
      volume: DB.snare - 4,
    }).connect(drums);
    const hatFilter = new t.Filter({ type: 'highpass', frequency: 7500 }).connect(drums);
    this.hat = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.035, sustain: 0 }, volume: DB.hat }).connect(hatFilter);
    this.openHat = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 0.28, sustain: 0 }, volume: DB.openHat }).connect(hatFilter);
    const crashFilter = new t.Filter({ type: 'highpass', frequency: 4500 }).connect(drums);
    this.crashCym = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 1.8, sustain: 0 }, volume: DB.crash }).connect(crashFilter);

    // --- Dimension A: düster, verzerrte Orgel ---
    const bassADist = new t.Distortion(0.35).connect(this.busA);
    this.bassA = new t.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 3, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.2, sustain: 0.3, release: 0.08 },
      filterEnvelope: { attack: 0.002, decay: 0.16, sustain: 0.15, release: 0.1, baseFrequency: 90, octaves: 3.3 },
      volume: DB.bassA,
    }).connect(bassADist);
    const organChorus = new t.Chorus({ frequency: 3.5, delayTime: 2.5, depth: 0.5, wet: 0.5 }).connect(this.busA).start();
    const organDist = new t.Distortion(0.45).connect(organChorus);
    const organFilter = new t.Filter({ type: 'lowpass', frequency: 2000 }).connect(organDist);
    this.organA = new t.PolySynth(t.Synth, {
      oscillator: { type: 'fatsquare', count: 3, spread: 18 },
      envelope: { attack: 0.005, decay: 0.25, sustain: 0.35, release: 0.22 },
      volume: DB.organA,
    }).connect(organFilter);
    this.organA.maxPolyphony = 12;
    const padAFilter = new t.Filter({ type: 'lowpass', frequency: 750 }).connect(this.busA);
    this.padA = new t.PolySynth(t.Synth, {
      oscillator: { type: 'fatsawtooth', count: 2, spread: 30 },
      envelope: { attack: 0.6, decay: 0.4, sustain: 0.8, release: 1.2 },
      volume: DB.padA,
    }).connect(padAFilter);
    const arpAFilter = new t.Filter({ type: 'lowpass', frequency: 2600 }).connect(this.busA);
    arpAFilter.connect(delSendA);
    this.arpA = new t.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.001, decay: 0.13, sustain: 0, release: 0.05 }, volume: DB.arpA }).connect(arpAFilter);
    const leadAVib = new t.Vibrato({ frequency: 5.5, depth: 0.08 }).connect(this.busA);
    leadAVib.connect(delSendA);
    leadAVib.connect(revSend);
    const leadAFilter = new t.Filter({ type: 'lowpass', frequency: 3400 }).connect(leadAVib);
    this.leadA = new t.Synth({
      oscillator: { type: 'fatsawtooth', count: 3, spread: 22 },
      envelope: { attack: 0.01, decay: 0.15, sustain: 0.6, release: 0.18 },
      portamento: 0.015,
      volume: DB.leadA,
    }).connect(leadAFilter);

    // --- Dimension B: Bonbon, Glockenspiel + Chiptune ---
    const bassBFilter = new t.Filter({ type: 'lowpass', frequency: 2400 }).connect(this.busB);
    this.bassB = new t.Synth({
      oscillator: { type: 'pulse', width: 0.25 },
      envelope: { attack: 0.002, decay: 0.12, sustain: 0.45, release: 0.04 },
      volume: DB.bassB,
    }).connect(bassBFilter);
    this.glockB = new t.PolySynth(t.FMSynth, {
      harmonicity: 3.5,
      modulationIndex: 9,
      oscillator: { type: 'sine' },
      modulation: { type: 'sine' },
      envelope: { attack: 0.001, decay: 1.2, sustain: 0, release: 1.2 },
      modulationEnvelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.2 },
      volume: DB.glockB,
    }).connect(this.busB);
    this.glockB.maxPolyphony = 16;
    this.glockB.connect(revSend);
    this.padB = new t.PolySynth(t.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.5, decay: 0.3, sustain: 0.8, release: 1.4 },
      volume: DB.padB,
    }).connect(this.busB);
    this.arpB = new t.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.06, sustain: 0.15, release: 0.02 }, volume: DB.arpB }).connect(this.busB);
    const leadBVib = new t.Vibrato({ frequency: 6, depth: 0.05 }).connect(this.busB);
    leadBVib.connect(delSendB);
    // --- Riser vor dem Höhepunkt und am Rundenende: anschwellendes Rauschen ---
    this.riserFilter = new t.Filter({ type: 'bandpass', frequency: 500, Q: 1.8 }).connect(drums);
    this.riserFilter.connect(revSend);
    this.riserNoise = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 1.4, decay: 0.1, sustain: 0.9, release: 0.08 }, volume: -17 }).connect(this.riserFilter);

    // --- Boost-Drop: treibender Offbeat-Bass + breite Akkord-Stiche ---
    const dropDist = new t.Distortion(0.3).connect(this.duck);
    this.dropBass = new t.MonoSynth({
      oscillator: { type: 'fatsawtooth', count: 2, spread: 20 },
      filter: { Q: 2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.18, sustain: 0.2, release: 0.06 },
      filterEnvelope: { attack: 0.003, decay: 0.15, sustain: 0.2, release: 0.1, baseFrequency: 120, octaves: 3.6 },
      volume: -12,
    }).connect(dropDist);
    const stabFilter = new t.Filter({ type: 'lowpass', frequency: 2800 }).connect(this.duck);
    stabFilter.connect(revSend);
    this.dropStab = new t.PolySynth(t.Synth, {
      oscillator: { type: 'fatsawtooth', count: 3, spread: 30 },
      envelope: { attack: 0.004, decay: 0.3, sustain: 0.1, release: 0.25 },
      volume: -22,
    }).connect(stabFilter);
    this.dropStab.maxPolyphony = 10;

    this.leadB = new t.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.005, decay: 0.1, sustain: 0.5, release: 0.08 },
      volume: DB.leadB,
    }).connect(leadBVib);

  }

  /** Musik-Zeit in Sekunden seit Run-Start, null wenn sie nicht läuft. */
  time(): number | null {
    // Hörbare Position, damit Hindernisse auf dem gehörten Beat landen
    return this.playing && !this.waiting && this.running() ? this.Tone.immediate() - this.startTime : null;
  }

  private running(): boolean {
    return this.Tone.getContext().state === 'running';
  }

  /** offset: Startposition in Sekunden (falls der Run schon läuft). */
  start(dim: 'A' | 'B', offset = 0): void {
    this.level = 0;
    this.wasBreak = false;
    this.combo = 1;
    this.dimNow = dim;
    this.setDimension(dim, 0);
    this.gainFix = true;
    const now = this.Tone.immediate();
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setValueAtTime(this.openFreq, now);
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(1, now);
    this.playing = true;
    this.align(offset);
    // Eigener Taktgeber statt Tone.Transport: plant Noten direkt auf der Audio-Uhr
    // (wie die Soundeffekte) – robust auf iOS.
    this.timer ??= setInterval(this.pump, 25);
    this.pump();
  }

  /** Songposition offset (s) auf die aktuelle Audio-Uhr legen. */
  private align(offset: number): void {
    this.waiting = !this.running();
    const now = this.Tone.immediate();
    this.startTime = now + 0.03 - offset;
    this.nextIndex = Math.max(0, Math.ceil((offset - 0.03) / this.stepDur));
    this.nextTime = this.startTime + this.nextIndex * this.stepDur;
  }

  /** Noten bis 0,2 s in die Zukunft einplanen. */
  private readonly pump = (): void => {
    if (!this.playing) return;
    if (!this.running()) {
      this.waiting = true;
      return;
    }
    // Audio-Uhr läuft erst jetzt: an der aktuellen Spielzeit einsetzen
    if (this.waiting) this.align(this.syncSource?.() ?? this.Tone.immediate() - this.startTime);
    const now = this.Tone.immediate();
    // iOS übernimmt Pegel-Automation aus dem gesperrten Zustand nicht zuverlässig:
    // sobald die Audio-Uhr läuft, Busse und Ausgang einmal hart neu setzen
    if (this.gainFix) {
      this.gainFix = false;
      this.hardGain(this.busA.gain, this.dimNow === 'A' ? 1 : 0, now);
      this.hardGain(this.busB.gain, this.dimNow === 'B' ? 1 : 0, now);
      this.hardGain(this.out.gain, 1, now);
    }
    // Zu weit hinterher (z. B. nach Pause): Lücke überspringen statt nachzuholen
    if (this.nextTime < now - 0.1) {
      const skip = Math.ceil((now - this.nextTime) / this.stepDur);
      this.nextIndex += skip;
      this.nextTime += skip * this.stepDur;
    }
    const horizon = now + 0.2;
    while (this.playing && this.nextTime < horizon) {
      try {
        this.step(this.nextTime, this.nextIndex);
        this.stepsPlayed++;
      } catch (e) {
        // Ein Audiofehler darf weder Musik noch Spiel stoppen
        this.lastError = String(e);
        console.warn('Music', e);
      }
      this.nextIndex++;
      this.nextTime += this.stepDur;
    }
  };

  /** Langsam zuziehen und stoppen (Game Over). */
  stop(fade = 1.2): void {
    if (!this.playing) return;
    this.playing = false;
    const now = this.Tone.immediate();
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setValueAtTime(this.filter.frequency.value, now);
    this.filter.frequency.exponentialRampToValueAtTime(180, now + fade);
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(0, now + fade);
  }

  /** App im Hintergrund: Taktgeber ruht (Audio-Uhr steht ohnehin). */
  pause(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  resume(): void {
    if (!this.playing) return;
    this.gainFix = true;
    this.timer ??= setInterval(this.pump, 25);
  }

  /** Umblenden auf die andere Version – gleiche Stelle im Song. */
  setDimension(dim: 'A' | 'B', fade: number = TUNING.dimension.musicCrossfade): void {
    this.dimNow = dim;
    const now = this.Tone.immediate();
    if (fade <= 0) {
      this.hardGain(this.busA.gain, dim === 'A' ? 1 : 0, now);
      this.hardGain(this.busB.gain, dim === 'B' ? 1 : 0, now);
      return;
    }
    this.busA.gain.cancelScheduledValues(now);
    this.busB.gain.cancelScheduledValues(now);
    this.busA.gain.setValueAtTime(this.busA.gain.value, now);
    this.busB.gain.setValueAtTime(this.busB.gain.value, now);
    this.busA.gain.linearRampToValueAtTime(dim === 'A' ? 1 : 0, now + Math.max(0.005, fade));
    this.busB.gain.linearRampToValueAtTime(dim === 'B' ? 1 : 0, now + Math.max(0.005, fade));
  }

  private hardGain(p: ToneNS.Param<'gain'>, v: number, now: number): void {
    p.cancelScheduledValues(0);
    p.setValueAtTime(v, now);
  }

  /** Boost an: Drop mit Becken, Offbeat-Bass, Stichen, doppelten Hats. */
  setBoost(on: boolean): void {
    if (on === this.boosting) return;
    this.boosting = on;
    // Einschlag mit dem nächsten freien Sechzehntel (der Soundeffekt knallt sofort)
    if (on) this.dropHit = true;
  }

  /** danger 0..1: Kollaps nah → dumpfer, ausgedünnt, Herzschlag-Kick. */
  setDanger(k: number): void {
    const d = Math.max(0, Math.min(1, k));
    if (Math.abs(d - this.danger) < 0.02) return;
    this.danger = d;
    const f = this.openFreq * Math.pow(900 / this.openFreq, d);
    this.dangerFilter.frequency.rampTo(f, 0.3, this.Tone.immediate());
  }

  setCombo(combo: number): void {
    this.combo = combo;
  }

  /** Crash: Musik kurz dumpf, dann wieder auf. */
  dip(): void {
    const now = this.Tone.immediate();
    const f = this.filter.frequency;
    f.cancelScheduledValues(now);
    f.setValueAtTime(500, now);
    f.exponentialRampToValueAtTime(this.openFreq, now + 1.4);
  }

  /** Song-Teil in Tonart vorbereiten (einmal pro Kombination, danach aus dem Speicher). */
  private part(index: number, key: number): PreparedPart {
    const id = `${index}:${key}`;
    let p = this.prepared.get(id);
    if (p) return p;
    const src = this.song.parts[index % this.song.parts.length];
    const tr = (n: string, k = 0): string => transpose(n, key + k);
    const chords = src.chords.map((c) => c.map((n) => tr(n)));
    const roots = src.roots.map((n) => tr(n));
    const leads = src.leads.map((l) => melodyEvents(l).map((e) => ({ ...e, note: tr(e.note) })));
    p = {
      src,
      chords,
      chordsUp: chords.map((c) => c.map((n) => transpose(n, 12))),
      chordsUp2: chords.map((c) => [...c.map((n) => transpose(n, 24)), transpose(c[0], 36)]),
      roots,
      leads,
      leadsUp: leads.map((l) => l.map((e) => transpose(e.note, 12))),
      bassNotes: roots.map((r) => ({ R: r, O: transpose(r, 12), F: transpose(r, 7) })),
    };
    this.prepared.set(id, p);
    return p;
  }

  /** Ein Sechzehntel: alle Instrumente beider Versionen, arrangiert nach Abschnitt im Run. */
  private step(time: number, idx: number): void {
    const step = idx % 16;
    const bar = Math.floor(idx / 16);
    const arr = arrangementAt(bar, this.combo);
    const P = this.part(arr.part, arr.key);
    const src = P.src;
    const cb = arr.chordBar;
    const B = this.boosting;
    const brk = arr.breakdown && !B;
    const bar16 = 16 * this.stepDur;

    if (step === 0) {
      const rising = arr.level > this.level;
      this.level = arr.level;
      // Becken: neuer Abschnitt, Höhepunkt, Hochschalten
      if (!this.dropHit && (arr.crash || (cb === 0 && this.level >= 3 && !brk) || (rising && this.level >= 3))) this.crashCym.triggerAttackRelease('2n', time, 0.85);
      // Portal-Pause: Filter langsam zu; danach wieder auf
      if (brk && !this.wasBreak) {
        this.filter.frequency.cancelScheduledValues(time);
        this.filter.frequency.setValueAtTime(this.openFreq, time);
        this.filter.frequency.exponentialRampToValueAtTime(1300, time + bar16);
      }
      if (arr.riser) {
        this.riserFilter.frequency.cancelScheduledValues(time);
        this.riserFilter.frequency.setValueAtTime(500, time);
        this.riserFilter.frequency.exponentialRampToValueAtTime(9000, time + bar16 * 0.98);
        this.riserNoise.triggerAttackRelease(bar16 * 0.98, time, 0.9);
        if (brk) {
          this.filter.frequency.cancelScheduledValues(time);
          this.filter.frequency.setValueAtTime(1300, time);
          this.filter.frequency.exponentialRampToValueAtTime(this.openFreq, time + bar16);
        }
      }
      this.wasBreak = brk;
    }
    // Boost gezündet: Becken auf dem nächsten Sechzehntel
    if (this.dropHit) this.crashCym.triggerAttackRelease('1n', time, 1);
    this.dropHit = false;
    // Boost: volle Stufe; Gefahr: ausgedünnt (keine Melodie/Arpeggien)
    const L = B ? 4 : this.danger > 0.6 ? Math.min(this.level, 2) : this.level;
    const chord = P.chords[cb];
    const bass = P.bassNotes[cb];
    const lastBar = cb === 7;
    const drive = src.drive === true && L >= 4 && !brk;

    // --- Schlagzeug ---
    const kickHere = brk ? arr.riser && step % 4 === 0 : src.kick.includes(step) || (B && step % 4 === 0);
    if (kickHere) {
      this.kick.triggerAttackRelease('F1', '8n', time, step === 0 ? 1 : 0.92);
      // Sidechain: Synths ducken auf jedem Kick
      this.duck.gain.cancelScheduledValues(time);
      this.duck.gain.setValueAtTime(B ? 0.25 : 0.42, time);
      this.duck.gain.linearRampToValueAtTime(1, time + 0.19);
    }
    // Herzschlag: Doppel-Kick, wenn der Kollaps nah ist
    if (!B && !brk && this.danger > 0.4 && step % 8 === 3 && !src.kick.includes(step)) this.kick.triggerAttackRelease('F1', '16n', time, 0.6);
    if (B) {
      // Drop: Offbeat-Bass, Stiche auf 1 und der „und“ der 2
      if (step % 4 === 2) this.dropBass.triggerAttackRelease(step % 8 === 6 ? bass.O : bass.R, '16n', time, 0.95);
      if (step === 0 || step === 6 || step === 10) this.dropStab.triggerAttackRelease(P.chordsUp[cb], step === 0 ? '8n' : '16n', time, 0.75);
    }
    const offOpen = B || drive;
    if (offOpen && step % 4 === 2) this.openHat.triggerAttackRelease('16n', time, 0.5);
    if (L >= 1 && !brk) {
      if (step % 4 === 2) this.hat.triggerAttackRelease('32n', time, 0.9);
      if (L >= 4 && step % 2 === 1) this.hat.triggerAttackRelease('32n', time, 0.45);
      if (drive && step % 4 === 0) this.hat.triggerAttackRelease('32n', time, 0.35);
      if (L >= 3 && step === 14 && !offOpen) this.openHat.triggerAttackRelease('8n', time, 0.6);
    }
    if (arr.riser) {
      // Snare-Wirbel, der zum Höhepunkt hin anschwillt
      this.snare.triggerAttackRelease('16n', time, 0.25 + (step / 15) * 0.75);
    } else if (L >= 2 && !brk) {
      if (src.snare.includes(step)) {
        this.snare.triggerAttackRelease('8n', time, 1);
        this.snareBody.triggerAttackRelease('G2', '16n', time, 0.8);
      } else if (lastBar && step >= 13) {
        // Fill im letzten Takt der Akkordfolge
        this.snare.triggerAttackRelease('16n', time, 0.5 + (step - 12) * 0.15);
      }
    }

    // --- Bass ---
    if (L >= 1 && !brk) {
      const a = src.bassA[step];
      if (a) this.bassA.triggerAttackRelease(bass[a], '16n', time, 0.9);
      const b = src.bassB[step];
      if (b) this.bassB.triggerAttackRelease(bass[b], '16n', time, 0.85);
    }

    // --- Pad (immer, liegt den ganzen Takt) ---
    if (step === 0) {
      this.padA.triggerAttackRelease(chord, '1m', time, brk ? 0.8 : 0.6);
      this.padB.triggerAttackRelease(P.chordsUp[cb], '1m', time, brk ? 0.7 : 0.5);
    }

    // --- Akkorde: A Orgel-Stabs, B Glockenspiel-Arpeggio ---
    if (L >= 2) {
      const len = src.stabs[step];
      if (len && !brk) this.organA.triggerAttackRelease(P.chordsUp[cb], len, time, step === 0 ? 0.9 : 0.7);
      if (step % 2 === 0) {
        const order = [0, 1, 2, 3, 2, 1, 0, 1];
        this.glockB.triggerAttackRelease(P.chordsUp2[cb][order[(step / 2) % 8]], '8n', time, brk ? 0.4 : 0.55);
      }
    }

    // --- Arpeggio ---
    if (L >= 3 || brk) {
      const up = P.chordsUp[cb];
      const tonesA = [up[0], up[1], up[2], P.chordsUp2[cb][0]];
      this.arpA.triggerAttackRelease(tonesA[[0, 1, 2, 3, 2, 1, 2, 3][step % 8]], '16n', time, brk ? 0.5 : 0.7);
      // Chiptune-Arpeggio: schnelle Dreiklang-Schleife
      this.arpB.triggerAttackRelease(P.chordsUp2[cb][step % 3], '32n', time, brk ? 0.4 : 0.6);
    }

    // --- Melodie ---
    if (L >= 4 && !brk) {
      const events = P.leads[arr.lead % P.leads.length];
      const ups = P.leadsUp[arr.lead % P.leads.length];
      const cycStep = cb * 16 + step;
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (e.step !== cycStep) continue;
        const dur = e.len * this.stepDur * 0.92;
        this.leadA.triggerAttackRelease(e.note, dur, time, 0.85);
        this.leadB.triggerAttackRelease(e.note, dur, time, 0.8);
        // Glockenspiel verdoppelt die Melodie eine Oktave höher (B)
        this.glockB.triggerAttackRelease(ups[i], '8n', time, 0.35);
      }
    }
  }
}
