// BreathTracker: the screen's breath while the head is under water, and the drowning ticks.
import { BREATH_MS, BREATH_REFILL_MS, DROWN_INTERVAL_MS } from '../game/config';

/** Not saved: a loaded world starts with full breath. No allocation per step. */
export class BreathTracker {
  /** Breath left (ms of immersion). */
  private breathMs = BREATH_MS;
  /** Time spent with breath at 0 since the last tick (ms). */
  private drownMs = 0;

  /** Breath left, 0–1. */
  get fraction(): number {
    return this.breathMs / BREATH_MS;
  }

  /**
   * Advances by `dtMs`; returns how many drowning ticks fell into it (0 or 1 for a
   * simulation step; the bot steps by whole moves). Breath runs down while the head is in
   * water and refills from empty to full in `BREATH_REFILL_MS` outside it.
   */
  step(headInWater: boolean, dtMs: number): number {
    if (!headInWater) {
      this.drownMs = 0;
      if (this.breathMs < BREATH_MS) {
        this.breathMs = Math.min(BREATH_MS, this.breathMs + (dtMs * BREATH_MS) / BREATH_REFILL_MS);
      }
      return 0;
    }
    let left = dtMs;
    if (this.breathMs > 0) {
      const used = Math.min(this.breathMs, left);
      this.breathMs -= used;
      left -= used;
      // The rounding of 60 steps a second must not leave a sliver of breath.
      if (this.breathMs < 1e-6) this.breathMs = 0;
      if (left <= 0) return 0;
    }
    this.drownMs += left;
    // A tick at the interval, allowing the float error of summed 60 Hz steps.
    const ticks = Math.floor((this.drownMs + 1e-6) / DROWN_INTERVAL_MS);
    this.drownMs -= ticks * DROWN_INTERVAL_MS;
    return ticks;
  }

  /** Test tool: breath at a fraction (0–1) of full, as after a dive. */
  set(fraction: number): void {
    this.breathMs = Math.max(0, Math.min(1, fraction)) * BREATH_MS;
    this.drownMs = 0;
  }

  /** Full breath again (respawn, load, teleport). */
  reset(): void {
    this.breathMs = BREATH_MS;
    this.drownMs = 0;
  }
}
