// HUD-Overlay (vorläufig: Distanz, Crashs).

export class Hud {
  private readonly el: HTMLDivElement;
  private readonly dist: HTMLDivElement;
  private readonly crashes: HTMLDivElement;
  private lastDist = -1;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'hud hidden';
    this.el.innerHTML = `<div class="hud-dist">0 m</div><div class="hud-crashes"></div>`;
    this.dist = this.el.querySelector('.hud-dist')!;
    this.crashes = this.el.querySelector('.hud-crashes')!;
    parent.appendChild(this.el);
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

  flashCrash(): void {
    this.el.classList.remove('crash-flash');
    void this.el.offsetWidth; // Animation neu starten
    this.el.classList.add('crash-flash');
  }
}
