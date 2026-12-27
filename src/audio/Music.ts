// Prozedurale Musik: Song in Version A und B laufen parallel, Umblenden in 80 ms beim Dimensionssprung.
// Ein Sequencer-Callback pro Sechzehntel spielt beide Versionen synchron.
import type * as ToneNS from 'tone';
import { TUNING } from '../config/tuning';
import { melodyEvents, transpose, type NoteEvent, type SongDef, type SongPart } from './songs/SongDef';
import { Gate } from './Gate';
import { Rack } from './Rack';
import { arrangementAt, nexusAt, partForRound, type NexusStage } from './levels';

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
  /** Eine Oktave höher (Dreieck-Bass, sonst auf Handy-Lautsprechern unhörbar). */
  bassUp: Record<string, string>[];
}

/** Welcher Song in welcher Runde läuft (visit = wievielter Besuch der Welt). */
/** boss: wievielte Boss-Runde (0–2 = Phase, danach Raserei). */
export type SongSelect = (round: number) => { id: string; visit: number; boss?: number };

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
  cBassA: -9,
  cLeadA: -19,
  cArpA: -29,
  cStabA: -27,
  cPadA: -25,
  cBassB: -14,
  cLeadB: -22,
  cArpB: -29,
  cStabB: -30,
  cPadB: -28,
  // Uhrwerk: Spieluhr ↔ Kalimba
  xRiffA: -17,
  xRiffB: -15,
  xLeadA: -13,
  xGlassA: -19,
  xLeadB: -12,
  xFluteB: -17,
  xPadA: -26,
  xPadB: -23,
  xBassA: -12,
  xBassB: -9,
  xTick: -21,
  xBell: -17,
  xChime: -22,
  // Spielzeugzimmer: Xylofon, Spielzeugklavier ↔ Knochen-Xylofon, Theremin
  yXyloA: -15,
  yPianoA: -12,
  yOrganA: -20,
  yBassA: -11,
  yPadA: -26,
  yBoing: -19,
  yBoneB: -16,
  yThereB: -16,
  yMusicB: -21,
  yBassB: -14,
  yPadB: -26,
  yBreath: -24,
  yCreak: -23,
  // Kipp-Wüste: Laute, Handtrommeln, Rohrflöte ↔ Glocken, Luftblasen, Walgesang
  wOudA: -14,
  wDoum: -8,
  wTek: -17,
  wNeyA: -14,
  wBassA: -11,
  wPadA: -26,
  wBellB: -16,
  wBubble: -19,
  wWhaleB: -15,
  wBassB: -10,
  wPadB: -24,
  wCall: -19,
  // Dschungel-Tempel: Marimba, Baumtrommel, Rassel, Panflöte ↔ Harfe, Pauke, Münzen, Horn, Chor
  jMarA: -11,
  jLog: -10,
  jShake: -23,
  jFluteA: -13,
  jBassA: -11,
  jPadA: -27,
  jHarpB: -15,
  jTimp: -8,
  jCoin: -25,
  jHornB: -15,
  jBassB: -13,
  jChoirB: -23,
  // Nexus: Frauenchor, Harfe, Streicher, Horn, Blech ↔ Orgel, Chor, Glocke
  nChoirA: -15,
  nHarpA: -17.5,
  nStrA: -19.5,
  nLeadA: -14,
  nBrassA: -19,
  nTaikoA: -12.5,
  nBassA: -15,
  nOrgB: -21,
  nChoirB: -16,
  nHornB: -15,
  nBellB: -19,
  nTaikoB: -8,
  nBassB: -11,
};

export class Music {
  private readonly busA: ToneNS.Gain;
  private readonly busB: ToneNS.Gain;
  private dimNow: 'A' | 'B' = 'A';
  /** Sekunden (Audio-Uhr), zu denen die Pegel nach dem Start noch einmal gesetzt werden. */
  private readonly gainChecks: number[] = [];
  private gainBase = 0;
  /** Instrumente je Song-Stil und Dimension; nur die hörbaren sind eingesteckt. */
  private readonly racks = new Map<string, { A: Rack; B: Rack }>();
  private style = '';
  private sleepAt = 0;
  /** Songposition beim Anhalten (s). */
  private pausedAt: number | null = null;
  private awake = true;
  private readonly duck: ToneNS.Gain;
  private readonly lift: ToneNS.Gain;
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

  // Pixel-Reich (Chiptune): A 8-Bit, B Glitch
  private readonly cBassA: ToneNS.Synth;
  private readonly cLeadA: ToneNS.Synth;
  private readonly cArpA: ToneNS.Synth;
  private readonly cStabA: ToneNS.PolySynth;
  private readonly cPadA: ToneNS.PolySynth;
  private readonly cBassB: ToneNS.MonoSynth;
  private readonly cLeadB: ToneNS.Synth;
  private readonly cArpB: ToneNS.Synth;
  private readonly cStabB: ToneNS.PolySynth;
  private readonly cPadB: ToneNS.PolySynth;

  // Uhrwerk-Stadt: A Spieluhr-Riff, Spieluhr + Glas-Lead, Säge-Bass, Uhr, Turmglocke
  // B Kalimba-Riff, Kalimba + Flöte, Sub-Bass, Windspiel (alles leiert)
  private readonly xRiffA: ToneNS.FMSynth;
  private readonly xLeadA: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly xGlassA: ToneNS.Synth;
  private readonly xPadA: ToneNS.PolySynth;
  private readonly xBassA: ToneNS.MonoSynth;
  private readonly xTick: ToneNS.MembraneSynth;
  private readonly xBell: ToneNS.FMSynth;
  private readonly xRiffB: ToneNS.FMSynth;
  private readonly xLeadB: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly xFluteB: ToneNS.Synth;
  private readonly xPadB: ToneNS.PolySynth;
  private readonly xBassB: ToneNS.Synth;
  private readonly xChime: ToneNS.PolySynth<ToneNS.FMSynth>;

  // Spielzeugzimmer: A Xylofon-Riff, Spielzeugklavier + Spielorgel, Hüpf-Bass, Sprungfeder-„Boing“
  // B Knochen-Xylofon, Theremin + verstimmte Spieluhr, Knurr-Bass, Monster-Atem, knarrende Tür
  private readonly yXyloA: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly yPianoA: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly yOrganA: ToneNS.Synth;
  private readonly yBassA: ToneNS.MonoSynth;
  private readonly yPadA: ToneNS.PolySynth;
  private readonly yBoing: ToneNS.Synth;
  private readonly yBoneB: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly yThereB: ToneNS.Synth;
  private readonly yMusicB: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly yBassB: ToneNS.MonoSynth;
  private readonly yPadB: ToneNS.PolySynth;
  private readonly yBreath: ToneNS.NoiseSynth;
  private readonly yCreak: ToneNS.Synth;

  // Kipp-Wüste: A gezupfte Laute, Handtrommeln (Doum/Tek), Rohrflöte, Bordun
  // B versunken: Glocken, Luftblasen statt Trommeln, Walgesang, Unterwasser-Bass
  private readonly wOudA: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly wDoum: ToneNS.MembraneSynth;
  private readonly wTek: ToneNS.NoiseSynth;
  private readonly wNeyA: ToneNS.Synth;
  private readonly wBassA: ToneNS.MonoSynth;
  private readonly wPadA: ToneNS.PolySynth;
  private readonly wBellB: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly wBubble: ToneNS.Synth;
  private readonly wWhaleB: ToneNS.Synth;
  private readonly wBassB: ToneNS.Synth;
  private readonly wPadB: ToneNS.PolySynth;
  private readonly wCall: ToneNS.Synth;

  // Dschungel-Tempel: A Marimba, Baumtrommel, Rassel, Panflöte; B Harfe, Pauke, Münzklimpern, Horn, Chor
  private readonly jMarA: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly jLog: ToneNS.MembraneSynth;
  private readonly jShake: ToneNS.NoiseSynth;
  private readonly jFluteA: ToneNS.Synth;
  private readonly jBassA: ToneNS.MonoSynth;
  private readonly jPadA: ToneNS.PolySynth;
  private readonly jHarpB: ToneNS.PolySynth<ToneNS.FMSynth>;
  private readonly jTimp: ToneNS.MembraneSynth;
  private readonly jCoin: ToneNS.FMSynth;
  private readonly jHornB: ToneNS.Synth;
  private readonly jBassB: ToneNS.MonoSynth;
  private readonly jChoirB: ToneNS.PolySynth;
  private readonly nChoirA: ToneNS.PolySynth;
  private readonly nHarpA: ToneNS.PolySynth;
  private readonly nStrA: ToneNS.PolySynth;
  private readonly nLeadA: ToneNS.Synth;
  private readonly nBrassA: ToneNS.PolySynth;
  private readonly nTaikoA: ToneNS.MembraneSynth;
  private readonly nBassA: ToneNS.MonoSynth;
  private readonly nOrgB: ToneNS.PolySynth;
  private readonly nChoirB: ToneNS.PolySynth;
  private readonly nHornB: ToneNS.Synth;
  private readonly nBellB: ToneNS.FMSynth;
  private readonly nTaikoB: ToneNS.MembraneSynth;
  private readonly nBassB: ToneNS.MonoSynth;
  /** Wiederverwendete Notenlisten (keine Allokation je Schritt). */
  private readonly nTones: string[] = ['', '', '', '', ''];
  private readonly nBrass: string[] = ['', '', ''];
  private readonly nStab: string[] = ['', ''];

  private readonly songs = new Map<string, SongDef>();
  private readonly song: SongDef;
  /** Vom Spiel gesetzt: Song pro Runde (Welt). */
  songFor: SongSelect | null = null;
  private readonly prepared = new Map<string, PreparedPart>();
  private readonly riserNoise: ToneNS.NoiseSynth;
  private readonly riserFilter: ToneNS.Filter;
  /** Stufe des laufenden Takts, −1 = nach dem Start noch keine. */
  private level = -1;
  private wasBreak = false;
  private combo = 1;
  private playing = false;

  constructor(
    private readonly Tone: T,
    songs: SongDef[],
    private readonly destination: ToneNS.InputNode,
  ) {
    const t = Tone;
    const song = songs[0];
    this.song = song;
    for (const sd of songs) this.songs.set(sd.id, sd);
    this.stepDur = 60 / song.bpm / 4;
    // Offener Filter knapp unter Nyquist (manche iPhones laufen mit niedriger Abtastrate)
    this.openFreq = Math.min(18000, t.getContext().sampleRate * 0.45);

    // --- Busse ---
    this.out = new t.Gain(1).connect(destination);
    // Gefahr: alles wird dumpfer, je näher der Kollaps
    this.dangerFilter = new t.Filter({ type: 'lowpass', frequency: this.openFreq, Q: 0.9 }).connect(this.out);
    this.filter = new t.Filter({ type: 'lowpass', frequency: this.openFreq, Q: 0.7 }).connect(this.dangerFilter);
    this.lift = new t.Gain(1).connect(this.filter); // hebt die Pause vor dem Riss an
    this.duck = new t.Gain(1).connect(this.lift); // Sidechain-Pumpen auf allen Synths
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
    // Selten gespielte Klänge stecken nur im Mix, solange sie klingen
    const crashGate = new Gate(t, drums, 2.2);
    const crashFilter = new t.Filter({ type: 'highpass', frequency: 4500 }).connect(crashGate.input);
    this.crashCym = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 1.8, sustain: 0 }, volume: DB.crash }).connect(crashFilter);
    crashGate.guard(this.crashCym);

    // --- Riser vor dem Höhepunkt und am Rundenende: anschwellendes Rauschen ---
    const riserGate = new Gate(t, drums, 0.4);
    const riserVerb = new Gate(t, revSend, 0.4);
    this.riserFilter = new t.Filter({ type: 'bandpass', frequency: 500, Q: 1.8 }).connect(riserGate.input);
    this.riserFilter.connect(riserVerb.input);
    this.riserNoise = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 1.4, decay: 0.1, sustain: 0.9, release: 0.08 }, volume: -17 }).connect(this.riserFilter);
    riserGate.guard(this.riserNoise);
    riserVerb.guard(this.riserNoise);

    // --- Boost-Drop: treibender Offbeat-Bass + breite Akkord-Stiche ---
    const dropGate = new Gate(t, this.duck, 1);
    const dropVerb = new Gate(t, revSend, 1);
    const dropDist = new t.Distortion(0.3).connect(dropGate.input);
    this.dropBass = new t.MonoSynth({
      oscillator: { type: 'fatsawtooth', count: 2, spread: 20 },
      filter: { Q: 2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.18, sustain: 0.2, release: 0.06 },
      filterEnvelope: { attack: 0.003, decay: 0.15, sustain: 0.2, release: 0.1, baseFrequency: 120, octaves: 3.6 },
      volume: -12,
    }).connect(dropDist);
    const stabFilter = new t.Filter({ type: 'lowpass', frequency: 2800 }).connect(dropGate.input);
    stabFilter.connect(dropVerb.input);
    this.dropStab = new t.PolySynth(t.Synth, {
      oscillator: { type: 'fatsawtooth', count: 3, spread: 30 },
      envelope: { attack: 0.004, decay: 0.3, sustain: 0.1, release: 0.25 },
      volume: -22,
    }).connect(stabFilter);
    this.dropStab.maxPolyphony = 10;
    dropGate.guard(this.dropBass, this.dropStab);
    dropVerb.guard(this.dropStab);

    const rack = (style: string, dim: 'A' | 'B'): Rack => {
      const r = new Rack(t, { bus: dim === 'A' ? this.busA : this.busB, delay: dim === 'A' ? delSendA : delSendB, reverb: revSend }, TUNING.music.trim[style]?.[dim === 'A' ? 0 : 1]);
      const pair = this.racks.get(style);
      if (pair) pair[dim] = r;
      else this.racks.set(style, { A: r, B: r });
      return r;
    };

    // --- Dimension A: düster, verzerrte Orgel ---
    const rockA = rack('rock', 'A');
    const bassADist = new t.Distortion(0.35).connect(rockA.bus);
    this.bassA = new t.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 3, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.2, sustain: 0.3, release: 0.08 },
      filterEnvelope: { attack: 0.002, decay: 0.16, sustain: 0.15, release: 0.1, baseFrequency: 90, octaves: 3.3 },
      volume: DB.bassA,
    }).connect(bassADist);
    const organChorus = new t.Chorus({ frequency: 3.5, delayTime: 2.5, depth: 0.5, wet: 0.5 }).connect(rockA.bus).start();
    const organDist = new t.Distortion(0.45).connect(organChorus);
    const organFilter = new t.Filter({ type: 'lowpass', frequency: 2000 }).connect(organDist);
    this.organA = new t.PolySynth(t.Synth, {
      oscillator: { type: 'fatsquare', count: 3, spread: 18 },
      envelope: { attack: 0.005, decay: 0.25, sustain: 0.35, release: 0.22 },
      volume: DB.organA,
    }).connect(organFilter);
    this.organA.maxPolyphony = 12;
    const padAFilter = new t.Filter({ type: 'lowpass', frequency: 750 }).connect(rockA.bus);
    this.padA = new t.PolySynth(t.Synth, {
      oscillator: { type: 'fatsawtooth', count: 2, spread: 30 },
      envelope: { attack: 0.6, decay: 0.4, sustain: 0.8, release: 1.2 },
      volume: DB.padA,
    }).connect(padAFilter);
    const arpAFilter = new t.Filter({ type: 'lowpass', frequency: 2600 }).connect(rockA.bus);
    arpAFilter.connect(rockA.delay);
    this.arpA = new t.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.001, decay: 0.13, sustain: 0, release: 0.05 }, volume: DB.arpA }).connect(arpAFilter);
    const leadAVib = new t.Vibrato({ frequency: 5.5, depth: 0.08 }).connect(rockA.bus);
    leadAVib.connect(rockA.delay);
    leadAVib.connect(rockA.reverb);
    const leadAFilter = new t.Filter({ type: 'lowpass', frequency: 3400 }).connect(leadAVib);
    this.leadA = new t.Synth({
      oscillator: { type: 'fatsawtooth', count: 3, spread: 22 },
      envelope: { attack: 0.01, decay: 0.15, sustain: 0.6, release: 0.18 },
      portamento: 0.015,
      volume: DB.leadA,
    }).connect(leadAFilter);
    rockA.add(this.bassA, this.organA, this.padA, this.arpA, this.leadA);

    // --- Dimension B: Bonbon, Glockenspiel + Chiptune ---
    const rockB = rack('rock', 'B');
    const bassBFilter = new t.Filter({ type: 'lowpass', frequency: 2400 }).connect(rockB.bus);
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
    }).connect(rockB.bus);
    this.glockB.maxPolyphony = 16;
    this.glockB.connect(rockB.reverb);
    this.padB = new t.PolySynth(t.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.5, decay: 0.3, sustain: 0.8, release: 1.4 },
      volume: DB.padB,
    }).connect(rockB.bus);
    this.arpB = new t.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.06, sustain: 0.15, release: 0.02 }, volume: DB.arpB }).connect(rockB.bus);
    const leadBVib = new t.Vibrato({ frequency: 6, depth: 0.05 }).connect(rockB.bus);
    leadBVib.connect(rockB.delay);
    this.leadB = new t.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.005, decay: 0.1, sustain: 0.5, release: 0.08 },
      volume: DB.leadB,
    }).connect(leadBVib);
    rockB.add(this.bassB, this.glockB, this.padB, this.arpB, this.leadB);

    // --- Pixel A: sonniger 8-Bit-Klang ---
    const chipA = rack('chip', 'A');
    this.cBassA = new t.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.002, decay: 0.1, sustain: 0.8, release: 0.04 }, volume: DB.cBassA }).connect(chipA.bus);
    const cLeadAVib = new t.Vibrato({ frequency: 5.5, depth: 0.06 }).connect(chipA.bus);
    cLeadAVib.connect(chipA.delay); // Echo wie auf alten Konsolen
    cLeadAVib.connect(chipA.reverb);
    this.cLeadA = new t.Synth({ oscillator: { type: 'pulse', width: 0.25 }, envelope: { attack: 0.003, decay: 0.1, sustain: 0.7, release: 0.08 }, volume: DB.cLeadA }).connect(cLeadAVib);
    this.cArpA = new t.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0.2, release: 0.02 }, volume: DB.cArpA }).connect(chipA.bus);
    this.cStabA = new t.PolySynth(t.Synth, { oscillator: { type: 'pulse', width: 0.125 }, envelope: { attack: 0.002, decay: 0.12, sustain: 0.25, release: 0.06 }, volume: DB.cStabA }).connect(chipA.bus);
    this.cStabA.maxPolyphony = 8;
    this.cPadA = new t.PolySynth(t.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.4, decay: 0.3, sustain: 0.8, release: 1.2 }, volume: DB.cPadA }).connect(chipA.bus);
    this.cPadA.connect(chipA.reverb);
    chipA.add(this.cBassA, this.cLeadA, this.cArpA, this.cStabA, this.cPadA);

    // --- Pixel B: Glitch-Nacht, verzerrt und verstimmt ---
    const chipB = rack('chip', 'B');
    const cBassBDist = new t.Distortion(0.5).connect(chipB.bus);
    this.cBassB = new t.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 4, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.002, decay: 0.15, sustain: 0.35, release: 0.05 },
      filterEnvelope: { attack: 0.002, decay: 0.12, sustain: 0.2, release: 0.08, baseFrequency: 110, octaves: 3.5 },
      volume: DB.cBassB,
    }).connect(cBassBDist);
    const cLeadBDist = new t.Distortion(0.25).connect(chipB.bus);
    cLeadBDist.connect(chipB.delay);
    const cLeadBVib = new t.Vibrato({ frequency: 7, depth: 0.12 }).connect(cLeadBDist);
    this.cLeadB = new t.Synth({ oscillator: { type: 'fatsquare', count: 2, spread: 28 }, envelope: { attack: 0.004, decay: 0.12, sustain: 0.6, release: 0.1 }, volume: DB.cLeadB }).connect(cLeadBVib);
    const cArpBFilter = new t.Filter({ type: 'lowpass', frequency: 3200, Q: 3 }).connect(chipB.bus);
    this.cArpB = new t.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.001, decay: 0.07, sustain: 0.1, release: 0.03 }, volume: DB.cArpB }).connect(cArpBFilter);
    const cStabBDist = new t.Distortion(0.4).connect(chipB.bus);
    this.cStabB = new t.PolySynth(t.Synth, { oscillator: { type: 'sawtooth' }, envelope: { attack: 0.002, decay: 0.15, sustain: 0.1, release: 0.08 }, volume: DB.cStabB }).connect(cStabBDist);
    this.cStabB.maxPolyphony = 8;
    const cPadBFilter = new t.Filter({ type: 'lowpass', frequency: 900 }).connect(chipB.bus);
    this.cPadB = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 2, spread: 40 }, envelope: { attack: 0.5, decay: 0.3, sustain: 0.8, release: 1.4 }, volume: DB.cPadB }).connect(cPadBFilter);
    chipB.add(this.cBassB, this.cLeadB, this.cArpB, this.cStabB, this.cPadB);

    // --- Uhrwerk A: Spieluhr bei Nacht ---
    const boxA = rack('box', 'A');
    // Riff: helles, kurzes Spieluhr-Glöckchen (läuft von Anfang an), Echo im punktierten Achtel
    this.xRiffA = new t.FMSynth({
      harmonicity: 3.01,
      modulationIndex: 3,
      envelope: { attack: 0.001, decay: 0.42, sustain: 0, release: 0.3 },
      modulationEnvelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.1 },
      volume: DB.xRiffA,
    }).connect(boxA.bus);
    this.xRiffA.connect(boxA.delay);
    // Hook: Spieluhr klingt lange nach …
    this.xLeadA = new t.PolySynth(t.FMSynth, {
      harmonicity: 3,
      modulationIndex: 2.4,
      envelope: { attack: 0.002, decay: 1.6, sustain: 0, release: 1.2 },
      modulationEnvelope: { attack: 0.002, decay: 0.35, sustain: 0, release: 0.2 },
      volume: DB.xLeadA,
    }).connect(boxA.bus);
    this.xLeadA.maxPolyphony = 10;
    this.xLeadA.connect(boxA.delay);
    this.xLeadA.connect(boxA.reverb);
    // … und ein gläserner, singender Lead trägt die Töne (Vibrato, leichtes Gleiten)
    const glassVib = new t.Vibrato({ frequency: 5.2, depth: 0.09 }).connect(boxA.bus);
    glassVib.connect(boxA.reverb);
    glassVib.connect(boxA.delay);
    const glassFilter = new t.Filter({ type: 'lowpass', frequency: 3200, Q: 1.5 }).connect(glassVib);
    this.xGlassA = new t.Synth({
      oscillator: { type: 'fatsquare', count: 2, spread: 14 },
      envelope: { attack: 0.03, decay: 0.2, sustain: 0.7, release: 0.35 },
      portamento: 0.03,
      volume: DB.xGlassA,
    }).connect(glassFilter);
    const xPadAFilter = new t.Filter({ type: 'lowpass', frequency: 1300 }).connect(boxA.bus);
    xPadAFilter.connect(boxA.reverb);
    this.xPadA = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 24 }, envelope: { attack: 0.3, decay: 0.4, sustain: 0.7, release: 1.2 }, volume: DB.xPadA }).connect(xPadAFilter);
    this.xPadA.maxPolyphony = 12;
    // Säge-Bass mit Filterhüllkurve: knackig, treibt
    const xBassADist = new t.Distortion(0.25).connect(boxA.bus);
    this.xBassA = new t.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 4, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.002, decay: 0.18, sustain: 0.35, release: 0.06 },
      filterEnvelope: { attack: 0.002, decay: 0.14, sustain: 0.2, release: 0.1, baseFrequency: 140, octaves: 3.2 },
      volume: DB.xBassA,
    }).connect(xBassADist);
    // Uhr: Holzblock-Ticken
    const xTickFilter = new t.Filter({ type: 'highpass', frequency: 700 }).connect(boxA.bus);
    this.xTick = new t.MembraneSynth({ pitchDecay: 0.006, octaves: 1.2, envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.02 }, volume: DB.xTick }).connect(xTickFilter);
    // Turmglocke
    this.xBell = new t.FMSynth({
      harmonicity: 1.41,
      modulationIndex: 7,
      envelope: { attack: 0.002, decay: 3.2, sustain: 0, release: 2 },
      modulationEnvelope: { attack: 0.002, decay: 1.4, sustain: 0, release: 1 },
      volume: DB.xBell,
    }).connect(boxA.bus);
    this.xBell.connect(boxA.reverb);
    boxA.add(this.xRiffA, this.xLeadA, this.xGlassA, this.xPadA, this.xBassA, this.xTick, this.xBell);

    // --- Uhrwerk B: Rost-Ruine im Abendlicht, alles leiert (Bandschwankung) ---
    const boxB = rack('box', 'B');
    const wow = new t.Vibrato({ frequency: 0.55, depth: 0.16 }).connect(boxB.bus);
    wow.connect(boxB.reverb);
    wow.connect(boxB.delay);
    this.xRiffB = new t.FMSynth({
      harmonicity: 5.2,
      modulationIndex: 1.4,
      envelope: { attack: 0.002, decay: 0.6, sustain: 0, release: 0.4 },
      modulationEnvelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.05 },
      volume: DB.xRiffB,
    }).connect(wow);
    this.xLeadB = new t.PolySynth(t.FMSynth, {
      harmonicity: 5.2,
      modulationIndex: 1.6,
      envelope: { attack: 0.003, decay: 1.1, sustain: 0, release: 0.9 },
      modulationEnvelope: { attack: 0.002, decay: 0.08, sustain: 0, release: 0.1 },
      volume: DB.xLeadB,
    }).connect(wow);
    this.xLeadB.maxPolyphony = 10;
    // Gehauchte Flöte: Sinus mit Atem-Vibrato
    const fluteVib = new t.Vibrato({ frequency: 4.4, depth: 0.12 }).connect(wow);
    this.xFluteB = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.08, decay: 0.2, sustain: 0.8, release: 0.5 }, portamento: 0.05, volume: DB.xFluteB }).connect(fluteVib);
    const xPadBFilter = new t.Filter({ type: 'lowpass', frequency: 1100 }).connect(boxB.bus);
    xPadBFilter.connect(boxB.reverb);
    const xPadBVib = new t.Vibrato({ frequency: 0.3, depth: 0.12 }).connect(xPadBFilter);
    this.xPadB = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 36 }, envelope: { attack: 0.6, decay: 0.5, sustain: 0.8, release: 2 }, volume: DB.xPadB }).connect(xPadBVib);
    this.xPadB.maxPolyphony = 12;
    const xBassBDist = new t.Distortion(0.15).connect(boxB.bus);
    this.xBassB = new t.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.006, decay: 0.4, sustain: 0.5, release: 0.2 }, volume: DB.xBassB }).connect(xBassBDist);
    this.xChime = new t.PolySynth(t.FMSynth, {
      harmonicity: 8,
      modulationIndex: 1.2,
      envelope: { attack: 0.001, decay: 2.2, sustain: 0, release: 1.5 },
      modulationEnvelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.2 },
      volume: DB.xChime,
    }).connect(boxB.bus);
    this.xChime.maxPolyphony = 6;
    this.xChime.connect(boxB.reverb);
    boxB.add(this.xRiffB, this.xLeadB, this.xFluteB, this.xPadB, this.xBassB, this.xChime);

    // --- Spielzeugzimmer A: sonniger Nachmittag ---
    const toyA = rack('toy', 'A');
    // Xylofon: holzig, kurz (FM mit Obertönen der 4. Harmonischen)
    this.yXyloA = new t.PolySynth(t.FMSynth, {
      harmonicity: 4,
      modulationIndex: 1.8,
      envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.2 },
      modulationEnvelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.05 },
      volume: DB.yXyloA,
    }).connect(toyA.bus);
    this.yXyloA.maxPolyphony = 12;
    this.yXyloA.connect(toyA.delay);
    // Spielzeugklavier: hell, leicht schief (Metallstäbe statt Saiten)
    this.yPianoA = new t.PolySynth(t.FMSynth, {
      harmonicity: 3.48,
      modulationIndex: 5,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.001, decay: 0.9, sustain: 0.05, release: 0.6 },
      modulationEnvelope: { attack: 0.001, decay: 0.18, sustain: 0, release: 0.1 },
      volume: DB.yPianoA,
    }).connect(toyA.bus);
    this.yPianoA.maxPolyphony = 16;
    this.yPianoA.connect(toyA.reverb);
    this.yPianoA.connect(toyA.delay);
    // Spielorgel: singt die Melodie eine Oktave tiefer mit (Pulswelle, flottes Vibrato)
    const yOrganVib = new t.Vibrato({ frequency: 6.5, depth: 0.07 }).connect(toyA.bus);
    yOrganVib.connect(toyA.reverb);
    const yOrganFilter = new t.Filter({ type: 'lowpass', frequency: 2600 }).connect(yOrganVib);
    this.yOrganA = new t.Synth({ oscillator: { type: 'pulse', width: 0.3 }, envelope: { attack: 0.02, decay: 0.15, sustain: 0.7, release: 0.2 }, portamento: 0.02, volume: DB.yOrganA }).connect(yOrganFilter);
    // Hüpf-Bass: Rechteck mit Gleiten (Oktavsprünge „hüpfen“)
    this.yBassA = new t.MonoSynth({
      oscillator: { type: 'square' },
      filter: { Q: 2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.002, decay: 0.16, sustain: 0.3, release: 0.05 },
      filterEnvelope: { attack: 0.002, decay: 0.12, sustain: 0.25, release: 0.08, baseFrequency: 180, octaves: 2.8 },
      portamento: 0.025,
      volume: DB.yBassA,
    }).connect(toyA.bus);
    const yPadAFilter = new t.Filter({ type: 'lowpass', frequency: 1600 }).connect(toyA.bus);
    yPadAFilter.connect(toyA.reverb);
    this.yPadA = new t.PolySynth(t.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.25, decay: 0.3, sustain: 0.8, release: 1 }, volume: DB.yPadA }).connect(yPadAFilter);
    this.yPadA.maxPolyphony = 20;
    // Sprungfeder: Sinus gleitet hoch
    this.yBoing = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.003, decay: 0.25, sustain: 0.2, release: 0.1 }, portamento: 0.09, volume: DB.yBoing }).connect(toyA.bus);
    toyA.add(this.yXyloA, this.yPianoA, this.yOrganA, this.yBassA, this.yPadA, this.yBoing);

    // --- Spielzeugzimmer B: Monster unterm Bett ---
    const toyB = rack('toy', 'B');
    // Knochen-Xylofon: hohl, eine Oktave tiefer
    this.yBoneB = new t.PolySynth(t.FMSynth, {
      harmonicity: 1.41,
      modulationIndex: 6,
      envelope: { attack: 0.001, decay: 0.45, sustain: 0, release: 0.3 },
      modulationEnvelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.05 },
      volume: DB.yBoneB,
    }).connect(toyB.bus);
    this.yBoneB.maxPolyphony = 12;
    this.yBoneB.connect(toyB.delay);
    // Theremin: Sinus, starkes Vibrato, langes Gleiten
    const thereVib = new t.Vibrato({ frequency: 6.2, depth: 0.28 }).connect(toyB.bus);
    thereVib.connect(toyB.reverb);
    thereVib.connect(toyB.delay);
    this.yThereB = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.06, decay: 0.2, sustain: 0.85, release: 0.4 }, portamento: 0.11, volume: DB.yThereB }).connect(thereVib);
    // Spieluhr, die leiert und schief klingt
    const yWow = new t.Vibrato({ frequency: 0.7, depth: 0.25 }).connect(toyB.bus);
    yWow.connect(toyB.reverb);
    this.yMusicB = new t.PolySynth(t.FMSynth, {
      harmonicity: 6.93,
      modulationIndex: 2.2,
      envelope: { attack: 0.001, decay: 1.2, sustain: 0, release: 0.9 },
      modulationEnvelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.2 },
      volume: DB.yMusicB,
    }).connect(yWow);
    this.yMusicB.maxPolyphony = 16;
    // Knurr-Bass
    const yBassBDist = new t.Distortion(0.55).connect(toyB.bus);
    this.yBassB = new t.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 6, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.004, decay: 0.3, sustain: 0.4, release: 0.12 },
      filterEnvelope: { attack: 0.01, decay: 0.25, sustain: 0.15, release: 0.1, baseFrequency: 90, octaves: 2.6 },
      volume: DB.yBassB,
    }).connect(yBassBDist);
    const yPadBFilter = new t.Filter({ type: 'lowpass', frequency: 800 }).connect(toyB.bus);
    yPadBFilter.connect(toyB.reverb);
    const yPadBVib = new t.Vibrato({ frequency: 0.25, depth: 0.15 }).connect(yPadBFilter);
    this.yPadB = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 40 }, envelope: { attack: 0.7, decay: 0.4, sustain: 0.8, release: 2 }, volume: DB.yPadB }).connect(yPadBVib);
    this.yPadB.maxPolyphony = 20;
    // Monster-Atem: gefiltertes Rauschen, schwillt an
    const breathFilter = new t.Filter({ type: 'bandpass', frequency: 420, Q: 3 }).connect(toyB.bus);
    breathFilter.connect(toyB.reverb);
    this.yBreath = new t.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.5, decay: 0.3, sustain: 0.4, release: 0.6 }, volume: DB.yBreath }).connect(breathFilter);
    // Knarrende Schranktür: Säge gleitet tief, schmal gefiltert
    const creakFilter = new t.Filter({ type: 'bandpass', frequency: 1300, Q: 7 }).connect(toyB.bus);
    creakFilter.connect(toyB.reverb);
    this.yCreak = new t.Synth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.05, decay: 0.3, sustain: 0.6, release: 0.2 }, portamento: 0.35, volume: DB.yCreak }).connect(creakFilter);
    toyB.add(this.yBoneB, this.yThereB, this.yMusicB, this.yBassB, this.yPadB, this.yBreath, this.yCreak);

    // --- Kipp-Wüste A: Hitze, Wind, Karawane ---
    const desertA = rack('desert', 'A');
    // Laute: gezupft, metallisch-holzig (FM, Modulation klingt schnell ab)
    this.wOudA = new t.PolySynth(t.FMSynth, {
      harmonicity: 2,
      modulationIndex: 9,
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.25 },
      modulationEnvelope: { attack: 0.001, decay: 0.09, sustain: 0, release: 0.05 },
      volume: DB.wOudA,
    }).connect(desertA.bus);
    this.wOudA.maxPolyphony = 12;
    this.wOudA.connect(desertA.delay);
    // Handtrommel: tiefes Doum (Fell) und helles Tek (Rand)
    this.wDoum = new t.MembraneSynth({ pitchDecay: 0.03, octaves: 2.2, envelope: { attack: 0.001, decay: 0.28, sustain: 0, release: 0.1 }, volume: DB.wDoum }).connect(desertA.bus);
    const tekFilter = new t.Filter({ type: 'bandpass', frequency: 2600, Q: 1.6 }).connect(desertA.bus);
    this.wTek = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0 }, volume: DB.wTek }).connect(tekFilter);
    // Rohrflöte (wie eine Duduk): warmes Rohrblatt, langsames Vibrato, gleitet zwischen Tönen
    const neyVib = new t.Vibrato({ frequency: 5.2, depth: 0.09 }).connect(desertA.bus);
    neyVib.connect(desertA.reverb);
    neyVib.connect(desertA.delay);
    const neyFilter = new t.Filter({ type: 'lowpass', frequency: 1900, Q: 1.2 }).connect(neyVib);
    this.wNeyA = new t.Synth({ oscillator: { type: 'fatsawtooth', count: 2, spread: 12 }, envelope: { attack: 0.07, decay: 0.2, sustain: 0.8, release: 0.3 }, portamento: 0.06, volume: DB.wNeyA }).connect(neyFilter);
    this.wBassA = new t.MonoSynth({
      oscillator: { type: 'triangle' },
      filter: { Q: 1.5, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.22, sustain: 0.4, release: 0.08 },
      filterEnvelope: { attack: 0.002, decay: 0.15, sustain: 0.3, release: 0.08, baseFrequency: 160, octaves: 2.4 },
      volume: DB.wBassA,
    }).connect(desertA.bus);
    // Bordun: tiefer, flirrender Teppich wie Hitze über dem Sand
    const wPadAFilter = new t.Filter({ type: 'lowpass', frequency: 1100 }).connect(desertA.bus);
    wPadAFilter.connect(desertA.reverb);
    const wPadAVib = new t.Vibrato({ frequency: 0.4, depth: 0.08 }).connect(wPadAFilter);
    this.wPadA = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 20 }, envelope: { attack: 0.4, decay: 0.3, sustain: 0.8, release: 1.4 }, volume: DB.wPadA }).connect(wPadAVib);
    this.wPadA.maxPolyphony = 20;
    desertA.add(this.wOudA, this.wDoum, this.wTek, this.wNeyA, this.wBassA, this.wPadA);

    // --- Kipp-Wüste B: unter Wasser – alles weich und dumpf ---
    const desertB = rack('desert', 'B');
    const underB = new t.Filter({ type: 'lowpass', frequency: 2400, Q: 0.8 }).connect(desertB.bus);
    underB.connect(desertB.reverb);
    this.wBellB = new t.PolySynth(t.FMSynth, {
      harmonicity: 3.01,
      modulationIndex: 2.4,
      envelope: { attack: 0.002, decay: 1.1, sustain: 0, release: 0.8 },
      modulationEnvelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.2 },
      volume: DB.wBellB,
    }).connect(underB);
    this.wBellB.maxPolyphony = 16;
    this.wBellB.connect(desertB.delay);
    // Luftblase: kurzer Sinus, der nach oben gleitet („blubb“)
    this.wBubble = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.002, decay: 0.07, sustain: 0.1, release: 0.04 }, portamento: 0.035, volume: DB.wBubble }).connect(underB);
    // Walgesang: Sinus mit Dreieck-Anteil, sehr langes Gleiten, langsames Vibrato
    const whaleVib = new t.Vibrato({ frequency: 3.2, depth: 0.18 }).connect(underB);
    whaleVib.connect(desertB.delay);
    this.wWhaleB = new t.Synth({ oscillator: { type: 'fattriangle', count: 2, spread: 10 }, envelope: { attack: 0.12, decay: 0.3, sustain: 0.85, release: 0.6 }, portamento: 0.16, volume: DB.wWhaleB }).connect(whaleVib);
    this.wCall = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.25, decay: 0.4, sustain: 0.7, release: 0.9 }, portamento: 0.6, volume: DB.wCall }).connect(whaleVib);
    this.wBassB = new t.Synth({ oscillator: { type: 'sine' }, envelope: { attack: 0.01, decay: 0.4, sustain: 0.5, release: 0.25 }, volume: DB.wBassB }).connect(desertB.bus);
    const wPadBFilter = new t.Filter({ type: 'lowpass', frequency: 700 }).connect(desertB.bus);
    wPadBFilter.connect(desertB.reverb);
    const wPadBVib = new t.Vibrato({ frequency: 0.2, depth: 0.2 }).connect(wPadBFilter);
    this.wPadB = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 36 }, envelope: { attack: 0.8, decay: 0.4, sustain: 0.8, release: 2.2 }, volume: DB.wPadB }).connect(wPadBVib);
    this.wPadB.maxPolyphony = 20;
    desertB.add(this.wBellB, this.wBubble, this.wWhaleB, this.wCall, this.wBassB, this.wPadB);

    // --- Dschungel-Tempel A: Holz und Atem ---
    const jungleA = rack('jungle', 'A');
    // Marimba: runder Holzton, der vierte Oberton klingt nur beim Anschlag mit
    this.jMarA = new t.PolySynth(t.FMSynth, {
      harmonicity: 4,
      modulationIndex: 1.6,
      envelope: { attack: 0.001, decay: 0.32, sustain: 0, release: 0.2 },
      modulationEnvelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.05 },
      volume: DB.jMarA,
    }).connect(jungleA.bus);
    this.jMarA.maxPolyphony = 16;
    this.jMarA.connect(jungleA.delay);
    this.jLog = new t.MembraneSynth({ pitchDecay: 0.012, octaves: 1.4, envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.08 }, volume: DB.jLog }).connect(jungleA.bus);
    this.jLog.connect(jungleA.reverb);
    const shakeFilter = new t.Filter({ type: 'highpass', frequency: 5200 }).connect(jungleA.bus);
    this.jShake = new t.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.012, decay: 0.045, sustain: 0 }, volume: DB.jShake }).connect(shakeFilter);
    // Panflöte: weicher Ton mit Vibrato, viel Raum
    const panVib = new t.Vibrato({ frequency: 5.6, depth: 0.07 }).connect(jungleA.bus);
    panVib.connect(jungleA.reverb);
    panVib.connect(jungleA.delay);
    this.jFluteA = new t.Synth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.035, decay: 0.15, sustain: 0.8, release: 0.2 }, portamento: 0.02, volume: DB.jFluteA }).connect(panVib);
    this.jBassA = new t.MonoSynth({
      oscillator: { type: 'triangle' },
      filter: { Q: 1.5, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.2, sustain: 0.4, release: 0.08 },
      filterEnvelope: { attack: 0.002, decay: 0.12, sustain: 0.3, release: 0.08, baseFrequency: 170, octaves: 2.6 },
      volume: DB.jBassA,
    }).connect(jungleA.bus);
    const jPadFilter = new t.Filter({ type: 'lowpass', frequency: 1300 }).connect(jungleA.bus);
    jPadFilter.connect(jungleA.reverb);
    this.jPadA = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 2, spread: 18 }, envelope: { attack: 0.3, decay: 0.3, sustain: 0.8, release: 1 }, volume: DB.jPadA }).connect(jPadFilter);
    this.jPadA.maxPolyphony = 20;
    jungleA.add(this.jMarA, this.jLog, this.jShake, this.jFluteA, this.jBassA, this.jPadA);

    // --- Dschungel-Tempel B: Gold, Hall, Bedrohung ---
    const jungleB = rack('jungle', 'B');
    this.jHarpB = new t.PolySynth(t.FMSynth, {
      harmonicity: 2,
      modulationIndex: 3,
      envelope: { attack: 0.001, decay: 0.7, sustain: 0, release: 0.5 },
      modulationEnvelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.1 },
      volume: DB.jHarpB,
    }).connect(jungleB.bus);
    this.jHarpB.maxPolyphony = 20;
    this.jHarpB.connect(jungleB.delay);
    this.jHarpB.connect(jungleB.reverb);
    this.jTimp = new t.MembraneSynth({ pitchDecay: 0.025, octaves: 1.8, envelope: { attack: 0.001, decay: 0.5, sustain: 0, release: 0.25 }, volume: DB.jTimp }).connect(jungleB.bus);
    this.jTimp.connect(jungleB.reverb);
    this.jCoin = new t.FMSynth({ harmonicity: 5.4, modulationIndex: 6, envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.08 }, modulationEnvelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.05 }, volume: DB.jCoin }).connect(jungleB.bus);
    this.jCoin.connect(jungleB.delay);
    // Tiefes Horn: Sägezahn durch dunklen Filter
    const hornFilter = new t.Filter({ type: 'lowpass', frequency: 1500, Q: 0.9 }).connect(jungleB.bus);
    hornFilter.connect(jungleB.reverb);
    this.jHornB = new t.Synth({ oscillator: { type: 'fatsawtooth', count: 3, spread: 16 }, envelope: { attack: 0.05, decay: 0.2, sustain: 0.8, release: 0.25 }, volume: DB.jHornB }).connect(hornFilter);
    this.jBassB = new t.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.004, decay: 0.3, sustain: 0.45, release: 0.12 },
      filterEnvelope: { attack: 0.004, decay: 0.2, sustain: 0.25, release: 0.1, baseFrequency: 110, octaves: 2.6 },
      volume: DB.jBassB,
    }).connect(jungleB.bus);
    // Chor „Ooh“: schmales Formant-Band
    const choirFilter = new t.Filter({ type: 'bandpass', frequency: 620, Q: 0.8 }).connect(jungleB.bus);
    choirFilter.connect(jungleB.reverb);
    this.jChoirB = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 30 }, envelope: { attack: 0.35, decay: 0.3, sustain: 0.85, release: 1.4 }, volume: DB.jChoirB }).connect(choirFilter);
    this.jChoirB.maxPolyphony = 20;
    jungleB.add(this.jHarpB, this.jTimp, this.jCoin, this.jHornB, this.jBassB, this.jChoirB);

    // --- Nexus A: Mystisches Orchester – Frauenchor, Harfe/Celesta, Streicher, Horn, tiefes Blech ---
    const nexA = rack('nexus', 'A');
    const nChoirAF = new t.Filter({ type: 'bandpass', frequency: 980, Q: 0.6 }).connect(nexA.bus);
    nChoirAF.connect(nexA.reverb);
    this.nChoirA = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 2, spread: 26 }, envelope: { attack: 0.12, decay: 0.3, sustain: 0.8, release: 0.45 }, volume: DB.nChoirA }).connect(nChoirAF);
    this.nChoirA.maxPolyphony = 28;
    this.nHarpA = new t.PolySynth(t.Synth, { oscillator: { type: 'custom', partials: [1, 0.22, 0, 0.16, 0, 0, 0.05] }, envelope: { attack: 0.002, decay: 0.55, sustain: 0, release: 0.2 }, volume: DB.nHarpA }).connect(nexA.bus);
    this.nHarpA.maxPolyphony = 16;
    this.nHarpA.connect(nexA.delay);
    this.nHarpA.connect(nexA.reverb);
    const strFilter = new t.Filter({ type: 'lowpass', frequency: 1900, Q: 0.4 }).connect(nexA.bus);
    strFilter.connect(nexA.reverb);
    this.nStrA = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 2, spread: 18 }, envelope: { attack: 0.012, decay: 0.12, sustain: 0.2, release: 0.1 }, volume: DB.nStrA }).connect(strFilter);
    this.nStrA.maxPolyphony = 16;
    const nLeadFilter = new t.Filter({ type: 'lowpass', frequency: 1900, Q: 0.6 }).connect(nexA.bus);
    nLeadFilter.connect(nexA.delay);
    nLeadFilter.connect(nexA.reverb);
    this.nLeadA = new t.Synth({ oscillator: { type: 'fatsawtooth', count: 3, spread: 16 }, envelope: { attack: 0.035, decay: 0.2, sustain: 0.85, release: 0.25 }, portamento: 0.03, volume: DB.nLeadA }).connect(nLeadFilter);
    const brassFilter = new t.Filter({ type: 'lowpass', frequency: 780, Q: 0.8 }).connect(nexA.bus);
    brassFilter.connect(nexA.reverb);
    this.nBrassA = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 2, spread: 16 }, envelope: { attack: 0.05, decay: 0.5, sustain: 0.6, release: 0.6 }, volume: DB.nBrassA }).connect(brassFilter);
    this.nBrassA.maxPolyphony = 24;
    this.nTaikoA = new t.MembraneSynth({ pitchDecay: 0.03, octaves: 2.2, envelope: { attack: 0.001, decay: 0.38, sustain: 0, release: 0.2 }, volume: DB.nTaikoA }).connect(nexA.bus);
    this.nTaikoA.connect(nexA.reverb);
    this.nBassA = new t.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.006, decay: 0.18, sustain: 0.45, release: 0.09 },
      filterEnvelope: { attack: 0.006, decay: 0.14, sustain: 0.3, release: 0.08, baseFrequency: 130, octaves: 2.2 },
      volume: DB.nBassA,
    }).connect(nexA.bus);
    nexA.add(this.nChoirA, this.nHarpA, this.nStrA, this.nLeadA, this.nBrassA, this.nTaikoA, this.nBassA);

    // --- Nexus B: Kathedrale im Untergang – Pfeifenorgel, Chor, Glocke, Riesentrommeln ---
    const nexB = rack('nexus', 'B');
    // Orgelregister als feste Obertöne: 8', 4', 2 2/3', 2' – eine Stimme je Taste
    this.nOrgB = new t.PolySynth(t.Synth, { oscillator: { type: 'custom', partials: [1, 0.8, 0.45, 0.6, 0, 0.3, 0, 0.35] }, envelope: { attack: 0.006, decay: 0.05, sustain: 0.9, release: 0.09 }, volume: DB.nOrgB }).connect(nexB.bus);
    this.nOrgB.maxPolyphony = 28;
    this.nOrgB.connect(nexB.reverb);
    const nChoirFilter = new t.Filter({ type: 'bandpass', frequency: 760, Q: 0.7 }).connect(nexB.bus);
    nChoirFilter.connect(nexB.reverb);
    this.nChoirB = new t.PolySynth(t.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 32 }, envelope: { attack: 0.04, decay: 0.2, sustain: 0.75, release: 0.35 }, volume: DB.nChoirB }).connect(nChoirFilter);
    this.nChoirB.maxPolyphony = 20;
    const nHornFilter = new t.Filter({ type: 'lowpass', frequency: 2300, Q: 0.9 }).connect(nexB.bus);
    nHornFilter.connect(nexB.reverb);
    this.nHornB = new t.Synth({ oscillator: { type: 'fatsawtooth', count: 3, spread: 18 }, envelope: { attack: 0.025, decay: 0.2, sustain: 0.85, release: 0.2 }, volume: DB.nHornB }).connect(nHornFilter);
    this.nBellB = new t.FMSynth({ harmonicity: 2.76, modulationIndex: 7, envelope: { attack: 0.001, decay: 2.2, sustain: 0, release: 1 }, modulationEnvelope: { attack: 0.001, decay: 1.2, sustain: 0, release: 0.5 }, volume: DB.nBellB }).connect(nexB.bus);
    this.nBellB.connect(nexB.reverb);
    this.nTaikoB = new t.MembraneSynth({ pitchDecay: 0.04, octaves: 2.4, envelope: { attack: 0.001, decay: 0.6, sustain: 0, release: 0.3 }, volume: DB.nTaikoB }).connect(nexB.bus);
    this.nTaikoB.connect(nexB.reverb);
    this.nBassB = new t.MonoSynth({
      oscillator: { type: 'fatsawtooth', count: 2, spread: 14 },
      filter: { Q: 2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.003, decay: 0.3, sustain: 0.5, release: 0.1 },
      filterEnvelope: { attack: 0.003, decay: 0.2, sustain: 0.3, release: 0.1, baseFrequency: 120, octaves: 2.8 },
      volume: DB.nBassB,
    }).connect(nexB.bus);
    nexB.add(this.nOrgB, this.nChoirB, this.nHornB, this.nBellB, this.nTaikoB, this.nBassB);

  }

  /** Musik-Zeit in Sekunden seit Run-Start, null wenn sie nicht läuft. */
  time(): number | null {
    // Hörbare Position, damit Hindernisse auf dem gehörten Beat landen
    return this.playing && !this.waiting && this.running() ? this.Tone.immediate() - this.startTime : null;
  }

  private running(): boolean {
    return this.Tone.getContext().state === 'running';
  }

  /** offset: Startposition in Sekunden (falls der Run schon läuft; negativ = erst später). at: genaue Audio-Zeit des ersten Schlags. */
  start(dim: 'A' | 'B', offset = 0, at?: number): void {
    this.level = -1;
    this.wasBreak = false;
    this.combo = 1;
    this.dimNow = dim;
    if (!this.awake) this.out.connect(this.destination);
    this.awake = true;
    const now = this.Tone.immediate();
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setValueAtTime(this.openFreq, now);
    this.lift.gain.cancelScheduledValues(now);
    this.lift.gain.setValueAtTime(1, now);
    this.setGains(now);
    this.armGains();
    this.playing = true;
    this.pausedAt = null;
    this.align(offset, at);
    for (const r of this.racks.values()) {
      r.A.reset();
      r.B.reset();
    }
    this.style = '';
    this.useStyle(this.songAt(this.nextIndex).style ?? 'rock', now);
    // Eigener Taktgeber statt Tone.Transport: plant Noten direkt auf der Audio-Uhr
    // (wie die Soundeffekte) – robust auf iOS.
    this.timer ??= setInterval(this.pump, 25);
    this.pump();
  }

  /** Song, der an diesem Sechzehntel läuft. */
  private songAt(idx: number): SongDef {
    const sel = this.songFor?.(arrangementAt(Math.floor(idx / 16), 1).round);
    return (sel && this.songs.get(sel.id)) || this.song;
  }

  /** Nur Instrumente dieses Stils in der aktuellen Dimension spielen lassen. */
  private useStyle(style: string, now: number): void {
    const changed = style !== this.style;
    this.style = style;
    for (const [id, r] of this.racks) {
      for (const d of ['A', 'B'] as const) {
        if (id === style && d === this.dimNow) r[d].open(now);
        else r[d].close(now, changed ? 4 : 1.6);
      }
    }
  }

  /**
   * iOS übernimmt Pegel aus dem gesperrten oder gerade erst startenden Zustand nicht zuverlässig (Song bleibt stumm,
   * bis man die Dimension wechselt). Darum nach dem Anlaufen mehrmals denselben Weg gehen wie beim Wechsel.
   */
  private armGains(): void {
    this.gainChecks.length = 0;
    this.gainChecks.push(0, 0.25, 0.7, 1.5);
  }

  private setGains(now: number): void {
    this.fadeTo(this.busA.gain, this.dimNow === 'A' ? 1 : 0, now, 0.02);
    this.fadeTo(this.busB.gain, this.dimNow === 'B' ? 1 : 0, now, 0.02);
    this.fadeTo(this.out.gain, 1, now, 0.02);
  }

  private fadeTo(p: ToneNS.Param<'gain'>, v: number, now: number, fade: number): void {
    // Nicht p.value: das läse den Wert um lookAhead in der Zukunft und spränge mitten in einer Blende
    const from = p.getValueAtTime(now) as number;
    p.cancelScheduledValues(now);
    p.setValueAtTime(from, now);
    p.linearRampToValueAtTime(v, now + Math.max(0.005, fade));
  }

  /** Songposition offset (s) auf die aktuelle Audio-Uhr legen. */
  private align(offset: number, at?: number): void {
    this.waiting = !this.running();
    const now = this.Tone.immediate();
    this.gainBase = now;
    this.startTime = at ?? now + 0.03 - offset;
    this.nextIndex = Math.max(0, Math.ceil((offset - 0.03) / this.stepDur));
    this.nextTime = this.startTime + this.nextIndex * this.stepDur;
  }

  /** Noten bis 0,2 s in die Zukunft einplanen. */
  private readonly pump = (): void => {
    if (!this.running()) {
      this.waiting = true;
      return;
    }
    const now = this.Tone.immediate();
    if (!this.playing) {
      if (now > this.sleepAt) this.sleep(now);
      return;
    }
    // Audio-Uhr läuft erst jetzt: an der aktuellen Spielzeit einsetzen
    if (this.waiting) {
      this.align(this.syncSource?.() ?? now - this.startTime);
      this.gainBase = now;
    }
    if (this.gainChecks.length && now >= this.gainBase + this.gainChecks[0]) {
      this.gainChecks.shift();
      this.setGains(now);
    }
    for (const r of this.racks.values()) {
      r.A.update(now);
      r.B.update(now);
    }
    // Zu weit hinterher (z. B. nach Pause): Lücke überspringen statt nachzuholen
    if (this.nextTime < now - 0.1) {
      const skip = Math.ceil((now - this.nextTime) / this.stepDur);
      this.nextIndex += skip;
      this.nextTime += skip * this.stepDur;
    }
    while (this.playing && this.nextTime < now + (this.wasBreak ? TUNING.music.aheadBreak : TUNING.music.ahead)) {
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
    this.filter.frequency.exponentialRampTo(180, fade, now);
    this.fadeTo(this.out.gain, 0, now, fade);
    this.gainChecks.length = 0;
    this.sleepAt = now + fade + 0.3;
  }

  /** Nach dem Ausblenden alles ausstecken – im Menü kostet die Musik dann nichts mehr. */
  private sleep(now: number): void {
    for (const r of this.racks.values()) {
      for (const k of [r.A, r.B]) {
        k.close(now, 0);
        k.update(now + 1);
      }
    }
    this.out.disconnect(this.destination);
    this.awake = false;
    this.pause();
  }

  /** App im Hintergrund: Taktgeber ruht (Audio-Uhr steht ohnehin). */
  pause(): void {
    if (this.playing && this.timer) {
      const now = this.Tone.immediate();
      this.pausedAt = now - this.startTime;
      // Schon geplante Noten sollen beim Aufwecken nicht kurz aufblitzen; resume() öffnet wieder
      this.out.gain.cancelScheduledValues(now);
      this.out.gain.setValueAtTime(0, now);
    }
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  resume(): void {
    if (!this.awake) return;
    if (this.playing) {
      this.armGains();
      // Die Audio-Uhr kann schon seit dem Antippen (Countdown) laufen: genau an der Pausenstelle weitermachen
      if (!this.timer && this.pausedAt !== null) this.align(this.pausedAt);
      this.pausedAt = null;
    }
    this.timer ??= setInterval(this.pump, 25);
  }

  /** Umblenden auf die andere Version – gleiche Stelle im Song. */
  setDimension(dim: 'A' | 'B', fade: number = TUNING.dimension.musicCrossfade): void {
    this.dimNow = dim;
    const now = this.Tone.immediate();
    if (this.playing) this.useStyle(this.style, now);
    this.fadeTo(this.busA.gain, dim === 'A' ? 1 : 0, now, fade);
    this.fadeTo(this.busB.gain, dim === 'B' ? 1 : 0, now, fade);
  }

  /** Boost an: Drop mit Becken, Offbeat-Bass, Stichen, doppelten Hats. */
  setBoost(on: boolean): void {
    if (on === this.boosting) return;
    this.boosting = on;
    // Einschlag mit dem nächsten freien Sechzehntel (der Soundeffekt knallt sofort)
    if (on) this.dropHit = true;
  }

  /** danger 0..1: Kollaps nah → etwas dumpfer, Herzschlag-Kick. */
  setDanger(k: number): void {
    const d = Math.max(0, Math.min(1, k));
    if (Math.abs(d - this.danger) < 0.02) return;
    this.danger = d;
    const f = this.openFreq * Math.pow(TUNING.music.dangerFreq / this.openFreq, d);
    this.dangerFilter.frequency.rampTo(f, 0.3, this.Tone.immediate());
  }

  setCombo(combo: number): void {
    this.combo = combo;
  }

  /** Boss zerbirst: großer Einschlag auf dem nächsten Sechzehntel. */
  impact(): void {
    this.dropHit = true;
  }

  /** Crash oder Riss: Musik kurz dumpf, dann bis seconds wieder auf. */
  dip(seconds = 1.4, freq: number = TUNING.music.crashFreq): void {
    const now = this.Tone.immediate();
    const f = this.filter.frequency;
    const down = Math.min(TUNING.music.dipTime, seconds / 2);
    f.exponentialRampTo(freq, down, now);
    f.exponentialRampToValueAtTime(this.openFreq, now + seconds);
  }

  /** Song-Teil in Tonart vorbereiten (einmal pro Kombination, danach aus dem Speicher). verse: Strophe statt Refrain. */
  private part(song: SongDef, index: number, key: number, verse = false): PreparedPart {
    const id = `${song.id}:${index}:${key}:${verse ? 1 : 0}`;
    let p = this.prepared.get(id);
    if (p) return p;
    const full = song.parts[index % song.parts.length];
    const v = verse ? full.verse : undefined;
    const src: SongPart = v ? { ...full, chords: v.chords, roots: v.roots, leads: [v.lead] } : full;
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
      bassUp: roots.map((r) => ({ R: transpose(r, 12), O: transpose(r, 24), F: transpose(r, 19) })),
    };
    this.prepared.set(id, p);
    return p;
  }

  /** Ein Sechzehntel: alle Instrumente beider Versionen, arrangiert nach Abschnitt im Run. */
  private step(time: number, idx: number): void {
    const step = idx % 16;
    const bar = Math.floor(idx / 16);
    const arr = arrangementAt(bar, this.combo);
    const sel = this.songFor?.(arr.round);
    const song = (sel && this.songs.get(sel.id)) || this.song;
    const style = song.style ?? 'rock';
    if (style !== this.style) this.useStyle(style, this.Tone.immediate());
    const partIdx = sel ? partForRound(sel.visit) : arr.part;
    // Bosskampf: eigener Spannungsbogen statt der üblichen Stufen
    const beatSrc = song.parts[partIdx % song.parts.length];
    const nx = style === 'nexus' ? nexusAt(bar, beatSrc.kick, beatSrc.snare, sel?.boss ?? 0) : null;
    if (nx) {
      arr.level = nx.level;
      arr.key += nx.lift;
      arr.riser = nx.riser;
      arr.crash = nx.crash;
    }
    const P = this.part(song, partIdx, arr.key);
    const src = P.src;
    const kicks = nx ? nx.kick : src.kick;
    const snares = nx ? nx.snare : src.snare;
    const cb = arr.chordBar;
    const B = this.boosting;
    const brk = arr.breakdown && !B;
    const bar16 = 16 * this.stepDur;

    // Einstieg mitten im Takt (Ton kam später): nicht bis zur nächsten Eins fast ohne Instrumente warten
    if (this.level < 0 && step > 0) this.level = arr.level;
    if (step === 0) {
      const rising = arr.level > this.level;
      this.level = arr.level;
      // Becken: neuer Abschnitt, Höhepunkt, Hochschalten
      if (!this.dropHit && (arr.crash || (!nx && ((cb === 0 && this.level >= 3 && !brk) || (rising && this.level >= 3))))) this.crashCym.triggerAttackRelease('2n', time, 0.85);
      // Portal-Pause: Filter langsam zu; danach wieder auf
      if (brk && !this.wasBreak) {
        this.filter.frequency.exponentialRampTo(TUNING.music.breakFreq, bar16, time);
      }
      if (brk !== this.wasBreak) this.lift.gain.linearRampTo(brk ? (TUNING.music.breakLift[style] ?? 1) : 1, brk ? this.stepDur : 0.02, time);
      if (arr.riser) {
        this.riserFilter.frequency.cancelScheduledValues(time);
        this.riserFilter.frequency.setValueAtTime(500, time);
        this.riserFilter.frequency.exponentialRampToValueAtTime(9000, time + bar16 * 0.98);
        this.riserNoise.triggerAttackRelease(bar16 * (nx ? 0.84 : 0.98), time, 0.9);
        // Ab der aktuellen Stelle öffnen: im Riss läuft schon die Fahrt aus dip()
        if (brk) this.filter.frequency.exponentialRampTo(this.openFreq, bar16, time);
      }
      this.wasBreak = brk;
    }
    // Boost gezündet: Becken auf dem nächsten Sechzehntel
    if (this.dropHit) this.crashCym.triggerAttackRelease('1n', time, 1);
    this.dropHit = false;
    // Boost: volle Stufe. Gefahr nimmt keine Instrumente weg – das klang wie ein Lautstärke-Fehler (Filter und Herzschlag genügen)
    const L = B ? 4 : this.level;
    const chord = P.chords[cb];
    const bass = P.bassNotes[cb];
    const lastBar = cb === 7;
    const drive = src.drive === true && L >= 4 && !brk;

    // --- Schlagzeug ---
    const kickHere = brk ? arr.riser && step % 4 === 0 : (kicks.includes(step) && !(nx && arr.riser && step >= 14)) || (B && step % 4 === 0);
    if (kickHere) {
      this.kick.triggerAttackRelease('F1', '8n', time, step === 0 ? 1 : nx?.stage === 5 ? 0.7 : 0.92);
      // Sidechain: Synths ducken auf jedem Kick
      this.duck.gain.cancelScheduledValues(time);
      // Finale im Nexus: viele Schläge – kaum ducken, sonst verschwinden Chor und Thema
      this.duck.gain.setValueAtTime(nx?.stage === 5 ? 0.72 : B ? 0.25 : 0.42, time);
      this.duck.gain.linearRampToValueAtTime(1, time + 0.19);
    }
    // Herzschlag: Doppel-Kick, wenn der Kollaps nah ist
    if (!B && !brk && this.danger > 0.4 && step % 8 === 3 && !kicks.includes(step)) this.kick.triggerAttackRelease('F1', '16n', time, 0.6);
    if (B) {
      // Drop: Offbeat-Bass, Stiche auf 1 und der „und“ der 2
      if (step % 4 === 2) this.dropBass.triggerAttackRelease(step % 8 === 6 ? bass.O : bass.R, '16n', time, 0.95);
      if (step === 0 || step === 6 || step === 10) this.dropStab.triggerAttackRelease(P.chordsUp[cb], step === 0 ? '8n' : '16n', time, 0.75);
    }
    const offOpen = B || drive;
    if (offOpen && step % 4 === 2) this.openHat.triggerAttackRelease('16n', time, 0.5);
    if (L >= (nx ? 2 : 1) && !brk) {
      if (step % 4 === 2) this.hat.triggerAttackRelease('32n', time, 0.9);
      if (L >= 4 && step % 2 === 1) this.hat.triggerAttackRelease('32n', time, 0.45);
      if (drive && step % 4 === 0) this.hat.triggerAttackRelease('32n', time, 0.35);
      if (L >= 3 && step === 14 && !offOpen) this.openHat.triggerAttackRelease('8n', time, 0.6);
    }
    if (arr.riser) {
      // Snare-Wirbel, der zum Höhepunkt hin anschwillt
      if (!nx || step < 14) this.snare.triggerAttackRelease('16n', time, 0.25 + (step / 15) * 0.75);
    } else if (nx && !brk && nx.ghost.includes(step)) {
      this.snare.triggerAttackRelease('16n', time, nx.stage === 3 ? 0.6 : 0.32);
    } else if (L >= 2 && !brk) {
      if (snares.includes(step)) {
        this.snare.triggerAttackRelease('8n', time, 1);
        this.snareBody.triggerAttackRelease('G2', '16n', time, 0.8);
      } else if (lastBar && step >= 13 && !(nx && nx.stage < 4)) {
        // Fill im letzten Takt der Akkordfolge
        this.snare.triggerAttackRelease('16n', time, 0.5 + (step - 12) * 0.15);
      }
    }

    if (song.style === 'box') {
      const verse = src.verse !== undefined && arr.phase !== 'drop';
      this.stepBox(time, step, verse ? this.part(song, partIdx, arr.key, true) : P, arr.lead, L, brk, cb, verse, bar, arr.riser);
      return;
    }
    if (song.style === 'toy') {
      const verse = src.verse !== undefined && arr.phase !== 'drop';
      this.stepToy(time, step, verse ? this.part(song, partIdx, arr.key, true) : P, arr.lead, L, brk, cb, verse, bar, arr.riser);
      return;
    }
    if (song.style === 'desert') {
      const verse = src.verse !== undefined && arr.phase !== 'drop';
      this.stepDesert(time, step, verse ? this.part(song, partIdx, arr.key, true) : P, arr.lead, L, brk, cb, verse, bar, arr.riser);
      return;
    }
    if (song.style === 'nexus') {
      // Das Thema gehört dem Kampf – ab Phase 2 also schon vom ersten Drittel an
      const verse = src.verse !== undefined && (nx?.stage ?? 0) < 4;
      arr.lead = Math.floor(bar / 8) % 2;
      this.stepNexus(time, step, verse ? this.part(song, partIdx, arr.key, true) : P, arr.lead, nx!, L, brk, cb, verse, bar);
      return;
    }
    if (song.style === 'jungle') {
      const verse = src.verse !== undefined && arr.phase !== 'drop';
      this.stepJungle(time, step, verse ? this.part(song, partIdx, arr.key, true) : P, arr.lead, L, brk, cb, verse, bar, arr.riser);
      return;
    }
    if (song.style === 'chip') {
      const verse = src.verse !== undefined && arr.phase !== 'drop';
      this.stepChip(time, step, verse ? this.part(song, partIdx, arr.key, true) : P, arr.lead, L, brk, cb, verse);
      return;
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
      // Pause vor dem Riss: liegende Orgel statt Stabs, sonst bleibt auf Handy-Lautsprechern fast nichts übrig
      if (brk && step % 8 === 0) this.organA.triggerAttackRelease(P.chordsUp[cb], '2n', time, step === 0 ? 0.6 : 0.45);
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

  /**
   * Uhrwerk-Stadt: Spieluhr-Ostinato von Anfang an (das „aufgezogene Uhrwerk“), Hook darüber.
   * A tickt; B steht still (Windspiel statt Ticken), alles eine Oktave tiefer und leiernd.
   */
  private stepBox(time: number, step: number, P: PreparedPart, lead: number, L: number, brk: boolean, cb: number, verse: boolean, bar: number, riser: boolean): void {
    const up = P.chordsUp[cb];
    const src = P.src;
    const tones = [up[0], up[1], up[2], up[3] ?? up[0], P.chordsUp2[cb][0]];

    // --- Uhr: Tack auf den Offbeats, im Höhepunkt Sechzehntel; vor dem Höhepunkt zieht jemand die Uhr auf ---
    if (riser) {
      this.xTick.triggerAttackRelease(transpose('C5', Math.floor(step / 2)), '32n', time, 0.4 + step * 0.04);
    } else if (!brk && L >= 1 && (step % 4 === 2 || (L >= 4 && step % 2 === 1))) {
      this.xTick.triggerAttackRelease(step % 4 === 2 ? 'G5' : 'D6', '32n', time, step % 4 === 2 ? 0.8 : 0.35);
    }
    // --- Turmglocke (A) und Windspiel (B) ---
    if (step === 0 && (cb === 0 || cb === 4) && (L >= 2 || brk)) this.xBell.triggerAttackRelease(P.bassUp[cb].O, '1n', time, cb === 0 ? 0.8 : 0.55);
    if ((L >= 2 || brk) && (step === 3 || step === 11 || (step === 7 && bar % 3 === 1))) {
      this.xChime.triggerAttackRelease(transpose(up[(bar * 5 + step * 3) % up.length], 24), '8n', time, 0.35 + ((bar + step) % 3) * 0.12);
    }

    // --- Riff: läuft immer (Pause: nur Achtel). A Spieluhr oben, B Kalimba eine Oktave tiefer ---
    const riff = src.riff;
    if (riff && (!brk || step % 2 === 0)) {
      const n = tones[riff[step] % tones.length];
      const accent = step % 4 === 0 ? 1 : 0.72;
      const v = (brk ? 0.55 : L >= 4 ? 0.95 : 0.8) * accent;
      this.xRiffA.triggerAttackRelease(transpose(n, 12), '16n', time, v);
      this.xRiffB.triggerAttackRelease(n, '8n', time, v);
    }

    // --- Bass ---
    if (L >= 1 && !brk) {
      const a = src.bassA[step];
      if (a) this.xBassA.triggerAttackRelease(P.bassUp[cb][a], '16n', time, 0.95);
      const b = src.bassB[step];
      if (b) this.xBassB.triggerAttackRelease(P.bassUp[cb][b], '8n', time, 0.95);
    } else if (brk && step === 0) {
      this.xBassA.triggerAttackRelease(P.bassUp[cb].R, '2n', time, 0.6);
      this.xBassB.triggerAttackRelease(P.bassUp[cb].R, '2n', time, 0.6);
    }

    // --- Flächen ---
    if (step === 0) {
      this.xPadA.triggerAttackRelease(P.chords[cb], '1m', time, brk ? 0.8 : 0.5);
      this.xPadB.triggerAttackRelease(P.chords[cb], '1m', time, brk ? 0.8 : 0.6);
    }

    // --- Melodie: Strophe ab Stufe 2, Hook im Höhepunkt. A: Spieluhr + Glas, B: Kalimba + Flöte ---
    const playLead = verse ? L >= 2 || brk : L >= 4 && !brk;
    if (!playLead) return;
    const events = P.leads[verse ? 0 : lead % P.leads.length];
    const cycStep = cb * 16 + step;
    const vel = verse ? (brk ? 0.55 : 0.75) : 0.95;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.step !== cycStep) continue;
      const dur = e.len * this.stepDur;
      // Strophe ist tiefer notiert: Spieluhr eine Oktave hoch
      const hi = verse ? transpose(e.note, 12) : e.note;
      this.xLeadA.triggerAttackRelease(hi, dur, time, vel);
      this.xGlassA.triggerAttackRelease(verse ? e.note : transpose(e.note, -12), dur * 0.95, time, verse ? vel * 0.7 : vel);
      const lo = verse ? e.note : transpose(e.note, -12);
      this.xLeadB.triggerAttackRelease(lo, dur, time, vel);
      this.xFluteB.triggerAttackRelease(lo, dur * 0.95, time, verse ? vel * 0.6 : vel * 0.85);
    }
  }

  /**
   * Spielzeugzimmer: Xylofon-Riff von Anfang an, Melodie auf Spielzeugklavier + Spielorgel, „Boing“ als Fill.
   * B: dieselben Noten auf Knochen-Xylofon (Oktave tiefer) und Theremin, Monster-Atem, knarrende Tür.
   */
  private stepToy(time: number, step: number, P: PreparedPart, lead: number, L: number, brk: boolean, cb: number, verse: boolean, bar: number, riser: boolean): void {
    const up = P.chordsUp[cb];
    const src = P.src;
    const tones = [up[0], up[1], up[2], up[3] ?? up[0], P.chordsUp2[cb][0]];
    const s = this.stepDur;

    // --- Sprungfeder (A) und Tür (B): Fill am Ende jedes zweiten Takts; vor dem Höhepunkt immer höher ---
    if (riser && step % 4 === 0) {
      const n = transpose('C4', step);
      this.yBoing.triggerAttackRelease(n, s * 2, time, 0.7);
      this.yBoing.setNote(transpose(n, 12), time + 0.02);
    } else if (!brk && L >= 2 && step === 14 && bar % 2 === 1) {
      this.yBoing.triggerAttackRelease(P.bassUp[cb].R, s * 2, time, 0.85);
      this.yBoing.setNote(P.bassUp[cb].O, time + 0.02);
      this.yBoing.setNote(transpose(P.bassUp[cb].O, 12), time + s);
      this.yCreak.triggerAttackRelease(transpose(P.bassUp[cb].F, 12), s * 3, time, 0.8);
      this.yCreak.setNote(P.bassUp[cb].R, time + s * 0.5);
    }
    // --- Monster atmet (B): ein- und aus, alle zwei Takte ---
    if ((L >= 2 || brk) && step === 0 && bar % 2 === 0) this.yBreath.triggerAttackRelease(s * 9, time, brk ? 0.6 : 0.8);

    // --- Riff: läuft immer (Pause: nur Achtel). A Xylofon oben, B Knochen eine Oktave tiefer ---
    const riff = src.riff;
    if (riff && (!brk || step % 2 === 0)) {
      const n = tones[riff[step] % tones.length];
      const accent = step % 4 === 0 ? 1 : 0.7;
      const v = (brk ? 0.55 : L >= 4 ? 0.95 : 0.8) * accent;
      this.yXyloA.triggerAttackRelease(transpose(n, 12), '16n', time, v);
      this.yBoneB.triggerAttackRelease(n, '8n', time, v);
    }

    // --- Bass ---
    if (L >= 1 && !brk) {
      const a = src.bassA[step];
      if (a) this.yBassA.triggerAttackRelease(P.bassUp[cb][a], '16n', time, 0.95);
      const b = src.bassB[step];
      if (b) this.yBassB.triggerAttackRelease(P.bassNotes[cb][b], '8n', time, 0.95);
    } else if (brk && step === 0) {
      this.yBassA.triggerAttackRelease(P.bassUp[cb].R, '2n', time, 0.6);
      this.yBassB.triggerAttackRelease(P.bassNotes[cb].R, '2n', time, 0.6);
    }

    // --- Flächen ---
    if (step === 0) {
      this.yPadA.triggerAttackRelease(up, '1m', time, brk ? 0.8 : 0.5);
      this.yPadB.triggerAttackRelease(P.chords[cb], '1m', time, brk ? 0.8 : 0.6);
    }

    // --- Melodie: Strophe ab Stufe 2, Hook im Höhepunkt ---
    const playLead = verse ? L >= 2 || brk : L >= 4 && !brk;
    if (!playLead) return;
    const events = P.leads[verse ? 0 : lead % P.leads.length];
    const cycStep = cb * 16 + step;
    const vel = verse ? (brk ? 0.55 : 0.75) : 0.95;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.step !== cycStep) continue;
      const dur = e.len * s;
      // Strophe ist tiefer notiert: Klavier eine Oktave hoch
      const hi = verse ? transpose(e.note, 12) : e.note;
      const lo = verse ? e.note : transpose(e.note, -12);
      this.yPianoA.triggerAttackRelease(hi, dur, time, vel);
      this.yOrganA.triggerAttackRelease(lo, dur * 0.95, time, verse ? vel * 0.7 : vel * 0.9);
      this.yThereB.triggerAttackRelease(lo, dur * 0.95, time, vel);
      this.yMusicB.triggerAttackRelease(hi, dur, time, vel * 0.8);
    }
  }

  /**
   * Kipp-Wüste: Lauten-Ostinato von Anfang an, Handtrommeln im Maqsum (Doum-Tek-_-Tek-Doum-_-Tek-_), Rohrflöte singt.
   * B: dieselben Noten unter Wasser – Glocken, Luftblasen statt Trommeln, Walgesang, ab und zu ruft ein Wal.
   */
  private stepDesert(time: number, step: number, P: PreparedPart, lead: number, L: number, brk: boolean, cb: number, verse: boolean, bar: number, riser: boolean): void {
    const up = P.chordsUp[cb];
    const src = P.src;
    const tones = [up[0], up[1], up[2], up[3] ?? up[0], P.chordsUp2[cb][0]];
    const s = this.stepDur;

    // --- Handtrommeln (A) ↔ Luftblasen (B) ---
    if (riser) {
      // Trommelwirbel und aufsteigende Blasen vor dem Höhepunkt
      this.wTek.triggerAttackRelease('32n', time, 0.3 + step * 0.045);
      if (step % 2 === 0) {
        const n = transpose('C5', step);
        this.wBubble.triggerAttackRelease(n, s, time, 0.5 + step * 0.03);
        this.wBubble.setNote(transpose(n, 7), time + 0.02);
      }
    } else if (!brk && L >= 1) {
      const doum = step === 0 || step === 8 || (L >= 3 && step === 11);
      const tek = step === 2 || step === 6 || step === 12 || (L >= 3 && (step === 14 || step === 15)) || (L >= 4 && step % 2 === 1 && step !== 15);
      if (doum) {
        this.wDoum.triggerAttackRelease(step === 0 ? 'D2' : 'C2', '16n', time, step === 0 ? 1 : 0.85);
        this.wBubble.triggerAttackRelease(P.bassUp[cb].O, s, time, 0.75);
        this.wBubble.setNote(transpose(P.bassUp[cb].O, 12), time + 0.015);
      } else if (tek) {
        const v = step === 2 || step === 6 || step === 12 ? 0.9 : 0.45;
        this.wTek.triggerAttackRelease('32n', time, v);
        if (v > 0.5) {
          const n = transpose(up[(bar + step) % up.length], 24);
          this.wBubble.triggerAttackRelease(n, s * 0.5, time, 0.5);
          this.wBubble.setNote(transpose(n, 5), time + 0.012);
        }
      }
    }
    // --- Walruf (B): alle vier Takte ein langer Gleitton ---
    if ((L >= 2 || brk) && bar % 4 === 3 && step === 4) {
      this.wCall.triggerAttackRelease(P.bassUp[cb].R, s * 10, time, 0.8);
      this.wCall.setNote(P.bassUp[cb].O, time + s * 2);
      this.wCall.setNote(transpose(P.bassUp[cb].F, 12), time + s * 6);
    }

    // --- Riff: läuft immer (Pause: nur Achtel). A Laute oben, B Glocke eine Oktave tiefer ---
    const riff = src.riff;
    if (riff && (!brk || step % 2 === 0)) {
      const n = tones[riff[step] % tones.length];
      const accent = step % 4 === 0 ? 1 : 0.68;
      const v = (brk ? 0.55 : L >= 4 ? 0.95 : 0.8) * accent;
      this.wOudA.triggerAttackRelease(transpose(n, 12), '16n', time, v);
      if (step % 2 === 0) this.wBellB.triggerAttackRelease(n, '8n', time, v * 0.9);
    }

    // --- Bass ---
    if (L >= 1 && !brk) {
      const a = src.bassA[step];
      if (a) this.wBassA.triggerAttackRelease(P.bassUp[cb][a], '16n', time, 0.95);
      const b = src.bassB[step];
      if (b) this.wBassB.triggerAttackRelease(P.bassNotes[cb][b], '8n', time, 0.95);
    } else if (brk && step === 0) {
      this.wBassA.triggerAttackRelease(P.bassUp[cb].R, '2n', time, 0.6);
      this.wBassB.triggerAttackRelease(P.bassNotes[cb].R, '2n', time, 0.6);
    }

    // --- Flächen: A Bordun (Akkord tief), B weiche Fläche ---
    if (step === 0) {
      this.wPadA.triggerAttackRelease(P.chords[cb], '1m', time, brk ? 0.8 : 0.5);
      this.wPadB.triggerAttackRelease(up, '1m', time, brk ? 0.8 : 0.6);
    }

    // --- Melodie: Strophe ab Stufe 2, Hook im Höhepunkt. A Rohrflöte (+ Laute verdoppelt), B Walgesang + Glocke ---
    const playLead = verse ? L >= 2 || brk : L >= 4 && !brk;
    if (!playLead) return;
    const events = P.leads[verse ? 0 : lead % P.leads.length];
    const cycStep = cb * 16 + step;
    const vel = verse ? (brk ? 0.55 : 0.75) : 0.95;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.step !== cycStep) continue;
      const dur = e.len * s;
      // Strophe ist tiefer notiert: eine Oktave hoch
      const hi = verse ? transpose(e.note, 12) : e.note;
      const lo = verse ? e.note : transpose(e.note, -12);
      this.wNeyA.triggerAttackRelease(hi, dur * 0.95, time, vel);
      this.wOudA.triggerAttackRelease(hi, '8n', time, vel * 0.45);
      this.wWhaleB.triggerAttackRelease(lo, dur * 0.95, time, vel);
      this.wBellB.triggerAttackRelease(hi, dur, time, vel * 0.5);
    }
  }

  /**
   * Dschungel-Tempel: Marimba-Ostinato von Anfang an, Baumtrommeln im 3+3+2, Rassel, Panflöte singt.
   * B: Harfe spielt das Ostinato, Pauken statt Trommeln, Münzen klimpern, Horn und Chor.
   */
  private stepJungle(time: number, step: number, P: PreparedPart, lead: number, L: number, brk: boolean, cb: number, verse: boolean, bar: number, riser: boolean): void {
    const up = P.chordsUp[cb];
    const src = P.src;
    const tones = [up[0], up[1], up[2], up[3] ?? up[0], P.chordsUp2[cb][0]];
    const s = this.stepDur;

    // --- Trommeln ---
    if (riser) {
      // Wirbel, der ansteigt – die Falle schnappt gleich zu
      this.jLog.triggerAttackRelease(transpose('G2', Math.floor(step / 2)), '32n', time, 0.4 + step * 0.038);
      if (step % 2 === 0) this.jTimp.triggerAttackRelease(P.bassUp[cb].R, '16n', time, 0.4 + step * 0.038);
    } else if (!brk && L >= 1) {
      const low = step === 0 || step === 3 || step === 6 || step === 8 || step === 11 || step === 14;
      const fill = L >= 3 && (step === 5 || step === 13 || (bar % 2 === 1 && step === 15));
      if (low) this.jLog.triggerAttackRelease(step % 8 === 0 ? 'D2' : step % 8 === 3 ? 'A2' : 'F2', '16n', time, step % 8 === 0 ? 1 : 0.75);
      else if (fill) this.jLog.triggerAttackRelease('D3', '32n', time, 0.6);
      if (step === 0 || step === 6 || (L >= 3 && step === 14)) this.jTimp.triggerAttackRelease(step === 0 ? P.bassUp[cb].R : P.bassUp[cb].F, '8n', time, step === 0 ? 1 : 0.7);
    }
    if (!brk && L >= 2) this.jShake.triggerAttackRelease('32n', time, step % 4 === 2 ? 0.9 : step % 2 === 0 ? 0.5 : 0.3);
    // Münzen: zwei schnelle Töne, alle zwei Takte woanders
    if (step === (bar % 2 === 0 ? 7 : 13)) {
      const n = transpose(up[(bar >> 1) % up.length], 24);
      this.jCoin.triggerAttackRelease(n, '32n', time, 0.8);
      this.jCoin.triggerAttackRelease(transpose(n, 7), '16n', time + s * 0.6, 1);
    }

    // --- Ostinato: läuft immer (Pause: nur Achtel). A Marimba, B Harfe ---
    const riff = src.riff;
    if (riff && (!brk || step % 2 === 0)) {
      const n = tones[riff[step] % tones.length];
      const accent = step % 8 === 0 || step % 8 === 3 || step % 8 === 6 ? 1 : 0.62;
      const v = (brk ? 0.55 : L >= 4 ? 0.95 : 0.8) * accent;
      this.jMarA.triggerAttackRelease(n, '16n', time, v);
      this.jHarpB.triggerAttackRelease(transpose(n, 12), '16n', time, v * 0.85);
    }

    // --- Bass ---
    if (L >= 1 && !brk) {
      const a = src.bassA[step];
      if (a) this.jBassA.triggerAttackRelease(P.bassUp[cb][a], '16n', time, 0.95);
      const b = src.bassB[step];
      if (b) this.jBassB.triggerAttackRelease(P.bassNotes[cb][b], '8n', time, 0.9);
    } else if (brk && step === 0) {
      this.jBassA.triggerAttackRelease(P.bassUp[cb].R, '2n', time, 0.6);
      this.jBassB.triggerAttackRelease(P.bassNotes[cb].R, '2n', time, 0.6);
    }

    // --- Flächen ---
    if (step === 0) {
      this.jPadA.triggerAttackRelease(up, '1m', time, brk ? 0.8 : 0.5);
      this.jChoirB.triggerAttackRelease(up, '1m', time, brk ? 0.9 : 0.65);
    }

    // --- Melodie: Strophe ab Stufe 2, Hook im Höhepunkt. A Panflöte (+ Marimba), B Horn (+ Harfe) ---
    const playLead = verse ? L >= 2 || brk : L >= 4 && !brk;
    if (!playLead) return;
    const events = P.leads[verse ? 0 : lead % P.leads.length];
    const cycStep = cb * 16 + step;
    const vel = verse ? (brk ? 0.55 : 0.75) : 0.95;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.step !== cycStep) continue;
      const dur = e.len * s;
      // Strophe ist tiefer notiert: eine Oktave hoch
      const hi = verse ? transpose(e.note, 12) : e.note;
      const lo = verse ? e.note : transpose(e.note, -12);
      this.jFluteA.triggerAttackRelease(hi, dur * 0.92, time, vel);
      if (!verse) this.jMarA.triggerAttackRelease(hi, '16n', time, vel * 0.5);
      this.jHornB.triggerAttackRelease(lo, dur * 0.92, time, vel);
      this.jHarpB.triggerAttackRelease(hi, dur, time, vel * 0.45);
    }
  }

  /**
   * Nexus – der Bosskampf als Spannungsbogen: Stille und Herzschlag, dann kommt Schicht für Schicht dazu,
   * im Kampf das Thema, im Finale einen Ton höher mit Galopp-Bass, Trommelfeuer und Streicherläufen.
   */
  private stepNexus(time: number, step: number, P: PreparedPart, lead: number, nx: NexusStage, L: number, brk: boolean, cb: number, verse: boolean, bar: number): void {
    const up = P.chordsUp[cb];
    const up2 = P.chordsUp2[cb];
    const bu = P.bassUp[cb];
    const tones = this.nTones;
    for (let i = 0; i < 4; i++) tones[i] = up[i] ?? up[0];
    tones[4] = up2[0];
    const s = this.stepDur;
    // Gefahr dünnt aus (L ≤ 2), ein Boost zieht alles auf Kampfstärke
    const st = brk ? 6 : this.boosting ? Math.max(4, nx.stage) : L <= 2 ? Math.min(2, nx.stage) : nx.stage;
    const fight = st === 4 || st === 5;
    const final = st === 5;
    const riser = nx.riser;
    // Atem anhalten: zwei Sechzehntel nichts, dann der Einschlag
    if (riser && !brk && step >= 14) return;

    // --- „BWAAM“: tiefes Blech und Glocke zu Beginn jeder Hälfte, im Finale alle zwei Takte ---
    if (step === 0 && (cb % 4 === 0 || (final && cb % 2 === 0) || (brk && cb % 2 === 0))) {
      if (st >= 2) {
        this.nBrass[0] = P.bassNotes[cb].R;
        this.nBrass[1] = bu.R;
        this.nBrass[2] = bu.F;
        this.nBrassA.triggerAttackRelease(this.nBrass, s * (fight ? 7 : 12), time, fight ? 0.95 : 0.65);
      }
      this.nBellB.triggerAttackRelease(transpose(bu.R, 12), '1m', time, fight ? 0.9 : 0.65);
    }

    // --- Kriegstrommeln: Herzschlag → Marsch → Trommelfeuer ---
    if (riser) {
      const v = 0.35 + step * 0.04;
      this.nTaikoA.triggerAttackRelease(step % 4 === 0 ? 'D2' : 'A1', '32n', time, v);
      if (step % 2 === 0) {
        this.nTaikoB.triggerAttackRelease('D1', '16n', time, v);
        const climb = tones[(step >> 2) + (step % 4 === 0 ? 0 : 1)];
        this.nStrA.triggerAttackRelease(climb, s * 1.8, time, v);
        this.nOrgB.triggerAttackRelease(climb, s * 1.8, time, v * 0.8);
      }
    } else if (st === 0 || st === 1 || brk) {
      // Das Herz des Verschlingers
      if (step === 0 || step === 3 || (st === 1 && (step === 8 || step === 11))) {
        const v = step % 8 === 0 ? 0.9 : 0.55;
        this.nTaikoA.triggerAttackRelease('D1', '4n', time, v);
        this.nTaikoB.triggerAttackRelease('D1', '4n', time, v);
      }
    } else if (step === 0 || step === 3 || step === 6 || step === 10 || (step === 14 && st >= 3)) {
      this.nTaikoA.triggerAttackRelease(step === 0 ? 'D1' : step === 10 ? 'A1' : 'F1', '8n', time, step === 0 ? 1 : 0.7);
      this.nTaikoB.triggerAttackRelease(step === 0 ? 'D1' : 'A1', '4n', time, step === 0 ? (final ? 0.8 : 1) : final ? 0.45 : 0.65);
    } else if (final) {
      // Trommelfeuer zwischen den Schlägen
      this.nTaikoA.triggerAttackRelease(step >= 12 ? 'A1' : 'D2', '16n', time, step % 2 === 0 ? 0.55 : 0.35);
      if (step === 12) this.nTaikoB.triggerAttackRelease('F1', '8n', time, 0.6);
    } else if (st >= 3 && bar % 2 === 1 && step >= 12) {
      this.nTaikoA.triggerAttackRelease('D2', '16n', time, 0.75);
    }

    // --- Chor: haucht zuerst nur, trägt dann die Harmonie, im Kampf stößt er im Rhythmus ---
    if (step === 0) {
      const len = s * (riser && !brk ? 13 : 15);
      const v = brk ? 0.8 : fight ? 0.8 : 0.42 + st * 0.08;
      this.nChoirA.triggerAttackRelease(up, len, time, v);
      this.nChoirB.triggerAttackRelease(up, fight ? s * 5 : len, time, fight ? 0.95 : v);
    } else if (fight && !riser && (step === 6 || step === 12)) {
      this.nChoirB.triggerAttackRelease(up, s * (step === 6 ? 5 : 3), time, 0.85);
      if (final) {
        this.nStab[0] = up[0];
        this.nStab[1] = up[2] ?? up[0];
        this.nBrassA.triggerAttackRelease(this.nStab, s * 2, time, 0.95);
      }
    }

    // --- Harfe (A) ---
    if (step % 2 === 0 && !riser) {
      const k = (step >> 1) + (bar % 2) * 2;
      this.nHarpA.triggerAttackRelease(up2[[0, 1, 2, 3, 2, 1, 3, 2][k % 8]] ?? up[0], '8n', time, (step === 0 ? 0.8 : 0.5) * (st === 0 ? 1.15 : 1));
    }

    // --- Ostinato: fehlt anfangs, tickt dann in Achteln, läuft ab dem Marsch, rast im Finale nach oben ---
    const riff = P.src.riff;
    if (riff && !riser && (st >= 2 || (st === 1 && step % 2 === 0)) && (!brk || step % 2 === 0)) {
      const climb = st === 3 ? bar % 4 : 0;
      let n = tones[Math.min(4, riff[step] + climb)];
      if (final) n = step % 4 === 3 ? up2[1] : tones[[1, 2, 3, 0, 2, 3, 4, 0, 4, 3, 2, 0, 3, 4, 3, 0][step]];
      const v = (brk || st === 1 ? 0.5 : fight ? 0.85 : 0.6 + climb * 0.05) * (step % 4 === 0 ? 1 : 0.7);
      if (!brk) this.nStrA.triggerAttackRelease(n, '32n', time, v);
      if (final) this.nStrA.triggerAttackRelease(transpose(n, 12), '32n', time, v * 0.8);
      this.nOrgB.triggerAttackRelease(n, s * 0.8, time, v);
    }
    if (fight && step === 0) this.nOrgB.triggerAttackRelease(P.chords[cb], s * (riser ? 13 : 14), time, 0.6);

    // --- Bass: liegt, pocht, marschiert, drängt, galoppiert ---
    if (st === 0 || brk) {
      if (step === 0) {
        this.nBassA.triggerAttackRelease(bu.R, '2n', time, 0.6);
        this.nBassB.triggerAttackRelease(P.bassNotes[cb].R, '2n', time, 0.7);
      }
    } else if (st === 1 || st === 3) {
      if (step % (st === 1 ? 4 : 2) === 0) {
        const v = st === 1 ? 0.75 : 0.92;
        this.nBassA.triggerAttackRelease(bu.R, '16n', time, v);
        this.nBassB.triggerAttackRelease(P.bassNotes[cb].R, '16n', time, v);
      }
    } else if (final) {
      if (step % 4 !== 1) {
        const n = step === 14 || step === 15 ? 'F' : step === 12 ? 'O' : 'R';
        const v = step % 4 === 0 ? 0.72 : 0.5;
        this.nBassA.triggerAttackRelease(bu[n], '16n', time, v);
        this.nBassB.triggerAttackRelease(P.bassNotes[cb][n], '16n', time, v);
      }
    } else {
      const a = P.src.bassA[step];
      if (a) this.nBassA.triggerAttackRelease(bu[a], '16n', time, 0.95);
      const b = P.src.bassB[step];
      if (b) this.nBassB.triggerAttackRelease(P.bassNotes[cb][b], '8n', time, 0.95);
    }

    // --- Melodie: erst Harfe und Glocke allein, ab dem Marsch das Horn, im Kampf mit Chor, im Finale in Oktaven ---
    if (!verse && !fight) return;
    const events = P.leads[verse ? 0 : lead % P.leads.length];
    const cycStep = cb * 16 + step;
    const vel = verse ? (brk ? 0.6 : 0.62 + st * 0.05) : 1;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.step !== cycStep) continue;
      const dur = e.len * s * 0.94;
      const lo = verse ? e.note : transpose(e.note, -12);
      if (verse) {
        this.nHarpA.triggerAttackRelease(transpose(e.note, 12), dur, time, vel);
        if (st === 0) this.nOrgB.triggerAttackRelease(e.note, dur, time, 0.55);
        if (st === 3 && !riser) this.nChoirA.triggerAttackRelease(transpose(e.note, 12), dur, time, 0.6);
      } else {
        this.nChoirA.triggerAttackRelease(e.note, dur, time, 0.8);
        this.nOrgB.triggerAttackRelease(e.note, dur, time, 0.9);
      }
      if (st === 0) continue;
      this.nHornB.triggerAttackRelease(final ? e.note : lo, dur, time, vel);
      this.nLeadA.triggerAttackRelease(final ? e.note : lo, dur, time, vel);
      if (final) {
        this.nBrassA.triggerAttackRelease(lo, dur, time, 0.9);
        this.nOrgB.triggerAttackRelease(lo, dur, time, 0.8);
      }
    }
  }

  /** Pixel-Reich: Chiptune-Instrumente. Strophe leise mit Melodie, Refrain mit Hook, Glitch-Stottern in B. */
  private stepChip(time: number, step: number, P: PreparedPart, lead: number, L: number, brk: boolean, cb: number, verse: boolean): void {
    const src = P.src;
    const up = P.chordsUp[cb];
    const up2 = P.chordsUp2[cb];

    // --- Bass: A Dreieck eine Oktave höher, B verzerrte Säge ---
    if (L >= 1 && !brk) {
      const a = src.bassA[step];
      if (a) this.cBassA.triggerAttackRelease(P.bassUp[cb][a], '16n', time, 0.9);
      const b = src.bassB[step];
      if (b) this.cBassB.triggerAttackRelease(P.bassNotes[cb][b], '16n', time, 0.85);
    } else if (brk && step === 0) {
      // Portal-Pause: lang gehaltener Grundton
      this.cBassA.triggerAttackRelease(P.bassUp[cb].R, '2n', time, 0.55);
    }

    // --- Pad: trägt die Harmonie, in der Pause lauter ---
    if (step === 0) {
      this.cPadA.triggerAttackRelease(up, '1m', time, brk ? 0.8 : 0.5);
      this.cPadB.triggerAttackRelease(P.chords[cb], '1m', time, brk ? 0.75 : 0.5);
    }

    // --- Akkord-Stiche ---
    if (L >= 2 && !brk) {
      const len = src.stabs[step];
      if (len) {
        this.cStabA.triggerAttackRelease(up, len, time, step === 0 ? 0.85 : 0.65);
        this.cStabB.triggerAttackRelease(up, len, time, step === 0 ? 0.85 : 0.65);
      }
    }

    // --- Arpeggien: A klassische Dreiklang-Schleife, B springende Säge ---
    if (L >= 3 || brk) {
      this.cArpA.triggerAttackRelease(up2[[0, 1, 2, 3, 2, 1, 2, 3][step % 8]], '32n', time, brk ? 0.45 : 0.7);
      this.cArpB.triggerAttackRelease(up[[0, 2, 1, 2][step % 4]], '32n', time, brk ? 0.4 : 0.6);
    }

    // --- Melodie: Strophe schon ab Stufe 2 (und in der Pause), Refrain-Hook im Höhepunkt ---
    const playLead = verse ? L >= 2 || brk : L >= 4 && !brk;
    if (!playLead) return;
    const events = P.leads[verse ? 0 : lead % P.leads.length];
    const cycStep = cb * 16 + step;
    const vel = verse ? (brk ? 0.5 : 0.65) : 0.85;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.step !== cycStep) continue;
      const dur = e.len * this.stepDur * 0.92;
      this.cLeadA.triggerAttackRelease(e.note, dur, time, vel);
      if (!verse && step === 0 && e.len >= 4) {
        // Glitch: kurzes Stottern mit Oktav-Blip, dann die Note
        const s = this.stepDur;
        this.cLeadB.triggerAttackRelease(e.note, s * 0.45, time, vel);
        this.cLeadB.triggerAttackRelease(transpose(e.note, 12), s * 0.4, time + s * 0.5, vel * 0.8);
        this.cLeadB.triggerAttackRelease(e.note, dur - s, time + s, vel);
      } else {
        this.cLeadB.triggerAttackRelease(e.note, dur, time, vel);
      }
    }
  }
}
