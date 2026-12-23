// A HUD notice that lives for a time on the simulation clock, which restarts with every world.
import type { Shown } from '../text/text';

/**
 * The clock of a world (`Game.nowMs`) restarts at 0 when a world loads. A notice stamped with
 * the old clock must therefore not outlive the load: it is valid only from its start to
 * start + duration, so a clock that went back before the start ends it.
 */
export class TimedNotice {
  private text: Shown | null = null;
  private startMs = 0;
  private durationMs = 0;

  show(text: Shown, nowMs: number, durationMs: number): void {
    this.text = text;
    this.startMs = nowMs;
    this.durationMs = durationMs;
  }

  /** The text to show at `nowMs`, or null. */
  at(nowMs: number): Shown | null {
    if (this.text === null) return null;
    if (nowMs < this.startMs || nowMs > this.startMs + this.durationMs) return null;
    return this.text;
  }

  reset(): void {
    this.text = null;
  }
}
