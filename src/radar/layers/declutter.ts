// The overlap rule of the circle and the map (Map 1a): symbols are placed by priority, then
// distance, then key; one that covers a placed symbol too much shrinks or is left out.
import { MAP_OVERLAP_SHARE, MAP_SHRINK } from '../../game/config';

/** The smallest radius a shrunk symbol keeps (CSS px): readability (AC4.1) beats room. */
export const MAP_SYMBOL_MIN_PX = 3.5;

/**
 * Places up to `capacity` symbols. Fill the inputs with `set`, then `run`; the results are
 * `scale` (1, the shrink, or 0: left out) and `radius` (the drawn radius) per symbol. The
 * arrays are scratch space sized once (grown when a frame needs more); the loop allocates
 * nothing per symbol.
 */
export class Declutter {
  x = new Float64Array(0);
  y = new Float64Array(0);
  r = new Float64Array(0);
  priority = new Int32Array(0);
  dist = new Float64Array(0);
  /** A number per key (the layer's catalogue index): the third tie-breaker. */
  key = new Int32Array(0);
  scale = new Float64Array(0);
  radius = new Float64Array(0);
  private order = new Int32Array(0);
  private placed = new Int32Array(0);
  count = 0;

  /** Starts a frame of at most `capacity` symbols. */
  reset(capacity: number): void {
    if (capacity > this.x.length) {
      const n = Math.max(capacity, this.x.length * 2, 16);
      this.x = new Float64Array(n);
      this.y = new Float64Array(n);
      this.r = new Float64Array(n);
      this.priority = new Int32Array(n);
      this.dist = new Float64Array(n);
      this.key = new Int32Array(n);
      this.scale = new Float64Array(n);
      this.radius = new Float64Array(n);
      this.order = new Int32Array(n);
      this.placed = new Int32Array(n);
    }
    this.count = 0;
  }

  /** Adds a symbol; returns its index. */
  add(x: number, y: number, r: number, priority: number, dist: number, key: number): number {
    const i = this.count++;
    this.x[i] = x;
    this.y[i] = y;
    this.r[i] = r;
    this.priority[i] = priority;
    this.dist[i] = dist;
    this.key[i] = key;
    return i;
  }

  /** Whether symbol i would be placed with radius `r` against the `n` already placed. */
  private clear(i: number, r: number, n: number): boolean {
    for (let p = 0; p < n; p++) {
      const j = this.placed[p];
      const rj = this.radius[j];
      const dx = this.x[i] - this.x[j];
      const dy = this.y[i] - this.y[j];
      const overlap = r + rj - Math.sqrt(dx * dx + dy * dy);
      if (overlap > MAP_OVERLAP_SHARE * Math.min(r, rj)) return false;
    }
    return true;
  }

  run(): void {
    const n = this.count;
    for (let i = 0; i < n; i++) this.order[i] = i;
    // A total order (position last), so the result never depends on the order of input.
    this.order.subarray(0, n).sort((a, b) => {
      return (
        this.priority[a] - this.priority[b] ||
        this.dist[a] - this.dist[b] ||
        this.key[a] - this.key[b] ||
        this.x[a] - this.x[b] ||
        this.y[a] - this.y[b]
      );
    });
    let placed = 0;
    for (let k = 0; k < n; k++) {
      const i = this.order[k];
      const r = this.r[i];
      const small = Math.max(MAP_SYMBOL_MIN_PX, r * MAP_SHRINK);
      if (this.clear(i, r, placed)) {
        this.scale[i] = 1;
        this.radius[i] = r;
      } else if (small < r && this.clear(i, small, placed)) {
        this.scale[i] = small / r;
        this.radius[i] = small;
      } else {
        this.scale[i] = 0;
        this.radius[i] = 0;
        continue;
      }
      this.placed[placed++] = i;
    }
  }
}
