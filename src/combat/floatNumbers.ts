// The floating hit numbers' pool on simulation time (Polish 3): a fixed set of labels, the oldest reused.
import { FLOAT_NUMBERS_MAX, FLOAT_NUMBER_MS } from '../game/config';

/** A plain hit, or the kill (larger, gold). */
export type FloatKind = 'hit' | 'kill';

/** One label of the pool (kept for ever; `live` says whether it shows). */
export interface FloatNumber {
  live: boolean;
  text: string;
  kind: FloatKind;
  /** Screen place in CSS pixels, set once at the start. */
  x: number;
  y: number;
  /** When it ends (simulation time). */
  untilMs: number;
  /** Start order, so a full pool reuses the oldest. */
  order: number;
}

export class FloatNumbers {
  readonly items: readonly FloatNumber[];
  private order = 0;

  constructor(size = FLOAT_NUMBERS_MAX) {
    const items: FloatNumber[] = [];
    for (let i = 0; i < size; i++) {
      items.push({ live: false, text: '', kind: 'hit', x: 0, y: 0, untilMs: 0, order: 0 });
    }
    this.items = items;
  }

  /** Starts a label; the slot it took (a free one, else the oldest). Allocates nothing. */
  add(text: string, kind: FloatKind, x: number, y: number, nowMs: number): number {
    const items = this.items;
    let slot = -1;
    for (let i = 0; i < items.length; i++) {
      if (!items[i].live) {
        slot = i;
        break;
      }
      if (slot < 0 || items[i].order < items[slot].order) slot = i;
    }
    const n = items[slot];
    n.live = true;
    n.text = text;
    n.kind = kind;
    n.x = x;
    n.y = y;
    n.untilMs = nowMs + FLOAT_NUMBER_MS;
    n.order = ++this.order;
    return slot;
  }

  /** Ends every label whose time is over; `onEnd` gets each slot that ended. */
  expire(nowMs: number, onEnd: (slot: number) => void): void {
    const items = this.items;
    for (let i = 0; i < items.length; i++) {
      const n = items[i];
      if (n.live && nowMs >= n.untilMs - 1e-6) {
        n.live = false;
        onEnd(i);
      }
    }
  }

  /** Ends every label at once (the HUD hides, a new world); `onEnd` as in `expire`. */
  clear(onEnd: (slot: number) => void): void {
    this.expire(Infinity, onEnd);
  }

  /** The labels that show now, oldest first (the test API). */
  live(): { text: string; kind: FloatKind }[] {
    return this.items
      .filter((n) => n.live)
      .sort((a, b) => a.order - b.order)
      .map((n) => ({ text: n.text, kind: n.kind }));
  }
}
