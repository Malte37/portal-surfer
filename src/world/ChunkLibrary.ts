// Lädt und indiziert alle Chunks (src/content/chunks/*.json).
import { checkFairness, type ChunkDef } from './Chunk';

const modules = import.meta.glob<ChunkDef>('../content/chunks/*.json', { eager: true, import: 'default' });

/** Alle Chunk-Dateien, ungeprüft (für den Fairness-Test). */
export const ALL_CHUNKS: ChunkDef[] = Object.values(modules).sort((a, b) => a.id.localeCompare(b.id));

const fair = new WeakMap<ChunkDef, boolean>();

/** Fairness-Prüfung mit Gedächtnis: kostet je Abschnitt ein paar Millisekunden, darum im Menü häppchenweise vorgewärmt. */
export function isFair(c: ChunkDef): boolean {
  let ok = fair.get(c);
  if (ok === undefined) fair.set(c, (ok = checkFairness(c).length === 0));
  return ok;
}

export class ChunkLibrary {
  readonly chunks: ChunkDef[];

  /** borrow: Welt, deren Abschnitte mitbenutzt werden, solange eigene fehlen. */
  constructor(
    readonly world: string,
    all: readonly ChunkDef[] = ALL_CHUNKS,
    borrow?: string,
  ) {
    // Unfaire Chunks werden nie geladen (der Test lässt den Build ohnehin scheitern)
    const own = all.filter((c) => (c.world === world || c.world === 'any') && isFair(c));
    // Geliehene Sonder-Abschnitte (Intro, Atempause) nur, wenn die Welt keine eigenen hat
    const borrowed = borrow ? all.filter((c) => c.world === borrow && isFair(c) && !own.some((o) => special(o) !== '' && special(o) === special(c))) : [];
    this.chunks = [...own, ...borrowed];
  }

  /** Sonder-Abschnitt mit dieser Endung (_intro, _breather), eigene Welt bevorzugt. */
  special(suffix: string): ChunkDef | undefined {
    return this.chunks.find((c) => c.id.endsWith(suffix) && c.world === this.world) ?? this.chunks.find((c) => c.id.endsWith(suffix));
  }

  byId(id: string): ChunkDef | undefined {
    return this.chunks.find((c) => c.id === id);
  }

  /** Portal-Atempause am Rundenende (wird nie zufällig gewählt). */
  get portal(): ChunkDef | undefined {
    return this.chunks.find((c) => c.id.endsWith('_portal'));
  }

  withDifficulty(min: number, max: number): ChunkDef[] {
    return this.chunks.filter((c) => c.difficulty >= min && c.difficulty <= max && !c.id.endsWith('_portal'));
  }
}

function special(c: ChunkDef): string {
  const m = /_(intro|breather|portal)$/.exec(c.id);
  return m ? m[1] : '';
}
