// HUD-Overlay: Kollaps-Leiste, Score, Distanz, Kombo, Tipp-Signal, Popups.

export class Hud {
  private readonly el: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly distEl: HTMLElement;
  private readonly shardEl: HTMLElement;
  private readonly shardNum: HTMLElement;
  private readonly barFill: HTMLDivElement;
  private readonly comboEl: HTMLDivElement;
  private readonly popupEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly flashEl: HTMLDivElement;
  private readonly cueEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly glitchEl: HTMLDivElement;
  private readonly boostEl: HTMLDivElement;
  private readonly boostFill: HTMLDivElement;
  private readonly boostEdge: HTMLDivElement;
  private readonly gainEl: HTMLDivElement;
  /** Pause-Knopf gedrückt. */
  onPause: (() => void) | null = null;
  private readonly bossEl: HTMLElement;
  private readonly bossNameEl: HTMLElement;
  private readonly bossFill: HTMLElement;
  private readonly bossLag: HTMLElement;
  private statsAt = 0;
  private gainSum = 0;
  private gainAt = 0;
  private last = { score: -1, dist: -1, bar: -1, combo: -1, cue: -1, glitch: -1, boost: -1, bstate: '' };

  constructor(parent: HTMLElement) {
    this.glitchEl = div('collapse-glitch');
    this.cueEl = div('tap-cue');
    this.flashEl = div('shift-flash');
    this.el = div('hud hidden');
    this.el.innerHTML = `
      <div class="hud-top">
        <div class="collapse-bar"><div class="collapse-fill"></div></div>
        <div class="hud-score">0</div>
        <div class="hud-row"><span class="hud-dist">0 m</span><span class="hud-shards"><i></i><b>0</b></span></div>
        <div class="hud-gain"></div>
      </div>
      <div class="hud-boss"><div class="boss-name"></div><div class="boss-bar"><div class="boss-lag"></div><div class="boss-fill"></div><i></i><i></i></div></div>
      <div class="hud-combo"></div>
      <div class="hud-power"><div class="power-name"></div><div class="power-bar"><div class="power-fill"></div></div></div>
      <button class="hud-pause" aria-label="Pause"><span></span><span></span></button>
      <div class="hud-boost"><div class="boost-hint">WISCH RUNTER ↓</div><div class="boost-bar"><div class="boost-fill"></div></div><div class="boost-label">BOOST</div></div>`;
    this.scoreEl = this.el.querySelector('.hud-score')!;
    const pauseBtn = this.el.querySelector<HTMLButtonElement>('.hud-pause')!;
    pauseBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation(); // kein Dimensionssprung
      this.onPause?.();
    });
    this.distEl = this.el.querySelector('.hud-dist')!;
    this.shardEl = this.el.querySelector('.hud-shards')!;
    this.shardNum = this.shardEl.querySelector('b')!;
    this.barFill = this.el.querySelector('.collapse-fill')!;
    this.comboEl = this.el.querySelector('.hud-combo')!;
    this.boostEl = this.el.querySelector('.hud-boost')!;
    this.boostFill = this.el.querySelector('.boost-fill')!;
    this.boostEdge = div('boost-edge');
    this.gainEl = this.el.querySelector('.hud-gain')!;
    this.powerEl = this.el.querySelector('.hud-power')!;
    this.powerName = this.el.querySelector('.power-name')!;
    this.powerFill = this.el.querySelector('.power-fill')!;
    this.bossEl = this.el.querySelector('.hud-boss')!;
    this.bossNameEl = this.el.querySelector('.boss-name')!;
    this.bossFill = this.el.querySelector('.boss-fill')!;
    this.bossLag = this.el.querySelector('.boss-lag')!;
    this.hintEl = div('tap-hint-run');
    this.hintEl.textContent = 'TIPPEN!';
    this.popupEl = div('popup');
    this.bannerEl = div('phase-banner');
    for (const e of [this.glitchEl, this.boostEdge, this.cueEl, this.flashEl, this.el, this.hintEl, this.bannerEl, this.popupEl]) parent.appendChild(e);
  }

  show(visible: boolean): void {
    this.el.classList.toggle('hidden', !visible);
    this.glitchEl.classList.toggle('hidden', !visible);
    if (!visible) {
      this.boostEdge.classList.remove('on');
      this.bannerEl.className = 'phase-banner';
      this.popupEl.className = 'popup';
      this.gainEl.classList.remove('on');
      this.setCue(0, '#fff');
      this.setHint(false, '#fff');
    }
  }

  /** Gesammelte Splitter (nur bei Änderung aufrufen). */
  setShards(n: number): void {
    this.shardNum.textContent = String(n);
    this.shardEl.classList.toggle('on', n > 0);
  }

  /** clock: Boss-Level zeigt die Kampfzeit (s) statt Punkten. */
  setStats(score: number, distance: number, collapse: number, clock = -1): void {
    this.el.classList.toggle('clock', clock >= 0);
    // Zahlen nur 10× pro Sekunde: jede Änderung zeichnet den Text samt Leuchten neu
    const now = performance.now();
    const due = now - this.statsAt >= 100 || score < this.last.score;
    if (due) this.statsAt = now;
    const s = Math.floor(clock >= 0 ? clock : score);
    if (due && s !== this.last.score) {
      this.last.score = s;
      this.scoreEl.textContent = clock >= 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : thousands(s);
    }
    const d = Math.floor(distance);
    if (due && d !== this.last.dist) {
      this.last.dist = d;
      this.distEl.textContent = `${d} m`;
    }
    const b = Math.round(collapse);
    if (b !== this.last.bar) {
      this.last.bar = b;
      this.barFill.style.transform = `scaleX(${b / 100})`;
      this.barFill.classList.toggle('danger', b < 30);
    }
    // Kollaps-Glitch am unteren Rand: je näher, desto höher
    const g = Math.round(Math.max(0, 1 - collapse / 100) * 25) / 25;
    if (g !== this.last.glitch) {
      this.last.glitch = g;
      this.glitchEl.style.height = `${8 + g * 34}vh`;
      this.glitchEl.style.opacity = `${0.35 + g * 0.65}`;
    }
  }

  /** Punkte-Gewinn leuchtet kurz unter dem Score auf (statt Text-Einblendung). Kurz hintereinander wird summiert. */
  gain(points: number): void {
    if (points <= 0) return;
    const now = performance.now();
    this.gainSum = now - this.gainAt < 700 ? this.gainSum + points : points;
    this.gainAt = now;
    const g = this.gainEl;
    g.textContent = `+${Math.round(this.gainSum).toLocaleString('de-DE')}`;
    g.classList.remove('on');
    void g.offsetWidth;
    g.classList.add('on');
    this.scoreEl.classList.remove('bump');
    void this.scoreEl.offsetWidth;
    this.scoreEl.classList.add('bump');
  }

  private readonly powerEl: HTMLElement;
  private readonly powerName: HTMLElement;
  private readonly powerFill: HTMLElement;
  private powerKind = -2;
  private powerPct = -1;

  /** Aktives Power-up: Name in seiner Farbe und ablaufende Leiste (kind −1 = keins). */
  setPower(kind: number, name: string, color: string, fraction: number): void {
    if (kind !== this.powerKind) {
      this.powerKind = kind;
      this.powerEl.classList.toggle('on', kind >= 0);
      this.powerName.textContent = name;
      this.powerEl.style.setProperty('--pw', color);
    }
    const pct = Math.round(fraction * 100);
    if (pct !== this.powerPct) {
      this.powerPct = pct;
      this.powerFill.style.transform = `scaleX(${pct / 100})`;
    }
  }

  /** Boost-Leiste unten: voll = pulsiert, aktiv = läuft leer, Bildrand glüht Lime. */
  setBoost(value: number, active: boolean, hint: boolean): void {
    const v = Math.round(value * 100);
    if (v !== this.last.boost) {
      this.last.boost = v;
      this.boostFill.style.transform = `scaleX(${v / 100})`;
    }
    const st = active ? 'active' : v >= 100 ? (hint ? 'full hint' : 'full') : '';
    if (st !== this.last.bstate) {
      this.last.bstate = st;
      this.boostEl.className = `hud-boost ${st}`;
      this.boostEdge.classList.toggle('on', active);
    }
  }

  private bossName: string | null = null;

  /** Lebensleiste des Endgegners (name null = weg). hit: Leiste zuckt. */
  setBoss(name: string | null, hp: number, hit = false): void {
    const el = this.bossEl;
    if (name !== this.bossName) {
      this.bossName = name;
      el.classList.toggle('on', name !== null);
      this.el.classList.toggle('has-boss', name !== null);
      if (name) this.bossNameEl.textContent = name;
    }
    if (!name) return;
    this.bossFill.style.transform = this.bossLag.style.transform = `scaleX(${Math.max(0, hp).toFixed(3)})`;
    el.classList.toggle('dead', hp <= 0);
    if (!hit) return;
    el.classList.remove('hit');
    void el.offsetWidth;
    el.classList.add('hit');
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

  private hintKey = '';

  setHint(on: boolean, color: string, text = 'TIPPEN!'): void {
    const key = on ? color + text : '';
    if (key === this.hintKey) return;
    this.hintKey = key;
    this.hintEl.classList.toggle('on', on);
    if (!on) return;
    this.hintEl.textContent = text;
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

  /** Großer Auftritt quer übers Bild (Phasen des Bosskampfs, Sieg). */
  banner(small: string, big: string, cls = ''): void {
    const b = this.bannerEl;
    this.popupEl.className = 'popup';
    b.innerHTML = `<span>${small}</span><b>${big}</b>`;
    b.className = 'phase-banner';
    void b.offsetWidth;
    b.classList.add('on');
    if (cls) b.classList.add(cls);
  }

  /** Wut des Endgegners färbt seine Leiste (0..1, grob gerastert). */
  setFury(k: number): void {
    const v = Math.round(k * 10);
    if (v === this.furyStep) return;
    this.furyStep = v;
    this.bossEl.classList.toggle('angry', v >= 4);
    this.bossEl.classList.toggle('furious', v >= 8);
  }
  private furyStep = -1;

  flashCrash(): void {
    this.el.classList.remove('crash-flash');
    void this.el.offsetWidth;
    this.el.classList.add('crash-flash');
  }
}

/** 12345 → 12.345 (toLocaleString ist auf dem iPhone teuer). */
function thousands(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+$)/g, '.');
}

function div(cls: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}
