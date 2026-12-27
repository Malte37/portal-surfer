// Umkleide: Anzug, Kopf und Board aussuchen. Oben steht die echte Figur (3D), unten die Auswahl.
// Antippen = anziehen, alles ist frei.
import { BOARDS, CATALOG, SUITS, type HoodId, type Look, type Slot } from '../config/looks';
import type { Save } from '../save/Save';

export interface ClosetHooks {
  /** Kamera auf diesen Teil der Figur richten. */
  view(slot: Slot): void;
  /** Aussehen an der Figur zeigen. */
  dress(look: Look): void;
  /** Figur drehen (rad). */
  turn(rad: number): void;
  sound(): void;
  close(): void;
}

const TABS: readonly [Slot, string][] = [['suit', 'ANZUG'], ['hood', 'KOPF'], ['board', 'BOARD']];
const css = (n: number): string => '#' + n.toString(16).padStart(6, '0');

/** Kopfform mit Schmuck als kleines Zeichen. */
const HOOD_ART: Record<HoodId, string> = {
  tails: '<path d="M13 17C6 15 3 21 4 30c3-5 6-6 10-6zM35 17c7-2 10 4 9 13-3-5-6-6-10-6z"/>',
  cat: '<path d="M11 21 10 6l12 7zM37 21 38 6l-12 7z"/>',
  horns: '<path d="M13 18C5 15 4 9 7 3c1 5 5 7 11 9zM35 18c8-3 9-9 6-15-1 5-5 7-11 9z"/>',
  phones: '<path d="M8 26a16 16 0 0 1 32 0" fill="none" stroke="currentColor" stroke-width="3.4"/><rect x="4" y="23" width="8" height="13" rx="4"/><rect x="36" y="23" width="8" height="13" rx="4"/>',
  bunny: '<path d="M16 16C11 8 12 1 16 0c4 0 6 8 6 14zM32 16c0-7 1-13 5-14 5 0 8 5 9 10-3-3-6-3-7 0-1 2-3 4-7 4z"/>',
  crown: '<path d="M13 13 11 1l7 5 6-6 6 6 7-5-2 12z"/>',
};
const hoodSvg = (id: HoodId): string => `<svg viewBox="0 -2 48 50">${HOOD_ART[id]}<circle cx="24" cy="29" r="15"/><ellipse class="face" cx="24" cy="30" rx="10" ry="9.5"/><circle class="eye" cx="20" cy="30" r="2.1"/><circle class="eye" cx="28" cy="30" r="2.1"/></svg>`;

function boardSvg(shape: readonly (readonly [number, number])[]): string {
  const half = (s: number): string => shape.map(([x, z]) => `${(24 + s * x * 18).toFixed(1)},${(24 + z * 18).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 48 48"><polygon points="${half(-1)}"/><polygon class="dim" points="${half(1)}"/></svg>`;
}

export class Closet {
  private readonly el = document.createElement('div');
  private readonly grid: HTMLElement;
  private readonly name: HTMLElement;
  private slot: Slot = 'suit';
  private dragX: number | null = null;

  constructor(parent: HTMLElement, private readonly save: Save, private readonly on: ClosetHooks) {
    this.el.className = 'closet hidden';
    this.el.innerHTML = `
      <div class="closet-top"><button class="atlas-back" data-do="back" aria-label="Zurück">‹</button><h2>SURFER</h2></div>
      <div class="closet-stage"></div>
      <div class="closet-panel">
        <div class="closet-tabs">${TABS.map(([s, n]) => `<button data-tab="${s}">${n}</button>`).join('')}</div>
        <div class="closet-grid"></div>
        <div class="closet-foot"><div class="closet-name"></div><button class="closet-done" data-do="back">FERTIG</button></div>
      </div>`;
    this.grid = this.el.querySelector('.closet-grid')!;
    this.name = this.el.querySelector('.closet-name')!;
    // Alle Karten einmal anlegen; danach ändern sich nur Klassen (das Loslassen des Fingers schaltet den Ton frei)
    const icon = (slot: Slot, i: number): string => {
      if (slot === 'hood') return hoodSvg(CATALOG.hood[i].id);
      if (slot === 'board') return boardSvg(BOARDS[i].shape);
      const s = SUITS[i];
      return `<i class="swatch" style="--l:${css(s.light)};--d:${css(s.dark)};--a:${css(s.glowA)};--b:${css(s.glowB)}"></i>`;
    };
    this.grid.innerHTML = TABS.map(([slot]) => CATALOG[slot].map((it, i) => `<button class="look-card" data-slot="${slot}" data-id="${it.id}">${icon(slot, i)}</button>`).join('')).join('');
    this.el.addEventListener('pointerdown', this.down);
    this.el.addEventListener('pointermove', (e) => {
      if (this.dragX === null) return;
      this.on.turn((e.clientX - this.dragX) * 0.012);
      this.dragX = e.clientX;
    });
    for (const n of ['pointerup', 'pointercancel']) this.el.addEventListener(n, () => (this.dragX = null));
    parent.appendChild(this.el);
  }

  show(): void {
    this.el.classList.remove('hidden');
    this.open('suit');
  }

  hide(): void {
    this.el.classList.add('hidden');
    this.dragX = null;
  }

  private open(slot: Slot): void {
    this.slot = slot;
    this.on.view(slot);
    this.refresh();
  }

  private down = (e: PointerEvent): void => {
    e.preventDefault();
    e.stopPropagation(); // kein Dimensionssprung
    const btn = (e.target as HTMLElement).closest('button');
    if (!btn) {
      if ((e.target as HTMLElement).closest('.closet-stage')) this.dragX = e.clientX;
      return;
    }
    const { tab, slot, id } = btn.dataset;
    if (btn.dataset.do === 'back') {
      this.on.sound();
      this.hide();
      this.on.close();
    } else if (tab) {
      this.on.sound();
      this.open(tab as Slot);
    } else if (slot && id) {
      this.on.sound();
      this.save.wear(slot as Slot, id as Look[Slot]);
      this.on.dress(this.save.data.look);
      this.refresh();
    }
  };

  private refresh(): void {
    const id = this.save.data.look[this.slot];
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-tab]')) b.classList.toggle('on', b.dataset.tab === this.slot);
    this.grid.classList.toggle('three', CATALOG[this.slot].length <= 6);
    for (const c of this.grid.children as HTMLCollectionOf<HTMLElement>) {
      const here = c.dataset.slot === this.slot;
      c.classList.toggle('hidden', !here);
      c.classList.toggle('on', here && c.dataset.id === id);
    }
    this.name.textContent = CATALOG[this.slot].find((x) => x.id === id)?.name ?? '';
  }
}
