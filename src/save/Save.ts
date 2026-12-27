// localStorage: Rekorde, Aussehen, Einstellungen. Versioniert.
import { cleanLook, DEFAULT_LOOK, type Look, type Slot } from '../config/looks';

export interface SaveData {
  version: 1;
  bestScore: number;
  /** Rekord je Welt im Level-Modus. */
  bestByWorld: Record<string, number>;
  bestDistance: number;
  furthestWorld: number;
  /** Umkleide: getragenes Aussehen. */
  look: Look;
  tutorialDone: boolean;
  /** Erfolgreiche erzwungene Dimensionswechsel (für den „TIPPEN!“-Hinweis). */
  hintShifts: number;
  /** Geschaffte Stachelfallen (für den „SPRINGEN!“-Hinweis). */
  hintJumps: number;
  /** Bester Sieg im Boss-Level: Kampfzeit (s) und beste Note. */
  bossBest: { time: number; grade: string } | null;
  bossWins: number;
  settings: { music: number; sfx: number; reduceFlashes: boolean; noShake: boolean; quality: 'auto' | 'high' | 'low' };
}

export const SAVE_KEY = 'portalSurfer.v1';

export function defaultSave(): SaveData {
  return {
    version: 1,
    bestScore: 0,
    bestByWorld: {},
    bestDistance: 0,
    furthestWorld: 0,
    look: { ...DEFAULT_LOOK },
    tutorialDone: false,
    hintShifts: 0,
    hintJumps: 0,
    bossBest: null,
    bossWins: 0,
    settings: { music: 0.8, sfx: 0.8, reduceFlashes: false, noShake: false, quality: 'auto' },
  };
}

/** Liest gespeicherte Daten; bei unbekannter Version oder Fehler Standardwerte. */
export function parseSave(raw: string | null): SaveData {
  const d = defaultSave();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw) as Partial<SaveData>;
    if (!o || o.version !== 1) return d;
    const bestByWorld = { ...(o.bestByWorld ?? {}) };
    // Der Nexus ist ein Boss-Level: dort zählt die Kampfzeit, alte Punkte-Rekorde sind hinfällig
    delete bestByWorld.nexus;
    // Früher gab es Splitter zum Sammeln
    delete (o as { shards?: number }).shards;
    return { ...d, ...o, bestByWorld, look: cleanLook(o.look), settings: { ...d.settings, ...(o.settings ?? {}) } };
  } catch {
    return d;
  }
}

export class Save {
  data: SaveData;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null) {
    this.data = parseSave(this.safeGet());
  }

  private safeGet(): string | null {
    try {
      return this.storage?.getItem(SAVE_KEY) ?? null;
    } catch {
      return null;
    }
  }

  write(): void {
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Privater Modus o. Ä.: ohne Speichern weiterspielen
    }
  }

  /** Teil anziehen und merken. */
  wear<K extends Slot>(slot: K, id: Look[K]): void {
    this.data.look = cleanLook({ ...this.data.look, [slot]: id });
    this.write();
  }

  /** Rekord des Modus: freies Spiel oder Level einer Welt. */
  best(levelWorld: string | null): number {
    return levelWorld ? (this.data.bestByWorld[levelWorld] ?? 0) : this.data.bestScore;
  }

  /** Level-Run eintragen, true bei neuem Rekord dieser Welt. */
  submitLevel(world: string, score: number, distance: number): boolean {
    const d = this.data;
    const prev = d.bestByWorld[world] ?? 0;
    d.bestByWorld[world] = Math.max(prev, Math.floor(score));
    d.bestDistance = Math.max(d.bestDistance, Math.floor(distance));
    this.write();
    return score > prev;
  }

  /** Endgegner im Boss-Level besiegt: true bei neuer Bestzeit. */
  submitBoss(time: number, grade: string): boolean {
    const d = this.data;
    const old = d.bossBest;
    const record = !old || time < old.time;
    const better = !old || 'SABC'.indexOf(grade) < 'SABC'.indexOf(old.grade);
    d.bossBest = { time: record ? time : old.time, grade: better ? grade : old.grade };
    d.bossWins++;
    this.write();
    return record;
  }

  /** Trägt einen Run ein, gibt true zurück bei neuem Score-Rekord. */
  submitRun(score: number, distance: number, world: number): boolean {
    const d = this.data;
    const record = score > d.bestScore;
    d.bestScore = Math.max(d.bestScore, Math.floor(score));
    d.bestDistance = Math.max(d.bestDistance, Math.floor(distance));
    d.furthestWorld = Math.max(d.furthestWorld, world);
    this.write();
    return record;
  }
}
