// The radar's scan and draw times of one measurement window (Map 1a): median and 95th
// percentile of each. Pure; nothing is allocated per sample.

/** The radar numbers of a scenario's window, in ms (two decimals). */
export interface RadarTimesSummary {
  scanMed: number;
  scanP95: number;
  drawMed: number;
  drawP95: number;
}

/** Samples kept per kind; a 60 s window at 60 steps draws at most 900 times. */
const CAPACITY = 4096;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** The value at a share of the first `count` sorted samples (nearest rank). */
function atShare(sorted: Float32Array, count: number, share: number): number {
  if (count === 0) return 0;
  return sorted[Math.max(0, Math.ceil(share * count) - 1)];
}

export class RadarTimes {
  private readonly scans = new Float32Array(CAPACITY);
  private readonly draws = new Float32Array(CAPACITY);
  private readonly sorted = new Float32Array(CAPACITY);
  private scanCount = 0;
  private drawCount = 0;

  reset(): void {
    this.scanCount = 0;
    this.drawCount = 0;
  }

  /** One scan, or one step's draws (circle and map together). */
  record(kind: 'scan' | 'draw', ms: number): void {
    if (kind === 'scan') {
      if (this.scanCount < CAPACITY) this.scans[this.scanCount++] = ms;
    } else if (this.drawCount < CAPACITY) {
      this.draws[this.drawCount++] = ms;
    }
  }

  get samples(): number {
    return this.scanCount + this.drawCount;
  }

  private shares(values: Float32Array, count: number): [number, number] {
    const sorted = this.sorted.subarray(0, count);
    sorted.set(values.subarray(0, count));
    sorted.sort();
    return [round2(atShare(sorted, count, 0.5)), round2(atShare(sorted, count, 0.95))];
  }

  /** Median and p95 of scans and draws; null if the window had neither. */
  summary(): RadarTimesSummary | null {
    if (this.samples === 0) return null;
    const [scanMed, scanP95] = this.shares(this.scans, this.scanCount);
    const [drawMed, drawP95] = this.shares(this.draws, this.drawCount);
    return { scanMed, scanP95, drawMed, drawP95 };
  }
}
