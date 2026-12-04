// The highest feet height of a player's poses over the last seconds: the host's cap of a
// guest's reported fall (Phase 9 part B2, plan 6.12). Pure, no allocation per pose.

/** Buckets of one second each; one more than the window, so a full window is covered. */
const BUCKET_MS = 1000;

export class PeakWindow {
  private readonly peaks: Float64Array;
  private readonly starts: Float64Array;

  constructor(private readonly windowMs: number) {
    const count = Math.ceil(windowMs / BUCKET_MS) + 1;
    this.peaks = new Float64Array(count).fill(-Infinity);
    this.starts = new Float64Array(count).fill(-Infinity);
  }

  /** A pose's feet height at a time. */
  note(nowMs: number, y: number): void {
    const start = Math.floor(nowMs / BUCKET_MS) * BUCKET_MS;
    const n = this.peaks.length;
    const i = (((start / BUCKET_MS) % n) + n) % n;
    if (this.starts[i] !== start) {
      this.starts[i] = start;
      this.peaks[i] = y;
    } else if (y > this.peaks[i]) {
      this.peaks[i] = y;
    }
  }

  /** The highest height noted within the window before `nowMs`; −Infinity without any. */
  peak(nowMs: number): number {
    let best = -Infinity;
    const oldest = nowMs - this.windowMs - BUCKET_MS;
    for (let i = 0; i < this.peaks.length; i++) {
      if (this.starts[i] > oldest && this.peaks[i] > best) best = this.peaks[i];
    }
    return best;
  }

  /** Forgets everything (a fresh member). */
  clear(): void {
    this.peaks.fill(-Infinity);
    this.starts.fill(-Infinity);
  }
}
