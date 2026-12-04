// The screen's hold-to-eat timer (Phase 9 part C): pure, stepped once per simulation step.
import { EAT_MS } from '../game/config';
import { isFood } from './food';

/** What the screen sees in one step. */
export interface EatInput {
  /** The place input is held. */
  held: boolean;
  /** The selected slot (0-based) and the item in it (null: empty). */
  slot: number;
  item: number | null;
  /** Eating is possible at all: Adventure, health on, alive, no screen open. */
  allowed: boolean;
  /** The player is at full health. */
  full: boolean;
}

/** `eat`: a piece is eaten now; `notHurt`: the press met full health (once per press). */
export type EatEvent = 'eat' | 'notHurt' | null;

/**
 * Holding the place input with food selected fills the bar over `EAT_MS`; when full the
 * screen submits `eat` and the bar starts again while the input is held. Releasing,
 * another slot or item, or `allowed` going false cancels it. At full health the bar does
 * not start, and `notHurt` comes once per press.
 */
export class EatTimer {
  private elapsedMs = 0;
  private running = false;
  private slot = -1;
  private item: number | null = null;
  private toldThisPress = false;

  /** 0..1 while the bar shows, null otherwise. */
  get progress(): number | null {
    return this.running ? Math.min(1, this.elapsedMs / EAT_MS) : null;
  }

  step(input: EatInput, dtMs: number): EatEvent {
    if (!input.held) {
      this.toldThisPress = false;
      this.cancel();
      return null;
    }
    if (!input.allowed || !isFood(input.item)) {
      this.cancel();
      return null;
    }
    if (this.running && (input.slot !== this.slot || input.item !== this.item)) this.cancel();
    if (input.full) {
      this.cancel();
      if (this.toldThisPress) return null;
      this.toldThisPress = true;
      return 'notHurt';
    }
    if (!this.running) {
      this.running = true;
      this.elapsedMs = 0;
      this.slot = input.slot;
      this.item = input.item;
      return null;
    }
    this.elapsedMs += dtMs;
    if (this.elapsedMs + 1e-6 < EAT_MS) return null;
    this.elapsedMs = 0;
    return 'eat';
  }

  cancel(): void {
    this.running = false;
    this.elapsedMs = 0;
  }
}
