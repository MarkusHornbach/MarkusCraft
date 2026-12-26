// The dark of a journey along the fire road (Story 3 A4): how long the old picture stands and when the new one shows. Pure.
import { ROAD_FADE_MAX_MS, ROAD_FADE_MS } from './config';

/** How the last journey of this page went (test API). */
export interface JourneyReport {
  /** From the answer to the picture's return. */
  readonly ms: number;
  /** Chunks still to load or draw when it returned. */
  readonly pending: number;
}

/**
 * One journey, on the wall clock: the player stands at the target at once, but the old picture is
 * kept while the screen darkens over it; then the new ground loads and is drawn in the dark.
 */
export class Journey {
  /** A picture with all of the ground was drawn, in the dark. */
  private drawn = false;

  constructor(
    private readonly startMs: number,
    /** The longest dark; `Infinity` for a test page, whose machine draws slowly. */
    private readonly maxMs: number = ROAD_FADE_MAX_MS,
  ) {}

  /** The screen still darkens: draw nothing new. */
  holdsPicture(nowMs: number): boolean {
    return nowMs - this.startMs < ROAD_FADE_MS;
  }

  /** After each frame, with what is left to load: the report once the picture may return, else null. */
  afterFrame(nowMs: number, pending: number): JourneyReport | null {
    const ms = nowMs - this.startMs;
    if (ms < this.maxMs) {
      if (this.holdsPicture(nowMs) || pending > 0) {
        this.drawn = false;
        return null;
      }
      if (!this.drawn) {
        this.drawn = true;
        return null;
      }
    }
    return { ms, pending };
  }
}
