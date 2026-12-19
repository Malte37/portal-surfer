// HUD-Overlay: Kollaps-Leiste, Score, Distanz, Kombo, Tipp-Signal, Popups.

export class Hud {
  private readonly el: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly distEl: HTMLDivElement;
  private readonly barFill: HTMLDivElement;
  private readonly comboEl: HTMLDivElement;
  private readonly popupEl: HTMLDivElement;
  private readonly flashEl: HTMLDivElement;
  private readonly cueEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly glitchEl: HTMLDivElement;
  private last = { score: -1, dist: -1, bar: -1, combo: -1, cue: -1, glitch: -1 };

  constructor(parent: HTMLElement) {
    this.glitchEl = div('collapse-glitch');
    this.cueEl = div('tap-cue');
    this.flashEl = div('shift-flash');
    this.el = div('hud hidden');
    this.el.innerHTML = `
      <div class="hud-top">
        <div class="collapse-bar"><div class="collapse-fill"></div></div>
        <div class="hud-score">0</div>
        <div class="hud-dist">0 m</div>
      </div>
      <div class="hud-combo"></div>`;
    this.scoreEl = this.el.querySelector('.hud-score')!;
    this.distEl = this.el.querySelector('.hud-dist')!;
    this.barFill = this.el.querySelector('.collapse-fill')!;
    this.comboEl = this.el.querySelector('.hud-combo')!;
    this.hintEl = div('tap-hint-run');
    this.hintEl.textContent = 'TIPPEN!';
    this.popupEl = div('popup');
    for (const e of [this.glitchEl, this.cueEl, this.flashEl, this.el, this.hintEl, this.popupEl]) parent.appendChild(e);
  }

  show(visible: boolean): void {
    this.el.classList.toggle('hidden', !visible);
    this.glitchEl.classList.toggle('hidden', !visible);
    if (!visible) {
      this.setCue(0, '#fff');
      this.setHint(false, '#fff');
    }
  }

  setStats(score: number, distance: number, collapse: number): void {
    const s = Math.floor(score);
    if (s !== this.last.score) {
      this.last.score = s;
      this.scoreEl.textContent = s.toLocaleString('de-DE');
    }
    const d = Math.floor(distance);
    if (d !== this.last.dist) {
      this.last.dist = d;
      this.distEl.textContent = `${d} m`;
    }
    const b = Math.round(collapse);
    if (b !== this.last.bar) {
      this.last.bar = b;
      this.barFill.style.width = `${b}%`;
      this.barFill.classList.toggle('danger', b < 30);
    }
    // Kollaps-Glitch am unteren Rand: je näher, desto höher
    const g = Math.round(Math.max(0, 1 - collapse / 100) * 100) / 100;
    if (g !== this.last.glitch) {
      this.last.glitch = g;
      this.glitchEl.style.height = `${8 + g * 34}vh`;
      this.glitchEl.style.opacity = `${0.35 + g * 0.65}`;
    }
  }

  setCombo(n: number): void {
    if (n === this.last.combo) return;
    this.last.combo = n;
    this.comboEl.textContent = n > 1 ? `×${n}` : '';
    this.comboEl.classList.remove('bump');
    void this.comboEl.offsetWidth;
    if (n > 1) this.comboEl.classList.add('bump');
  }

  /** Bildrand glüht in der Zielfarbe: „jetzt tippen“. */
  setCue(intensity: number, color: string): void {
    const v = Math.round(intensity * 20) / 20;
    if (v === this.last.cue) return;
    this.last.cue = v;
    this.cueEl.style.setProperty('--cue', color);
    this.cueEl.style.opacity = `${v}`;
  }

  setHint(on: boolean, color: string): void {
    this.hintEl.classList.toggle('on', on);
    this.hintEl.style.color = color;
  }

  /** Farbsaum am Bildrand beim Dimensionssprung. */
  flashShift(color: string, strong = false): void {
    const f = this.flashEl;
    f.style.setProperty('--flash', color);
    f.classList.remove('on', 'strong');
    void f.offsetWidth;
    f.classList.add('on');
    if (strong) f.classList.add('strong');
  }

  /** Kurzer Text in der Bildmitte (PERFECT, GERETTET …). */
  popup(text: string, cls: string): void {
    const p = this.popupEl;
    p.textContent = text;
    p.className = 'popup';
    void p.offsetWidth;
    p.classList.add('on', cls);
  }

  flashCrash(): void {
    this.el.classList.remove('crash-flash');
    void this.el.offsetWidth;
    this.el.classList.add('crash-flash');
  }
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}
