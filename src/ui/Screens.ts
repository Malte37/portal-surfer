// HTML-Overlay-Screens über dem Canvas.

export class Screens {
  private readonly title: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.title = document.createElement('div');
    this.title.className = 'screen screen-title hidden';
    this.title.innerHTML = `
      <h1 class="logo">PORTAL<br><span>SURFER</span></h1>
      <p class="tap-hint">Tippen zum Starten</p>`;
    parent.appendChild(this.title);
  }

  showTitle(onStart: () => void): void {
    this.title.classList.remove('hidden');
    const handler = (e: Event): void => {
      e.preventDefault();
      e.stopPropagation(); // Start-Tipp nicht als Dimensionssprung werten
      this.title.removeEventListener('pointerdown', handler);
      onStart();
    };
    this.title.addEventListener('pointerdown', handler);
  }

  hideAll(): void {
    this.title.classList.add('hidden');
  }
}
