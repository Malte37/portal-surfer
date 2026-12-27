// HTML-Overlay-Screens über dem Canvas: Start, Verschlucken, Game Over.

import { TUNING } from '../config/tuning';
export interface RunResult {
  score: number;
  distance: number;
  world: string;
  record: boolean;
  best: number;
  perfects: number;
  maxCombo: number;
  shards: number;
  /** Boss-Level: Stand des Kampfes statt Punkten. */
  fight?: { phase: string; left: number; hits: number; offered: number; time: number };
}

/** Sieg über den Endgegner im Boss-Level. */
export interface VictoryResult {
  boss: string;
  time: number;
  hits: number;
  offered: number;
  crashes: number;
  grade: string;
  record: boolean;
  /** Bisherige Bestzeit (0 = erster Sieg). */
  best: number;
}

/** 161.4 → „2:41,4“ */
export function clockText(s: number): string {
  const t = Math.floor(s * 10);
  const sec = Math.floor(t / 10) % 60;
  return `${Math.floor(t / 600)}:${String(sec).padStart(2, '0')},${t % 10}`;
}

export interface MenuInfo {
  freeBest: number;
  /** Gesammelte Splitter insgesamt. */
  shards: number;
  worlds: { id: string; name: string; nameB: string; best: number; color: string; colorB: string; /** Statt des Punkte-Rekords (Boss-Level). */ note?: string }[];
  /** Kommende Welten (verschlossen). */
  upcoming: readonly string[];
}

export class Screens {
  private readonly title: HTMLDivElement;
  private readonly over: HTMLDivElement;
  private readonly swallow: HTMLDivElement;
  private readonly bestEl: HTMLDivElement;
  private readonly shardsEl: HTMLDivElement;
  private readonly levelsEl: HTMLDivElement;
  private readonly atlasEl: HTMLDivElement;
  private onPick: ((world: string | null) => void) | null = null;
  private readonly pauseEl: HTMLDivElement;
  private readonly pauseText: HTMLDivElement;
  private pauseCount = -1;
  private readonly toast: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.title = document.createElement('div');
    this.title.className = 'screen screen-title hidden';
    this.title.innerHTML = `
      <h1 class="logo">PORTAL<br><span>SURFER</span></h1>
      <div class="title-menu">
        <button class="btn-free">FREIES SPIEL</button>
        <div class="title-best"></div>
        <div class="title-shards"></div>
        <div class="menu-sub">Alle Welten · zufällige Reihenfolge</div>
        <div class="menu-row">
          <button class="btn-atlas" data-action="atlas"><i class="atlas-orb"></i><b>WELTEN</b></button>
          <button class="btn-atlas" data-action="closet"><i class="closet-orb"></i><b>SURFER</b></button>
        </div>
        <div class="title-version">Version ${__BUILD__}</div>
      </div>
      <div class="atlas hidden">
        <div class="atlas-head"><button class="atlas-back" data-action="back">‹</button><h2>WELTEN</h2><div class="atlas-sub">Wähle ein Portal – eine Welt, endlos</div></div>
        <div class="atlas-grid"></div>
      </div>`;
    this.toast = document.createElement('div');
    this.toast.className = 'title-toast';
    this.title.appendChild(this.toast);
    this.levelsEl = this.title.querySelector('.atlas-grid')!;
    this.atlasEl = this.title.querySelector('.atlas')!;
    this.title.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation(); // Menü-Tipp nicht als Dimensionssprung werten
      const btn = (e.target as HTMLElement).closest('button');
      if (!btn && this.onPoke && this.atlasEl.classList.contains('hidden')) this.poke((e.target as HTMLElement).closest('.logo') !== null);
      if (!btn || !this.onPick) return;
      // Welten-Menü auf- und zuklappen (kein Start)
      const action = btn.dataset.action;
      if (action === 'atlas' || action === 'back') {
        this.atlasEl.classList.toggle('hidden', action === 'back');
        this.title.classList.toggle('atlas-open', action === 'atlas');
        return;
      }
      if (action === 'closet') {
        this.title.classList.add('hidden');
        this.onCloset?.();
        return;
      }
      const pick = this.onPick;
      this.onPick = null;
      pick(btn.dataset.world ?? null);
    });
    this.bestEl = this.title.querySelector('.title-best')!;
    this.shardsEl = this.title.querySelector('.title-shards')!;

    this.swallow = document.createElement('div');
    this.swallow.className = 'swallow hidden';

    this.over = document.createElement('div');
    this.over.className = 'screen screen-over hidden';
    this.pauseEl = document.createElement('div');
    this.pauseEl.className = 'screen screen-pause hidden';
    this.pauseEl.innerHTML = `<h2 class="pause-title">PAUSE</h2><div class="pause-text"></div>
      <div class="pause-buttons">
        <button class="btn-again" data-do="resume">WEITER</button>
        <button class="btn-side" data-do="restart">NEUSTART</button>
        <button class="btn-side" data-do="menu">HAUPTMENÜ</button>
      </div>`;
    this.pauseEl.addEventListener('pointerdown', this.pauseTap);
    this.pauseText = this.pauseEl.querySelector('.pause-text')!;
    parent.appendChild(this.pauseEl);
    parent.appendChild(this.title);
    parent.appendChild(this.swallow);
    parent.appendChild(this.over);
  }

  /** Umkleide öffnen. */
  onCloset: (() => void) | null = null;
  /** Easter Eggs im Titelbild: Tipps auf Logo oder Figur. Rückgabe = kurzer Text. */
  onPoke: ((hero: number) => string | null) | null = null;
  private pokes = 0;
  private logoTaps = 0;

  private poke(logo: boolean): void {
    if (logo) {
      const el = this.title.querySelector<HTMLElement>('.logo')!;
      el.classList.remove('wobble');
      void el.offsetWidth;
      el.classList.add('wobble');
      if (++this.logoTaps % TUNING.eggs.logoTaps === 0) {
        const swapped = el.classList.toggle('swapped');
        el.innerHTML = swapped ? 'SURFAL<br><span>PORTER</span>' : 'PORTAL<br><span>SURFER</span>';
      }
      return;
    }
    const text = this.onPoke!(++this.pokes);
    if (!text) return;
    this.toast.textContent = text;
    this.toast.classList.remove('on');
    void this.toast.offsetWidth;
    this.toast.classList.add('on');
  }

  /** Startmenü: Freies Spiel (world = null) oder Level einer Welt. */
  showTitle(info: MenuInfo, onPick: (world: string | null) => void): void {
    this.bestEl.textContent = info.freeBest > 0 ? `Rekord ${info.freeBest.toLocaleString('de-DE')}` : '';
    this.shardsEl.innerHTML = info.shards > 0 ? `<i class="gem"></i>${info.shards.toLocaleString('de-DE')} Splitter` : '';
    this.levelsEl.innerHTML =
      info.worlds
        .map(
          (w, i) => `<button class="world-card" data-world="${w.id}" style="--wa:${w.color};--wb:${w.colorB};--d:${i * 0.06}s">
          <i class="wc-orb"></i><b>${w.name}</b><em>↔ ${w.nameB}</em>
          <span>${w.note ?? (w.best > 0 ? `Rekord ${w.best.toLocaleString('de-DE')}` : 'Neu')}</span></button>`,
        )
        .join('') +
      info.upcoming.map((n, i) => `<div class="world-card locked" style="--d:${(info.worlds.length + i) * 0.06}s"><i class="wc-orb"></i><b>${n}</b><em>Portal noch verschlossen</em><span>Bald</span></div>`).join('');
    this.atlasEl.classList.add('hidden');
    this.title.classList.remove('atlas-open');
    this.onPick = onPick;
    this.title.classList.remove('hidden', 'leave');
  }

  /** Losgespielt: Menü und Logo gleiten weg, dahinter beginnt die Startanimation. */
  leaveTitle(): void {
    this.title.classList.add('leave');
  }

  /** Pause: Weiter (Knopf oder irgendwo tippen) startet den Countdown. */
  showPause(on: { resume(): void; restart(): void; menu(): void }): void {
    this.pauseCount = -1;
    this.onPauseTap = on;
    this.pauseText.className = 'pause-text';
    this.pauseText.textContent = '';
    this.pauseEl.classList.remove('hidden', 'counting');
  }

  private onPauseTap: { resume(): void; restart(): void; menu(): void } | null = null;

  private pauseTap = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
    const on = this.onPauseTap;
    const t = e.target as HTMLElement;
    const act = t.closest<HTMLElement>('button')?.dataset.do;
    // Knapp neben einen Knopf getippt: nichts tun
    if (!on || (!act && t.closest('.pause-buttons'))) return;
    this.onPauseTap = null;
    if (act === 'restart') on.restart();
    else if (act === 'menu') on.menu();
    else {
      this.pauseEl.classList.add('counting');
      this.setPauseCount(3);
      on.resume();
    }
  };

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

  showVictory(r: VictoryResult, onAgain: () => void, onMenu: () => void): void {
    this.over.innerHTML = `
      <div class="win-head"><span>${r.boss}</span><b>BESIEGT</b></div>
      <div class="win-grade g-${r.grade}"><i></i><b>${r.grade}</b></div>
      <div class="win-time">${clockText(r.time)}</div>
      ${r.record ? `<div class="over-record">${r.best > 0 ? 'NEUE BESTZEIT!' : 'ERSTER SIEG!'}</div>` : `<div class="over-best">Bestzeit ${clockText(r.best)}</div>`}
      <div class="over-stats">
        <div><b>${r.hits}/${r.offered}</b><span>Konter</span></div>
        <div><b>${r.crashes}</b><span>Crashes</span></div>
      </div>
      <div class="over-buttons">
        <button class="btn-again">NOCHMAL</button>
        <button class="btn-menu">Menü</button>
      </div>`;
    this.openOver('win', onAgain, onMenu);
  }

  showGameOver(r: RunResult, onAgain: () => void, onMenu: () => void): void {
    const f = r.fight;
    if (f) {
      this.over.innerHTML = `
      <div class="over-head"><div class="over-title">VERSCHLUCKT</div></div>
      <div class="over-phase"><span>${f.phase}</span><b>Noch ${Math.max(1, Math.ceil(f.left * 100))} %</b></div>
      <div class="over-bossbar"><div style="transform:scaleX(${f.left.toFixed(3)})"></div><i></i><i></i></div>
      <div class="over-stats">
        <div><b>${clockText(f.time)}</b><span>Kampfzeit</span></div>
        <div><b>${f.hits}/${f.offered}</b><span>Konter</span></div>
      </div>
      <div class="over-buttons">
        <button class="btn-again">NOCHMAL</button>
        <button class="btn-menu">Menü</button>
      </div>`;
      this.openOver('', onAgain, onMenu);
      return;
    }
    this.over.innerHTML = `
      <div class="over-head">${r.record ? '<div class="over-record">NEUER REKORD!</div>' : '<div class="over-title">VERSCHLUCKT</div>'}</div>
      <div class="over-score">${Math.floor(r.score).toLocaleString('de-DE')}</div>
      <div class="over-stats">
        <div><b>${Math.floor(r.distance)} m</b><span>Distanz</span></div>
        <div><b>${r.perfects}</b><span>Perfect</span></div>
        <div><b>×${r.maxCombo}</b><span>Kombo</span></div>
        <div><b>${r.shards}</b><span>Splitter</span></div>
      </div>
      <div class="over-best">${r.record ? r.world : `Rekord ${r.best.toLocaleString('de-DE')} · ${r.world}`}</div>
      <div class="over-buttons">
        <button class="btn-again">NOCHMAL</button>
        <button class="btn-menu">Menü</button>
      </div>`;
    this.openOver('', onAgain, onMenu);
  }

  private openOver(cls: string, onAgain: () => void, onMenu: () => void): void {
    this.over.classList.toggle('win', cls === 'win');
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
    this.title.classList.remove('leave');
    this.over.classList.add('hidden');
    this.swallow.classList.add('hidden');
    this.swallow.classList.remove('on');
    this.pauseEl.classList.add('hidden');
  }
}
