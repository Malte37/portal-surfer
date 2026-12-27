// Umkleide-Logik: was gehört dem Spieler, was trägt er, kaufen mit Splittern. Ohne Anzeige, testbar.
import { CATALOG, DEFAULT_LOOK, type Look, type Slot } from '../config/looks';
import type { Save } from './Save';

const key = (slot: Slot, id: string): string => `${slot}:${id}`;

export class Wardrobe {
  constructor(private readonly save: Save) {}

  /** Getragenes Aussehen; Unbekanntes oder nicht (mehr) Besessenes fällt auf den Standard zurück. */
  get look(): Look {
    const l = this.save.data.look;
    const pick = <K extends Slot>(slot: K): Look[K] => (this.owns(slot, l[slot]) ? l[slot] : DEFAULT_LOOK[slot]);
    return { suit: pick('suit'), hood: pick('hood'), board: pick('board') };
  }

  get shards(): number {
    return this.save.data.shards;
  }

  price(slot: Slot, id: string): number {
    return CATALOG[slot].find((x) => x.id === id)?.price ?? Infinity;
  }

  owns(slot: Slot, id: string): boolean {
    return this.price(slot, id) === 0 || (this.price(slot, id) < Infinity && this.save.data.owned.includes(key(slot, id)));
  }

  /** Anziehen und merken (nur, was man besitzt). */
  wear<K extends Slot>(slot: K, id: Look[K]): boolean {
    if (!this.owns(slot, id)) return false;
    this.save.data.look = { ...this.look, [slot]: id };
    this.save.write();
    return true;
  }

  /** Freischalten und gleich anziehen. */
  buy<K extends Slot>(slot: K, id: Look[K]): boolean {
    const price = this.price(slot, id);
    if (this.owns(slot, id) || price > this.shards) return false;
    this.save.data.shards -= price;
    this.save.data.owned.push(key(slot, id));
    return this.wear(slot, id);
  }
}
