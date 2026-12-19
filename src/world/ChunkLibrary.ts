// Lädt und indiziert alle Chunks (src/content/chunks/*.json).
import { checkFairness, type ChunkDef } from './Chunk';

const modules = import.meta.glob<ChunkDef>('../content/chunks/*.json', { eager: true, import: 'default' });

/** Alle Chunk-Dateien, ungeprüft (für den Fairness-Test). */
export const ALL_CHUNKS: ChunkDef[] = Object.values(modules).sort((a, b) => a.id.localeCompare(b.id));

export class ChunkLibrary {
  readonly chunks: ChunkDef[];

  constructor(world: string, all: readonly ChunkDef[] = ALL_CHUNKS) {
    // Unfaire Chunks werden nie geladen (der Test lässt den Build ohnehin scheitern)
    this.chunks = all.filter((c) => (c.world === world || c.world === 'any') && checkFairness(c).length === 0);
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
