// URL-Parameter und FPS-/Statistik-Anzeige.

export interface DebugFlags {
  debug: boolean;
  god: boolean;
  world: string | null;
  chunk: string | null;
  speed: number | null;
  slow: number;
  skipTutorial: boolean;
  /** Start-Dimension. */
  dim: 'A' | 'B';
  /** Boost-Leiste startet voll. */
  boost: boolean;
  /** Run startet kurz vor dieser Runde (0 = normal). */
  round: number;
  /** Nachbearbeitung (Bloom, Blur, Farbsaum) an. */
  fx: boolean;
  /** Kurven/Hügel an. */
  bend: boolean;
}

export function parseDebugFlags(search: string): DebugFlags {
  const p = new URLSearchParams(search);
  const num = (k: string): number | null => {
    const v = p.get(k);
    if (v === null || v.trim() === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const slow = num('slow');
  return {
    debug: p.get('debug') === '1',
    god: p.get('god') === '1',
    world: p.get('world'),
    chunk: p.get('chunk'),
    speed: num('speed'),
    slow: slow !== null && slow > 0 ? Math.min(slow, 4) : 1,
    skipTutorial: p.get('skipTutorial') === '1',
    dim: p.get('dim')?.toUpperCase() === 'B' ? 'B' : 'A',
    boost: p.get('boost') === '1',
    round: Math.max(0, Math.min(20, Math.floor(num('round') ?? 0))),
    fx: p.get('fx') !== '0',
    bend: p.get('bend') !== '0',
  };
}

export const DEBUG: DebugFlags =
  typeof location !== 'undefined' ? parseDebugFlags(location.search) : parseDebugFlags('');

/** Kleines Overlay oben links, aktualisiert 4× pro Sekunde. */
export class DebugOverlay {
  private el: HTMLDivElement;
  private frames = 0;
  private acc = 0;
  fps = 0;
  private extra: Record<string, string | number> = {};

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'debug-overlay';
    parent.appendChild(this.el);
  }

  set(key: string, value: string | number): void {
    this.extra[key] = value;
  }

  update(realDt: number, info: { calls: number; triangles: number; pixelRatio: number }): void {
    this.frames++;
    this.acc += realDt;
    if (this.acc < 0.25) return;
    this.fps = this.frames / this.acc;
    this.frames = 0;
    this.acc = 0;
    let txt = `FPS ${this.fps.toFixed(0)}\nCalls ${info.calls}\nTris ${info.triangles}\nPR ${info.pixelRatio.toFixed(2)}`;
    for (const k in this.extra) txt += `\n${k} ${this.extra[k]}`;
    this.el.textContent = txt;
  }
}
