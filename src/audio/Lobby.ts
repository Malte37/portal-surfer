// Lobby-Musik „Zwischen den Welten“: ruhiger Lo-Fi-Groove im halben Spieltempo (75 BPM, 16 Takte, nahtlos).
// Wird einmal im Hintergrund fertig gerechnet und läuft dann als Schleife – im Menü kostet sie fast keinen Akku.
import { TUNING } from '../config/tuning';

const L = TUNING.lobby;
const BEAT = 60 / L.bpm;
export const LOBBY_BARS = 16;
/** Länge der Schleife (s). */
export const LOBBY_LENGTH = LOBBY_BARS * 4 * BEAT;

/** Je Takt: Bass und Akkord. Teil 1 schwebt um d-Moll/C-Dur, Teil 2 wird mit f-Moll kurz wehmütig. */
export const LOBBY_CHORDS: readonly (readonly string[])[] = [
  ['D2', 'F3', 'A3', 'C4', 'E4'],
  ['G1', 'F3', 'A3', 'B3', 'E4'],
  ['C2', 'E3', 'G3', 'B3', 'D4'],
  ['A1', 'E3', 'G3', 'C4', 'D4'],
  ['F1', 'E3', 'A3', 'C4', 'G4'],
  ['E2', 'D3', 'G3', 'B3', 'E4'],
  ['D2', 'F3', 'A3', 'C4', 'E4'],
  ['G1', 'F3', 'A3', 'C4', 'D4'],
  ['F1', 'A3', 'C4', 'E4', 'G4'],
  ['F1', 'G#3', 'C4', 'D4', 'G4'],
  ['E2', 'G3', 'B3', 'D4', 'E4'],
  ['A1', 'G3', 'C#4', 'F4', 'A4'],
  ['D2', 'F3', 'A3', 'C4', 'E4'],
  ['A#1', 'A3', 'C4', 'D4', 'F4'],
  ['C2', 'G3', 'B3', 'D4', 'E4'],
  ['G1', 'F3', 'A3', 'C4', 'D4'],
];

/** Melodie: [Takt, Schlag, Ton, Länge in Schlägen]. Takte 0–7 gezupft (Kalimba), 8–15 gehaucht. */
export const LOBBY_TUNE: readonly (readonly [number, number, string, number])[] = [
  [0, 1.5, 'E5', 0.5], [0, 2, 'G5', 0.5], [0, 2.5, 'A5', 1.5],
  [1, 1, 'E5', 0.5], [1, 1.5, 'D5', 0.5], [1, 2, 'B4', 1.5],
  [2, 1.5, 'D5', 0.5], [2, 2, 'E5', 0.5], [2, 2.5, 'G5', 1.5],
  [3, 2, 'E5', 1.5], [3, 3.5, 'C5', 0.5],
  [4, 1.5, 'E5', 0.5], [4, 2, 'G5', 0.5], [4, 2.5, 'C6', 1.5],
  [5, 1, 'B5', 0.5], [5, 1.5, 'G5', 0.5], [5, 2, 'E5', 1.5],
  [6, 1.5, 'F5', 0.5], [6, 2, 'A5', 0.5], [6, 2.5, 'E5', 1.5],
  [7, 1, 'D5', 2],
  [8, 0, 'A5', 2], [8, 2, 'G5', 1.5], [8, 3.5, 'E5', 0.5],
  [9, 0, 'F5', 2], [9, 2, 'D5', 1], [9, 3, 'C5', 1],
  [10, 0, 'B4', 1.5], [10, 1.5, 'D5', 0.5], [10, 2, 'G5', 2],
  [11, 0, 'F5', 1.5], [11, 1.5, 'E5', 0.5], [11, 2, 'C#5', 2],
  [12, 0, 'E5', 1.5], [12, 1.5, 'F5', 0.5], [12, 2, 'A5', 2],
  [13, 0, 'C6', 2], [13, 2, 'A5', 1], [13, 3, 'F5', 1],
  [14, 0, 'G5', 3], [14, 3, 'E5', 1],
  [15, 0, 'D5', 2.5],
];

const SEMI: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

/** „A4“ → 440 */
export function noteFreq(n: string): number {
  const m = /^([A-G][b#]?)(\d)$/.exec(n)!;
  return 440 * 2 ** ((SEMI[m[1]] - 9) / 12 + Number(m[2]) - 4);
}

/** Vier Takte samt Ausklang fertig rechnen (eigener Hintergrund-Prozess des Browsers, blockiert das Bild nicht). */
function renderPart(first: number, bars: number): Promise<AudioBuffer> {
  const rate = L.sampleRate;
  const ctx = new OfflineAudioContext(2, Math.round((bars * 4 * BEAT + L.tail) * rate), rate);
  // Fester Zufall: klingt jedes Mal gleich
  let seed = 7 + first;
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
  const pan = (p: number, to: AudioNode): StereoPannerNode => {
    const s = ctx.createStereoPanner();
    s.pan.value = p;
    s.connect(to);
    return s;
  };
  const noise = ctx.createBuffer(1, rate, rate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;

  // --- Mix: sanft gedeckelte Höhen, großer weicher Raum, Echo im punktierten Achtel ---
  const master = filter('lowpass', 9500, 0.4, ctx.destination);
  const room = ctx.createConvolver();
  const ir = ctx.createBuffer(2, Math.round(2.6 * rate), rate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      // Der Hall wird nach hinten dunkler
      lp += (rnd() * 2 - 1 - lp) * (0.55 - 0.42 * t);
      d[i] = lp * (1 - t) ** 3;
    }
  }
  room.buffer = ir;
  room.connect(gain(0.5, master));
  const send = gain(1, room);
  const echo = ctx.createDelay(2);
  echo.delayTime.value = BEAT * 0.75;
  const fb = filter('lowpass', 2200, 0.3, gain(0.34, echo));
  echo.connect(fb);
  echo.connect(gain(0.5, master));
  echo.connect(gain(0.3, send));

  const osc = (type: OscillatorType, f: number, t: number, end: number, to: AudioNode | AudioParam, detune = 0): OscillatorNode => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    o.connect(to as AudioNode);
    o.start(t);
    o.stop(end);
    return o;
  };

  // --- E-Piano: weicher Glockenton mit kurzem hellen Anschlag ---
  const keysBus = filter('lowpass', 3600, 0.5, gain(1, master));
  keysBus.connect(gain(0.3, send));
  const keys = (t: number, f: number, vel: number, len: number, p: number): void => {
    const end = t + len + 0.9;
    const amp = ctx.createGain();
    amp.connect(pan(p, keysBus));
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel, t + 0.012);
    amp.gain.setTargetAtTime(vel * 0.32, t + 0.012, 0.75);
    amp.gain.setTargetAtTime(0, t + len, 0.2);
    const car = osc('sine', f, t, end, amp, (rnd() - 0.5) * 6);
    const mod = ctx.createGain();
    mod.gain.setValueAtTime(f * 1.5, t);
    mod.gain.setTargetAtTime(f * 0.16, t, 0.26);
    mod.connect(car.frequency);
    osc('sine', f, t, end, mod);
    const tine = ctx.createGain();
    tine.gain.setValueAtTime(0.13, t);
    tine.gain.setTargetAtTime(0, t, 0.07);
    tine.connect(amp);
    osc('sine', f * 7, t, t + 0.6, tine);
  };

  // --- Fläche: atmet langsam auf und zu ---
  const padBus = filter('lowpass', 950, 0.6, gain(1, master));
  padBus.connect(gain(0.6, send));
  const pad = (t: number, f: number, len: number, p: number): void => {
    const end = t + len + 1.4;
    const amp = ctx.createGain();
    amp.connect(pan(p, padBus));
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.05, t + 1.1);
    amp.gain.setValueAtTime(0.05, t + len - 0.2);
    amp.gain.linearRampToValueAtTime(0, end);
    osc('sawtooth', f, t, end, amp, -7);
    osc('sawtooth', f, t, end, amp, 8);
  };

  const bassBus = filter('lowpass', 900, 0.5, master);
  const bass = (t: number, f: number, len: number, vel: number): void => {
    const end = t + len + 0.15;
    const amp = ctx.createGain();
    amp.connect(bassBus);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel, t + 0.02);
    amp.gain.setTargetAtTime(vel * 0.6, t + 0.02, 0.4);
    amp.gain.setTargetAtTime(0, t + len, 0.04);
    osc('sine', f, t, end, amp);
    // Obertöne, damit man ihn auch auf dem Handy-Lautsprecher hört
    const up = gain(0.75, amp);
    osc('triangle', f * 2, t, end, up);
  };

  // --- Melodie: Kalimba (Teil 1), gehauchte Flöte (Teil 2) ---
  const tuneBus = gain(1, master);
  tuneBus.connect(gain(0.38, echo));
  tuneBus.connect(gain(0.45, send));
  const kalimba = (t: number, f: number, vel: number): void => {
    const amp = ctx.createGain();
    amp.connect(pan((rnd() - 0.5) * 0.5, tuneBus));
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel, t + 0.004);
    amp.gain.setTargetAtTime(0, t + 0.004, 0.32);
    osc('sine', f, t, t + 2.2, amp);
    const over = ctx.createGain();
    over.gain.setValueAtTime(0.28, t);
    over.gain.setTargetAtTime(0, t, 0.05);
    over.connect(amp);
    osc('sine', f * 5.4, t, t + 0.5, over);
  };
  const flute = (t: number, f: number, len: number, vel: number): void => {
    const end = t + len + 0.5;
    const amp = ctx.createGain();
    amp.connect(filter('lowpass', 2400, 0.4, pan(0.08, tuneBus)));
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel, t + 0.12);
    amp.gain.setTargetAtTime(vel * 0.75, t + 0.12, 0.6);
    amp.gain.setTargetAtTime(0, t + len - 0.05, 0.12);
    const o = osc('triangle', f, t, end, amp);
    // Vibrato setzt erst nach einem Moment ein
    const vib = ctx.createGain();
    vib.gain.setValueAtTime(0, t);
    vib.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(len, 0.7));
    vib.connect(o.frequency);
    osc('sine', 4.8, t, end, vib);
  };

  // --- Schlagzeug: leise, leicht verschleppt ---
  const kick = (t: number, vel: number): void => {
    const amp = ctx.createGain();
    amp.connect(master);
    amp.gain.setValueAtTime(vel, t);
    amp.gain.setTargetAtTime(0, t + 0.02, 0.09);
    const o = osc('sine', 120, t, t + 0.6, amp);
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
  };
  const hiss = (t: number, type: BiquadFilterType, f: number, q: number, vel: number, decay: number, p: number, wet = 0): void => {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel, t + 0.004);
    amp.gain.setTargetAtTime(0, t + 0.004, decay);
    const out = pan(p, master);
    amp.connect(out);
    if (wet) out.connect(gain(wet, send));
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.connect(filter(type, f, q, amp));
    src.start(t, rnd() * 0.5, 0.4);
  };

  for (let bar = first; bar < first + bars; bar++) {
    const t0 = (bar - first) * 4 * BEAT;
    const at = (b: number): number => t0 + b * BEAT;
    const [root, ...chord] = LOBBY_CHORDS[bar];
    chord.forEach((n, i) => {
      const f = noteFreq(n);
      const p = (i - 1.5) * 0.3;
      // Leicht gebrochen angeschlagen, zweiter Anschlag leiser vor der Drei
      keys(at(0) + i * 0.022, f, 0.13, BEAT * 2.2, p);
      if (i > 0) keys(at(2.5) + i * 0.014, f, 0.075, BEAT * 1.1, p);
      if (i < 3) pad(at(0), f, BEAT * 4, -p);
    });
    const r = noteFreq(root);
    bass(at(0), r, BEAT * 1.6, 0.13);
    bass(at(2.5), r, BEAT * 0.9, 0.1);
    if (bar % 4 === 3) bass(at(3.5), r * 1.5, BEAT * 0.4, 0.08);

    kick(at(0), 0.26);
    kick(at(2.5), 0.18);
    if (bar % 2) kick(at(1.75), 0.1);
    for (const b of [1, 3]) hiss(at(b) + 0.012, 'bandpass', 1700, 0.9, 0.16, 0.055, 0.06, 0.5);
    // Shaker mit Swing: die Zwischenschläge kommen etwas später
    for (let s = 0; s < 8; s++) hiss(at(s * 0.5 + (s % 2 ? 0.07 : 0)), 'highpass', 6200, 0.5, s % 2 ? 0.085 : 0.045, 0.025, -0.25);
  }
  for (const [bar, beat, n, len] of LOBBY_TUNE) {
    if (bar < first || bar >= first + bars) continue;
    const t = ((bar - first) * 4 + beat) * BEAT + 0.008;
    if (bar < 8) kalimba(t, noteFreq(n), 0.25);
    else flute(t, noteFreq(n), len * BEAT, 0.13);
  }

  return ctx.startRendering();
}

/** Ein Stück mit Ausklang in die Schleife mischen; was über das Ende ragt, landet am Anfang: so ist sie nahtlos. */
export function mixLoop(out: Float32Array, part: Float32Array, at: number): void {
  for (let i = 0; i < part.length; i++) out[(at + i) % out.length] += part[i];
}

/** Die ganze Schleife, Stück für Stück (viel schneller als am Stück, weil immer nur wenige Töne im Speicher sind). */
async function renderLobby(): Promise<AudioBuffer> {
  const rate = L.sampleRate;
  const loop = Math.round(LOBBY_LENGTH * rate);
  const ch = [new Float32Array(loop), new Float32Array(loop)];
  for (let bar = 0; bar < LOBBY_BARS; bar += L.partBars) {
    const part = await renderPart(bar, L.partBars);
    ch.forEach((d, c) => mixLoop(d, part.getChannelData(c), Math.round(bar * 4 * BEAT * rate)));
  }
  let peak = 1e-6;
  for (const d of ch) for (let i = 0; i < loop; i++) peak = Math.max(peak, Math.abs(d[i]));
  const out = new AudioBuffer({ numberOfChannels: 2, length: loop, sampleRate: rate });
  ch.forEach((d, c) => {
    for (let i = 0; i < loop; i++) d[i] /= peak;
    out.copyToChannel(d, c);
  });
  return out;
}

/** Spielt die Lobby-Schleife; darf gewünscht werden, bevor Ton oder Musik bereit sind. */
export class Lobby {
  private buffer: AudioBuffer | null = null;
  private rendering = false;
  private ctx: AudioContext | null = null;
  private src: AudioBufferSourceNode | null = null;
  private amp: GainNode | null = null;
  private wanted = false;
  private volume = 0.8;

  /** Im Hintergrund vorrechnen (braucht noch keine Berührung). */
  async prepare(): Promise<void> {
    if (this.rendering) return;
    this.rendering = true;
    await renderLobby().then(
      (b) => {
        this.buffer = b;
        this.sync();
      },
      (e) => console.warn('Lobby-Musik nicht verfügbar', e),
    );
  }

  attach(ctx: AudioContext): void {
    this.ctx = ctx;
    this.sync();
  }

  setVolume(v: number): void {
    this.volume = v;
    if (this.ctx && this.amp) this.amp.gain.setTargetAtTime(v * L.gain, this.ctx.currentTime, 0.05);
  }

  /** an = sanft einblenden, aus = in fade Sekunden ausblenden; suck: dabei wie ein Tonband abbremsen (vom Riss verschluckt). */
  set(on: boolean, fade: number = L.fadeOut, suck = false): void {
    this.wanted = on;
    this.sync(fade, suck);
  }

  get playing(): boolean {
    return this.src !== null;
  }

  private sync(fade: number = L.fadeOut, suck = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (this.wanted && !this.src && this.buffer) {
      const amp = (this.amp = ctx.createGain());
      amp.gain.setValueAtTime(0, now);
      amp.gain.linearRampToValueAtTime(this.volume * L.gain, now + L.fadeIn);
      amp.connect(ctx.destination);
      const src = (this.src = ctx.createBufferSource());
      src.buffer = this.buffer;
      src.loop = true;
      src.connect(amp);
      src.start();
    } else if (!this.wanted && this.src && this.amp) {
      const g = this.amp.gain;
      const from = g.value;
      g.cancelScheduledValues(now);
      g.setValueAtTime(from, now);
      g.linearRampToValueAtTime(0, now + fade);
      if (suck) {
        this.src.playbackRate.setValueAtTime(1, now);
        this.src.playbackRate.linearRampToValueAtTime(0.25, now + fade);
      }
      this.src.stop(now + fade + 0.05);
      this.src = this.amp = null;
    }
  }
}
