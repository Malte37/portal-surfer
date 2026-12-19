// Kleiner, typisierter Event-Bus.

export interface GameEvents {
  crash: void;
  shift: { to: 'A' | 'B' };
  perfect: void;
  worldChange: { world: string };
  gameOver: void;
}

type Handler<T> = (payload: T) => void;

export class Events {
  private handlers: Partial<Record<keyof GameEvents, Handler<never>[]>> = {};

  on<K extends keyof GameEvents>(name: K, fn: Handler<GameEvents[K]>): void {
    let list = this.handlers[name];
    if (!list) {
      list = [];
      this.handlers[name] = list;
    }
    list.push(fn as Handler<never>);
  }

  off<K extends keyof GameEvents>(name: K, fn: Handler<GameEvents[K]>): void {
    const list = this.handlers[name];
    if (!list) return;
    const i = list.indexOf(fn as Handler<never>);
    if (i >= 0) list.splice(i, 1);
  }

  emit<K extends keyof GameEvents>(name: K, payload: GameEvents[K]): void {
    const list = this.handlers[name];
    if (!list) return;
    for (let i = 0; i < list.length; i++) (list[i] as Handler<GameEvents[K]>)(payload);
  }
}
