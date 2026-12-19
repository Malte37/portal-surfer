// HTML-Overlay-Screens über dem Canvas: Start, Verschlucken, Game Over.

export interface RunResult {
  score: number;
  distance: number;
  world: string;
  record: boolean;
  best: number;
  perfects: number;
  maxCombo: number;
}

export class Screens {
  private readonly title: HTMLDivElement;
  private readonly over: HTMLDivElement;
  private readonly swallow: HTMLDivElement;
  private readonly bestEl: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.title = document.createElement('div');
    this.title.className = 'screen screen-title hidden';
    this.title.innerHTML = `
      <h1 class="logo">PORTAL<br><span>SURFER</span></h1>
      <div class="title-bottom">
        <div class="title-best"></div>
        <p class="tap-hint">Tippen zum Starten</p>
        <div class="title-version">Version ${__BUILD__}</div>
      </div>`;
    this.bestEl = this.title.querySelector('.title-best')!;

    this.swallow = document.createElement('div');
    this.swallow.className = 'swallow hidden';

    this.over = document.createElement('div');
    this.over.className = 'screen screen-over hidden';
    parent.appendChild(this.title);
    parent.appendChild(this.swallow);
    parent.appendChild(this.over);
  }

  showTitle(best: number, onStart: () => void): void {
    this.bestEl.textContent = best > 0 ? `Rekord ${best.toLocaleString('de-DE')}` : '';
    this.title.classList.remove('hidden');
    const handler = (e: Event): void => {
      e.preventDefault();
      e.stopPropagation(); // Start-Tipp nicht als Dimensionssprung werten
      this.title.removeEventListener('pointerdown', handler);
      onStart();
    };
    this.title.addEventListener('pointerdown', handler);
  }

  /** Der Kollaps verschluckt das Bild von unten. */
  showSwallow(): void {
    this.swallow.classList.remove('hidden', 'on');
    void this.swallow.offsetWidth;
    this.swallow.classList.add('on');
  }

  showGameOver(r: RunResult, onAgain: () => void, onMenu: () => void): void {
    this.over.innerHTML = `
      <div class="over-head">${r.record ? '<div class="over-record">NEUER REKORD!</div>' : '<div class="over-title">VERSCHLUCKT</div>'}</div>
      <div class="over-score">${Math.floor(r.score).toLocaleString('de-DE')}</div>
      <div class="over-stats">
        <div><b>${Math.floor(r.distance)} m</b><span>Distanz</span></div>
        <div><b>${r.perfects}</b><span>Perfect</span></div>
        <div><b>×${r.maxCombo}</b><span>Kombo</span></div>
      </div>
      <div class="over-best">${r.record ? r.world : `Rekord ${r.best.toLocaleString('de-DE')} · ${r.world}`}</div>
      <div class="over-buttons">
        <button class="btn-again">NOCHMAL</button>
        <button class="btn-menu">Menü</button>
      </div>`;
    this.over.classList.remove('hidden');
    const again = this.over.querySelector('.btn-again')!;
    const menu = this.over.querySelector('.btn-menu')!;
    again.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onAgain();
    });
    menu.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onMenu();
    });
    // Tipps auf den Hintergrund nicht ans Spiel weitergeben
    this.over.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  hideAll(): void {
    this.title.classList.add('hidden');
    this.over.classList.add('hidden');
    this.swallow.classList.add('hidden');
    this.swallow.classList.remove('on');
  }
}
