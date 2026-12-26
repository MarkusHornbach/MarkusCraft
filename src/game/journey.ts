// The dark of a journey along the fire road (Story 3 A4): how long the old picture stands and when the new one shows. Pure.
import { ROAD_FADE_MAX_MS, ROAD_FADE_MS, ROAD_FRAME_MAX_MS } from './config';

/** How the last journey of this page went (test API). */
export interface JourneyReport {
  /** From the first frame of the dark to the picture's return. */
  readonly ms: number;
  /** Chunks still to load or draw when it returned. */
  readonly pending: number;
}

/**
 * One journey, on the wall clock: the player stands at the target at once, but the old picture is
 * kept while the screen darkens over it; then the new ground loads and is drawn in the dark. The clock
 * starts with the first frame, as the darkening does.
 */
export class Journey {
  private startMs: number | null = null;
  private lastMs = 0;
  /** What counts for the longest dark: a hidden tab, which loads nothing, adds one frame. */
  private loadingMs = 0;
  /** A picture with all of the ground was drawn, in the dark. */
  private drawn = false;

  constructor(
    /** The longest dark; `Infinity` for a test page, whose machine draws slowly. */
    private readonly maxMs: number = ROAD_FADE_MAX_MS,
  ) {}

  /** The screen still darkens: draw nothing new. */
  holdsPicture(nowMs: number): boolean {
    return this.startMs === null || nowMs - this.startMs < ROAD_FADE_MS;
  }

  /** After each frame, with what is left to load: the report once the picture may return, else null. */
  afterFrame(nowMs: number, pending: number): JourneyReport | null {
    if (this.startMs === null) {
      this.startMs = nowMs;
      this.lastMs = nowMs;
    }
    this.loadingMs += Math.min(nowMs - this.lastMs, ROAD_FRAME_MAX_MS);
    this.lastMs = nowMs;
    const report = { ms: nowMs - this.startMs, pending };
    if (this.loadingMs >= this.maxMs) return report;
    if (this.holdsPicture(nowMs) || pending > 0) {
      this.drawn = false;
      return null;
    }
    if (this.drawn) return report;
    this.drawn = true;
    return null;
  }
}
