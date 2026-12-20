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

export interface MenuInfo {
  freeBest: number;
  worlds: { id: string; name: string; best: number; color: string; colorB: string }[];
}

export class Screens {
  private readonly title: HTMLDivElement;
  private readonly over: HTMLDivElement;
  private readonly swallow: HTMLDivElement;
  private readonly bestEl: HTMLDivElement;
  private readonly levelsEl: HTMLDivElement;
  private onPick: ((world: string | null) => void) | null = null;
  private readonly pauseEl: HTMLDivElement;
  private readonly pauseText: HTMLDivElement;
  private pauseCount = -1;

  constructor(parent: HTMLElement) {
    this.title = document.createElement('div');
    this.title.className = 'screen screen-title hidden';
    this.title.innerHTML = `
      <h1 class="logo">PORTAL<br><span>SURFER</span></h1>
      <div class="title-menu">
        <button class="btn-free">FREIES SPIEL</button>
        <div class="title-best"></div>
        <div class="menu-sub">Alle Welten · zufällige Reihenfolge</div>
        <div class="menu-head">LEVEL</div>
        <div class="menu-levels"></div>
        <div class="title-version">Version ${__BUILD__}</div>
      </div>`;
    this.levelsEl = this.title.querySelector('.menu-levels')!;
    this.title.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation(); // Menü-Tipp nicht als Dimensionssprung werten
      const btn = (e.target as HTMLElement).closest('button');
      if (!btn || !this.onPick) return;
      const pick = this.onPick;
      this.onPick = null;
      pick(btn.dataset.world ?? null);
    });
    this.bestEl = this.title.querySelector('.title-best')!;

    this.swallow = document.createElement('div');
    this.swallow.className = 'swallow hidden';

    this.over = document.createElement('div');
    this.over.className = 'screen screen-over hidden';
    this.pauseEl = document.createElement('div');
    this.pauseEl.className = 'screen screen-pause hidden';
    this.pauseEl.innerHTML = `<h2 class="pause-title">PAUSE</h2><div class="pause-text"></div>`;
    this.pauseText = this.pauseEl.querySelector('.pause-text')!;
    parent.appendChild(this.pauseEl);
    parent.appendChild(this.title);
    parent.appendChild(this.swallow);
    parent.appendChild(this.over);
  }

  /** Startmenü: Freies Spiel (world = null) oder Level einer Welt. */
  showTitle(info: MenuInfo, onPick: (world: string | null) => void): void {
    this.bestEl.textContent = info.freeBest > 0 ? `Rekord ${info.freeBest.toLocaleString('de-DE')}` : '';
    this.levelsEl.innerHTML = info.worlds
      .map(
        (w) => `<button class="btn-level" data-world="${w.id}" style="--wa:${w.color};--wb:${w.colorB}">
          <b>${w.name}</b><span>${w.best > 0 ? `Rekord ${w.best.toLocaleString('de-DE')}` : 'Noch nicht gespielt'}</span></button>`,
      )
      .join('');
    this.onPick = onPick;
    this.title.classList.remove('hidden');
  }

  /** Pause: Tippen startet den Countdown (onResume). */
  showPause(onResume: () => void): void {
    this.pauseCount = -1;
    this.pauseText.className = 'pause-text tap-hint';
    this.pauseText.textContent = 'Tippen zum Weiterspielen';
    this.pauseEl.classList.remove('hidden');
    const handler = (e: Event): void => {
      e.preventDefault();
      e.stopPropagation();
      this.pauseEl.removeEventListener('pointerdown', handler);
      this.setPauseCount(3);
      onResume();
    };
    this.pauseEl.addEventListener('pointerdown', handler);
  }

  setPauseCount(n: number): void {
    if (n === this.pauseCount || n <= 0) return;
    this.pauseCount = n;
    this.pauseText.className = 'pause-text pause-count';
    void this.pauseText.offsetWidth;
    this.pauseText.classList.add('pop');
    this.pauseText.textContent = String(n);
  }

  hidePause(): void {
    this.pauseEl.classList.add('hidden');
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
    this.pauseEl.classList.add('hidden');
  }
}
