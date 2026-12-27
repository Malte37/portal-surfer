import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine, UNLOCK_EVENTS } from '../src/audio/AudioEngine';
import { phoneLevel } from '../src/audio/LeadIn';
import { TUNING } from '../src/config/tuning';
import { LOBBY_BARS, LOBBY_CHORDS, LOBBY_LENGTH, LOBBY_TUNE, mixLoop, noteFreq } from '../src/audio/Lobby';

describe('Lobby-Musik', () => {
  it('Noten liegen im Takt und in der Schleife', () => {
    expect(noteFreq('A4')).toBeCloseTo(440);
    expect(noteFreq('C4')).toBeCloseTo(261.63, 1);
    expect(LOBBY_CHORDS).toHaveLength(LOBBY_BARS);
    expect(LOBBY_LENGTH).toBeCloseTo(51.2);
    for (const c of LOBBY_CHORDS.flat()) expect(noteFreq(c)).toBeGreaterThan(40);
    for (const [bar, beat, n, len] of LOBBY_TUNE) {
      expect(bar).toBeLessThan(LOBBY_BARS);
      expect(beat + len).toBeLessThanOrEqual(4.01);
      expect(noteFreq(n)).toBeGreaterThan(400);
    }
  });
  it('Ausklang landet am Anfang der Schleife', () => {
    const out = new Float32Array(4);
    mixLoop(out, new Float32Array([1, 2, 3]), 2);
    expect([...out]).toEqual([3, 0, 1, 2]);
  });
});

describe('Ton freischalten', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** iPhone-Regel: resume() wirkt nur, wenn `allowed` (Finger losgelassen). */
  function setup(): { audio: AudioEngine; fire: (e: string) => void; ctx: () => { state: string } | null; allow: (v: boolean) => void } {
    let allowed = false;
    let ctx: { state: string } | null = null;
    const node = { connect() {}, start() {}, buffer: null };
    class FakeContext {
      state = 'suspended';
      currentTime = 0;
      destination = {};
      constructor() {
        ctx = this;
      }
      createBuffer = (): object => ({});
      createBufferSource = (): object => node;
      resume = (): Promise<void> => (allowed && (this.state = 'running'), Promise.resolve());
      suspend = (): Promise<void> => ((this.state = 'suspended'), Promise.resolve());
    }
    const on = new Map<string, () => void>();
    vi.stubGlobal('window', { AudioContext: FakeContext, addEventListener: (e: string, f: () => void) => on.set(e, f) });
    vi.stubGlobal('navigator', {});
    const audio = new AudioEngine();
    // Tone nicht laden – hier geht es nur um den Kontext
    (audio as unknown as { build: () => void }).build = () => {};
    audio.listen();
    return { audio, fire: (e) => on.get(e)!(), ctx: () => ctx, allow: (v) => (allowed = v) };
  }

  it('hört auch auf das Loslassen des Fingers', () => {
    expect(UNLOCK_EVENTS).toContain('pointerup');
    expect(UNLOCK_EVENTS).toContain('touchend');
    const s = setup();
    s.fire('pointerdown');
    expect(s.ctx()!.state).toBe('suspended');
    s.allow(true);
    s.fire('touchend');
    expect(s.ctx()!.state).toBe('running');
  });
  it('Pause bleibt still, „Weiter“ weckt den Ton', () => {
    const s = setup();
    s.allow(true);
    s.fire('pointerup');
    s.audio.suspend();
    s.fire('pointerup');
    s.audio.watch(5);
    expect(s.ctx()!.state).toBe('suspended');
    s.audio.wake();
    expect(s.ctx()!.state).toBe('running');
  });
  it('Wächter wirft einen eingeschlafenen Kontext wieder an', () => {
    const s = setup();
    s.allow(true);
    s.fire('pointerup');
    s.ctx()!.state = 'interrupted';
    s.audio.watch(5);
    expect(s.ctx()!.state).toBe('running');
  });
});

describe('Gleichmäßige Lautstärke', () => {
  it('misst nur, was ein Handy-Lautsprecher hörbar macht', () => {
    const rate = 32000;
    const tone = (f: number): Float32Array => Float32Array.from({ length: rate }, (_, i) => Math.sin((2 * Math.PI * f * i) / rate));
    expect(phoneLevel(tone(3000), rate, 0, 1)).toBeGreaterThan(0.6);
    expect(phoneLevel(tone(60), rate, 0, 1)).toBeLessThan(0.05);
  });
  it('dämpft die Musik nirgends so weit, dass sie fast verschwindet', () => {
    const M = TUNING.music;
    for (const f of [M.breakFreq, M.riftFreq, M.crashFreq, M.dangerFreq]) expect(f).toBeGreaterThanOrEqual(1000);
    expect(Object.keys(M.trim).sort()).toEqual(Object.keys(M.breakLift).sort());
  });
  it('Vorausplanung passt zum lookAhead von Tone', () => {
    expect(TUNING.music.aheadBreak).toBeGreaterThanOrEqual(TUNING.music.ahead);
  });
});
