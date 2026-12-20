// Object-Pool: verhindert Allokationen im Game-Loop.

export class Pool<T> {
  private free: T[] = [];
  readonly active: T[] = [];

  constructor(private readonly create: () => T, prefill = 0) {
    for (let i = 0; i < prefill; i++) this.free.push(create());
  }

  acquire(): T {
    const item = this.free.pop() ?? this.create();
    this.active.push(item);
    return item;
  }

  release(item: T): void {
    const i = this.active.indexOf(item);
    if (i < 0) return;
    // Swap-Remove statt splice
    const last = this.active.length - 1;
    this.active[i] = this.active[last];
    this.active.pop();
    this.free.push(item);
  }

  /** Alle Objekte (aktiv und frei), z. B. für einen Weltwechsel. */
  each(fn: (item: T) => void): void {
    for (const it of this.active) fn(it);
    for (const it of this.free) fn(it);
  }

  releaseAll(): void {
    while (this.active.length) this.free.push(this.active.pop()!);
  }
}
