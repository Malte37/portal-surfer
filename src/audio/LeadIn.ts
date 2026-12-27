// Vorspiel zur Startanimation: 9 Schläge im Takt und in den Harmonien des Songs, der bei der Landung einsetzt.
// Einschlag (Riss auf) → Herzschlag → Sog → Groove des Songs, gedämpft und immer heller → Wirbel → Katapult →
// Auftakt → Landung. Je Welt einmal vorab fertig gerechnet; braucht Tone.js nicht, klingt also auch beim ersten Start.
import { SECONDS_PER_BEAT as BEAT, TUNING } from '../config/tuning';
import { arrangementAt } from './levels';
import { noteFreq } from './Lobby';
import { transpose, type SongDef } from './songs/SongDef';

const L = TUNING.leadIn;
const I = TUNING.intro;
const LANDING = I.exitAt + I.drop;
/** Schläge, gezählt bis zur Landung (0). */
const PULL = (I.pullAt - LANDING) / BEAT;
const ENTER = (I.enterAt - LANDING) / BEAT;
const EXIT = (I.exitAt - LANDING) / BEAT;
export const LEAD_BEATS = LANDING / BEAT;

/** Klangfarbe je Song-Stil: Wellenform, zweite Stimme (Verhältnis, Lautstärke, Ausklang), Ausklang des Tons (s), Trommeln statt Snare. */
interface Voice {
  wave: OscillatorType;
  over: [number, number, number];
  decay: number;
  drums?: boolean;
}
const VOICES: Record<string, Voice> = {
  organ: { wave: 'sawtooth', over: [2, 0.35, 0.12], decay: 0.13 },
  chip: { wave: 'square', over: [2, 0.2, 0.05], decay: 0.09 },
  box: { wave: 'sine', over: [5.4, 0.45, 0.06], decay: 0.26 },
  toy: { wave: 'triangle', over: [4, 0.5, 0.04], decay: 0.15 },
  desert: { wave: 'sawtooth', over: [3, 0.3, 0.03], decay: 0.1, drums: true },
  jungle: { wave: 'sine', over: [4, 0.55, 0.045], decay: 0.17, drums: true },
  nexus: { wave: 'sawtooth', over: [0.5, 0.6, 0.2], decay: 0.16, drums: true },
};

/** Effektivwert (0..1) ohne Bässe unter f Hz: so laut wirkt es auf dem Handy-Lautsprecher. */
export function phoneLevel(d: Float32Array, rate: number, from: number, to: number, f = 350): number {
  const k = Math.exp((-2 * Math.PI * f) / rate);
  let lp1 = 0;
  let lp2 = 0;
  let sum = 0;
  const a = Math.max(0, Math.round(from * rate));
  const b = Math.min(d.length, Math.round(to * rate));
  for (let i = a; i < b; i++) {
    // Zwei Hochpässe hintereinander
    lp1 = d[i] + (lp1 - d[i]) * k;
    const h = d[i] - lp1;
    lp2 = h + (lp2 - h) * k;
    sum += (h - lp2) ** 2;
  }
  return Math.sqrt(sum / Math.max(1, b - a));
}

/** Ein Vorspiel fertig rechnen (Hintergrund-Prozess des Browsers, blockiert das Bild nicht). */
async function renderLead(song: SongDef): Promise<AudioBuffer> {
  const rate = L.sampleRate;
  const ctx = new OfflineAudioContext(2, Math.round((LANDING + L.tail) * rate), rate);
  const part = song.parts[0];
  const verse = part.verse ?? part;
  const V = VOICES[song.style ?? 'organ'];
  const at = (beat: number): number => LANDING + beat * BEAT;
  let seed = 11;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const gain = (v: number, to: AudioNode): GainNode => {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  };
  const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode): BiquadFilterNode => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.connect(to);
    return b;
  };
  const noise = ctx.createBuffer(1, rate * 2, rate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;

  // --- Mix: großer Raum, alles läuft in eine sanfte Sättigung ---
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.ratio.value = 4;
  glue.attack.value = 0.004;
  glue.release.value = 0.12;
  glue.connect(ctx.destination);
  const room = ctx.createConvolver();
  const ir = ctx.createBuffer(2, Math.round(1.8 * rate), rate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      lp += (rnd() * 2 - 1 - lp) * (0.7 - 0.5 * t);
      d[i] = lp * (1 - t) ** 3;
    }
  }
  room.buffer = ir;
  room.connect(gain(0.5, glue));
  const send = gain(1, room);
  // Im Riss klingt alles gedämpft und öffnet sich bis zum Katapult
  const veil = filter('lowpass', 500, 0.8, glue);
  veil.connect(gain(0.25, send));
  veil.frequency.setValueAtTime(1400, 0);
  veil.frequency.setValueAtTime(1400, at(ENTER));
  veil.frequency.exponentialRampToValueAtTime(11000, at(EXIT));
  const dry = gain(1, glue);
  dry.connect(gain(0.2, send));

  /** Hüllkurve: schneller Anschlag, Ausklang mit Zeitkonstante decay. */
  const env = (t: number, vel: number, decay: number, to: AudioNode, attack = 0.003): GainNode => {
    const g = ctx.createGain();
    g.connect(to);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + attack);
    g.gain.setTargetAtTime(0, t + attack, decay);
    return g;
  };
  const osc = (type: OscillatorType, f: number, t: number, len: number, to: AudioNode, detune = 0): OscillatorNode => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(t + len);
    return o;
  };
  const hiss = (beat: number, type: BiquadFilterType, f: number, q: number, vel: number, decay: number, to: AudioNode): void => {
    const t = at(beat);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.connect(filter(type, f, q, env(t, vel, decay, to)));
    src.start(t, rnd());
    src.stop(t + decay * 7);
  };
  const kick = (beat: number, vel: number, to: AudioNode): void => {
    const t = at(beat);
    const o = osc('triangle', 170, t, 0.5, env(t, vel, 0.09, to));
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.07);
  };
  const snare = (beat: number, vel: number, to: AudioNode): void => {
    if (V.drums) {
      const t = at(beat);
      const o = osc('triangle', 260, t, 0.5, env(t, vel * 1.1, 0.08, to));
      o.frequency.setValueAtTime(260, t);
      o.frequency.exponentialRampToValueAtTime(130, t + 0.09);
      hiss(beat, 'bandpass', 1500, 0.8, vel * 0.5, 0.03, to);
    } else {
      hiss(beat, 'bandpass', 2000, 0.6, vel, 0.055, to);
      osc('triangle', 190, at(beat), 0.25, env(at(beat), vel * 0.5, 0.04, to));
    }
  };
  const tom = (beat: number, f: number, vel: number): void => {
    const t = at(beat);
    const o = osc('triangle', f * 1.7, t, 0.7, env(t, vel, 0.11, dry));
    o.frequency.setValueAtTime(f * 1.7, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
  };
  /** Einschlag: tiefer Fall mit Knall. */
  const impact = (beat: number, vel: number): void => {
    const t = at(beat);
    const o = osc('sine', 190, t, 1.6, env(t, vel, 0.24, dry));
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    hiss(beat, 'lowpass', 2600, 0.4, vel * 0.7, 0.07, dry);
    hiss(beat, 'highpass', 5200, 0.5, vel * 0.35, 0.22, dry);
  };
  /** Rauschen, das zum Zielschlag hin anschwillt und dort abreißt. */
  const swell = (from: number, to: number, f0: number, f1: number, vel: number): void => {
    const t0 = at(from);
    const t1 = at(to);
    const g = gain(0, dry);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vel, t1 - 0.015);
    g.gain.linearRampToValueAtTime(0, t1);
    const b = filter('bandpass', f0, 1.4, g);
    b.frequency.setValueAtTime(f0, t0);
    b.frequency.exponentialRampToValueAtTime(f1, t1);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.connect(b);
    src.start(t0);
    src.stop(t1);
  };
  const note = (beat: number, n: string, vel: number, to: AudioNode, hold = 1): void => {
    const t = at(beat);
    const f = noteFreq(n);
    const g = env(t, vel, V.decay * hold, to);
    osc(V.wave, f, t, V.decay * hold * 7, g, -5);
    osc(V.wave, f, t, V.decay * hold * 7, g, 6);
    const [ratio, amount, fade] = V.over;
    osc('sine', f * ratio, t, fade * 7, env(t, vel * amount, fade, to));
  };
  const bass = (beat: number, n: string, vel: number, len: number, to: AudioNode): void => {
    const t = at(beat);
    const f = noteFreq(n);
    const g = env(t, vel, len, to);
    osc('sawtooth', f, t, len * 6, filter('lowpass', 420, 2, g));
    osc('triangle', f * 2, t, len * 6, g);
  };

  // Akkorde: die zwei Takte, die im Song vor seinem ersten Takt stehen – sie ziehen von selbst dorthin
  const home = arrangementAt(0, 1).chordBar;
  const chordAt = (beat: number): number => (home + 8 + (beat < -4 ? -2 : beat < 0 ? -1 : 0)) % 8;
  const up = (n: string, k: number): string => transpose(n, k);

  // --- Riss auf: Einschlag, dann Herzschlag; ein liegender Basston hält die Spannung ---
  impact(-LEAD_BEATS, 1);
  for (let b = -LEAD_BEATS; b < ENTER; b++) {
    if (b > -LEAD_BEATS) kick(b, 0.85, dry);
    kick(b + 0.5, 0.4, dry);
    bass(b, verse.roots[chordAt(b)], 0.5, 0.13, dry);
  }
  swell(PULL - 1, ENTER, 300, 3800, 0.55);

  // --- Im Riss: Groove, Bass und Akkorde des Songs, erst dumpf, dann immer offener ---
  impact(ENTER, 0.75);
  const steps = Math.round((EXIT + LEAD_BEATS) * 4);
  for (let k = 0; k < steps; k++) {
    const beat = -LEAD_BEATS + k / 4;
    const step = (((Math.round((beat + 16) * 4) % 16) + 16) % 16);
    const c = chordAt(beat);
    const tones = verse.chords[c];
    const inside = beat >= ENTER - 1e-9;
    const rise = inside ? (beat - ENTER) / (EXIT - ENTER) : 0;
    // Arpeggio: vor dem Riss leise in Achteln, darin in Sechzehnteln und immer lauter
    if (inside || k % 2 === 0) {
      const i = [0, 1, 2, 3, 2, 1, 2, 3][(inside ? step : k / 2) % 8];
      const n = i < 3 ? up(tones[i % tones.length], 12) : up(tones[0], 24);
      note(beat, n, (inside ? 0.15 + 0.17 * rise : 0.12) * (step % 4 === 0 ? 1.25 : 1), veil);
    }
    if (!inside) continue;
    if (part.kick.includes(step)) kick(beat, 0.95, dry);
    const b = part.bassA[step];
    if (b) bass(beat, up(verse.roots[c], b === 'O' ? 12 : b === 'F' ? 7 : 0), 0.42, 0.07, veil);
    if (step % 4 === 2) hiss(beat, 'highpass', 7000, 0.6, 0.12 + 0.16 * rise, 0.03, dry);
    if (beat < -4) {
      if (part.snare.includes(step)) snare(beat, 0.5, dry);
    } else if (beat >= -3 || step % 2 === 0) {
      // Wirbel bis zum Katapult
      snare(beat, 0.2 + 0.5 * ((beat + 4) / (EXIT + 4)), dry);
    }
  }
  swell(ENTER + 0.5, EXIT, 350, 7500, 0.5);

  // --- Katapult: Einschlag, kurz Luft, dann der Auftakt zur Eins ---
  impact(EXIT, 1);
  verse.chords[chordAt(EXIT)].forEach((n) => note(EXIT, up(n, 12), 0.2, dry, 2));
  const last = verse.chords[chordAt(-1)];
  const climb = [last[0], last[1], last[2], up(last[0], 12)];
  climb.forEach((n, i) => {
    const beat = -1 + i / 4;
    note(beat, up(n, 12), 0.24 + i * 0.04, dry);
    tom(beat, [98, 116, 138, 165][i], 0.6 + i * 0.1);
    snare(beat, 0.25 + i * 0.12, dry);
  });
  swell(-1.5, 0, 700, 9000, 0.35);

  // --- Landung: der Song übernimmt (mit eigenem Becken), hier nur Ausklang und Akkord ---
  hiss(0, 'highpass', 4200, 0.4, 0.25, 0.3, dry);
  verse.chords[home].forEach((n) => note(0, up(n, 12), 0.2, dry, 2.2));

  const out = await ctx.startRendering();
  // Den leisen Anfang anheben, weich sättigen (so dicht wie der Song), das Ende ausblenden
  let peak = 1e-6;
  const ch = [out.getChannelData(0), out.getChannelData(1)];
  for (const d of ch) for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  const fade = 0.3 * rate;
  for (const d of ch) {
    for (let i = 0; i < d.length; i++) {
      const k = Math.min(1, Math.max(0, (i / rate - at(ENTER)) / (at(EXIT) - at(ENTER))));
      d[i] = Math.tanh((d[i] / peak) * L.drive * (L.early + (1 - L.early) * k)) * Math.min(1, (d.length - i) / fade);
    }
  }
  // Alle Vorspiele gleich laut wie die Lieder, damit an der Landung nichts springt
  const loud = (phoneLevel(ch[0], rate, at(ENTER), LANDING) + phoneLevel(ch[1], rate, at(ENTER), LANDING)) / 2;
  const scale = Math.min(1, L.level / Math.max(1e-6, loud));
  for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= scale;
  return out;
}

export class LeadIn {
  private readonly buffers = new Map<string, AudioBuffer>();
  private queue: SongDef[];
  private rendering = false;
  private ctx: AudioContext | null = null;
  private src: AudioBufferSourceNode | null = null;
  private amp: GainNode | null = null;
  /** Anschluss an den gemeinsamen Limiter, sobald es ihn gibt (sonst direkt zum Ausgang). */
  route: ((n: AudioNode) => void) | null = null;
  private volume = 0.8;
  /** Gewünschtes Vorspiel und Stelle, an der die Animation beginnt (s). */
  private wanted: string | null = null;
  private from = 0;
  private playing = '';
  private t0 = 0;
  private lastNow = -1;

  constructor(songs: readonly SongDef[]) {
    this.queue = [...songs];
  }

  attach(ctx: AudioContext): void {
    this.ctx = ctx;
  }

  setVolume(v: number): void {
    this.volume = v;
    if (this.ctx && this.amp) this.amp.gain.setTargetAtTime(v * L.gain, this.ctx.currentTime, 0.05);
  }

  /** Alle Vorspiele nacheinander im Hintergrund rechnen (braucht noch keine Berührung). */
  async prepare(): Promise<void> {
    if (this.rendering) return;
    this.rendering = true;
    try {
      for (let s = this.queue.shift(); s; s = this.queue.shift()) this.buffers.set(s.id, await renderLead(s));
    } catch (e) {
      console.warn('Vorspiel nicht verfügbar', e);
    }
    this.rendering = false;
  }

  /** Vorspiel bestellen; es beginnt mit update(), sobald der Ton läuft. */
  cue(id: string, from: number): void {
    this.stop(0.05);
    this.wanted = id;
    this.from = from;
    this.lastNow = -1;
    // Noch nicht fertig? Dann kommt es als Nächstes dran
    const i = this.queue.findIndex((s) => s.id === id);
    if (i > 0) this.queue.unshift(this.queue.splice(i, 1)[0]);
    if (i >= 0) void this.prepare();
  }

  /** Jedes Bild: t = Stand der Animation (s). Auf dem iPhone läuft der Ton erst ab dem Loslassen. */
  update(t: number): void {
    const ctx = this.ctx;
    if (!ctx || this.wanted === null || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const ticking = this.lastNow >= 0 && now > this.lastNow;
    this.lastNow = now;
    const buffer = this.buffers.get(this.wanted);
    if (!ticking || !buffer) return;
    this.playing = this.wanted;
    this.wanted = null;
    if (t > LANDING - 0.3) return;
    const pos = t - this.from < L.grace ? this.from : t;
    const start = now + 0.01;
    this.t0 = start - pos;
    const amp = (this.amp = ctx.createGain());
    amp.gain.setValueAtTime(pos > 0 ? 0 : this.volume * L.gain, start);
    amp.gain.linearRampToValueAtTime(this.volume * L.gain, start + 0.008);
    if (this.route) this.route(amp);
    else amp.connect(ctx.destination);
    const src = (this.src = ctx.createBufferSource());
    src.buffer = buffer;
    src.connect(amp);
    src.onended = () => {
      amp.disconnect();
      if (this.src === src) this.src = this.amp = null;
    };
    src.start(start, pos);
  }

  /** Hörbare Stelle des Vorspiels (s), null = es spielt nicht. */
  time(): number | null {
    return this.src && this.ctx ? this.ctx.currentTime - this.t0 : null;
  }

  /** Audio-Zeit der Landung = erster Schlag des Songs. */
  get landing(): number {
    return this.t0 + LANDING;
  }

  /** Pause: anhalten und die Stelle merken; nach dem Countdown geht es mit update() genau dort weiter. */
  pause(): void {
    const t = this.time();
    if (t === null) return;
    this.stop(0.03);
    if (t < LANDING) {
      this.wanted = this.playing;
      this.from = Math.max(0, t);
    }
  }

  stop(fade = 0.2): void {
    this.wanted = null;
    if (!this.src || !this.amp || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.amp.gain.cancelScheduledValues(now);
    this.amp.gain.setTargetAtTime(0, now, fade / 3);
    this.src.stop(now + fade);
    this.src = this.amp = null;
  }
}
