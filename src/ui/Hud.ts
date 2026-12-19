// HUD-Overlay (vorläufig: Distanz, Crashs).

export class Hud {
  private readonly el: HTMLDivElement;
  private readonly dist: HTMLDivElement;
  private readonly crashes: HTMLDivElement;
  private readonly popupEl: HTMLDivElement;
  private readonly flashEl: HTMLDivElement;
  private lastDist = -1;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'hud hidden';
    this.el.innerHTML = `<div class="hud-dist">0 m</div><div class="hud-crashes"></div>`;
    this.dist = this.el.querySelector('.hud-dist')!;
    this.crashes = this.el.querySelector('.hud-crashes')!;
    this.flashEl = document.createElement('div');
    this.flashEl.className = 'shift-flash';
    this.popupEl = document.createElement('div');
    this.popupEl.className = 'popup';
    parent.appendChild(this.flashEl);
    parent.appendChild(this.el);
    parent.appendChild(this.popupEl);
  }

  show(visible: boolean): void {
    this.el.classList.toggle('hidden', !visible);
  }

  setDistance(m: number): void {
    const v = Math.floor(m);
    if (v === this.lastDist) return;
    this.lastDist = v;
    this.dist.textContent = `${v} m`;
  }

  setCrashes(n: number): void {
    this.crashes.textContent = n > 0 ? `💥 ${n}` : '';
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
    void this.el.offsetWidth; // Animation neu starten
    this.el.classList.add('crash-flash');
  }
}
