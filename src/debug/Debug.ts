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
  /** Riss zwischen den Welten (rift=0 aus: Welt wechselt einfach). */
  rift: boolean;
  /** Startanimation durchs Portal (intro=0: sofort mittendrin). */
  intro: boolean;
  /** Großer Dimensionssprung-Effekt (shiftfx=0 aus). */
  shiftFx: boolean;
  /** Automatische Pause bei App-Wechsel (autopause=0 aus). */
  autoPause: boolean;
  /** Power-up beim Start und für alle Kapseln: 0 = Zweites Ich, 1 = Mondsprung, 2 = Phasenriss. */
  power: 0 | 1 | 2 | null;
  /** Seitenwände zum Wandfahren (wallride=0 aus). */
  wallride: boolean;
  /** Uhrwerk-Zahnrad (gear=0: stattdessen normale Wände). */
  gear: boolean;
  /** Spielzeug-Flummi (marble=0: stattdessen eine normale Wand). */
  marble: boolean;
  /** Kipp-Wüste: Strecke rollt wie eine Schraube (roll=0 aus). */
  roll: boolean;
  /** Kipp-Wüste: Wippe (seesaw=0: stattdessen Wand + Hürde). */
  seesaw: boolean;
  /** Dschungel-Tempel: Stachelfalle (trap=0: stattdessen Wände + Hürde). */
  trap: boolean;
  /** Nexus: Krallenschlag (claw=0: stattdessen Wände). */
  claw: boolean;
  /** Lange Hindernisse und Tänzer (long=0 / dancer=0: stattdessen normale Wände). */
  long: boolean;
  dancer: boolean;
  /** Nexus: Armschwung (sweep=0: stattdessen Hürden). */
  sweep: boolean;
  /** Nexus: Augenstrahl auf Spuren, Feuerlinie, Schockwelle, Meteore (=0: einfache Hindernisse), Konter-Tore (=0 aus). */
  laser: boolean;
  cut: boolean;
  wave: boolean;
  meteor: boolean;
  strike: boolean;
  /** Nexus, Phase 3: Schlund (maw=0: stattdessen normale Riss-Wand). */
  maw: boolean;
  /** Easter Eggs (eggs=0 aus). */
  eggs: boolean;
  /** Konter immer in dieser Art (cast=spear|blade|swarm|fist|beam). */
  cast: 'spear' | 'blade' | 'swarm' | 'fist' | 'beam' | null;
  /** Nexus: Endgegner mit Lebensleiste (boss=0 aus). */
  boss: boolean;
  /** Vorspiel zur Startanimation (leadin=0 aus). */
  leadIn: boolean;
  /** Takt-Tore (gates=0 aus). */
  gates: boolean;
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
    rift: p.get('rift') !== '0',
    intro: p.get('intro') !== '0',
    shiftFx: p.get('shiftfx') !== '0',
    autoPause: p.get('autopause') !== '0',
    wallride: p.get('wallride') !== '0',
    gear: p.get('gear') !== '0',
    marble: p.get('marble') !== '0',
    roll: p.get('roll') !== '0',
    seesaw: p.get('seesaw') !== '0',
    trap: p.get('trap') !== '0',
    claw: p.get('claw') !== '0',
    long: p.get('long') !== '0',
    dancer: p.get('dancer') !== '0',
    sweep: p.get('sweep') !== '0',
    laser: p.get('laser') !== '0',
    cut: p.get('cut') !== '0',
    wave: p.get('wave') !== '0',
    meteor: p.get('meteor') !== '0',
    strike: p.get('strike') !== '0',
    maw: p.get('maw') !== '0',
    eggs: p.get('eggs') !== '0',
    cast: (['spear', 'blade', 'swarm', 'fist', 'beam'] as const).find((k) => k === p.get('cast')) ?? null,
    boss: p.get('boss') !== '0',
    leadIn: p.get('leadin') !== '0',
    gates: p.get('gates') !== '0',
    power: (({ echo: 0, moon: 1, phase: 2 }) as Record<string, 0 | 1 | 2>)[p.get('power') ?? ''] ?? null,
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
