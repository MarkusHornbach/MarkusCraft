// The cells of a story's dark area (Trial 1d): which are lit, dark or home, and the ways through them.
import { DARK_GRID_MAX, MURKLING_LIGHT_GAP } from '../game/config';
import { type CreatureGround, inGround } from '../creatures/ground';
import { type CreatureWorld, isStandingCell } from '../creatures/creaturePhysics';
import { safeLight } from './safeLight';

/** Cell flags: a creature one cell tall stands here; the cell is in safe light; it is home. */
const STAND = 1;
const SAFE = 2;
const HOME = 4;
/** The cell above is free: a step up or down passes over this one. */
const HEAD = 8;

/** A cell without a way (`homeAt`, `huntAt`), and no cell at all (`cellAt`). */
export const NO_WAY = -1;

/** Half the box of a Murkling and a little more, for a straight way past a lit cell. */
const SIDE = 0.32;
/** Step of the straight-way check (blocks). */
const LINE_STEP = 0.4;

/** Cells of the box around a ground: what its grid holds. */
export function gridCells(ground: CreatureGround): number {
  let n = 1;
  for (let k = 0; k < 3; k++) {
    const lo = Math.min(...ground.map((b) => b.from[k]));
    const hi = Math.max(...ground.map((b) => b.to[k]));
    n *= hi - lo + 1;
  }
  return n;
}

/**
 * A grid over the box around the area. `rebuild` works everything out from the blocks and the
 * light; it and `hunt` use arrays made once, so neither allocates.
 */
export class DarkGrid {
  readonly x0: number;
  readonly y0: number;
  readonly z0: number;
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  private readonly flags: Uint8Array;
  /** Steps to the nearest home cell, dark cells never through a lit one; `NO_WAY`: none. */
  private readonly home: Int16Array;
  /** Steps out of the light to the nearest dark cell. */
  private readonly out: Int16Array;
  /** Steps to the nearest hunted player through dark cells. */
  private readonly prey: Int16Array;
  /** The pocket (connected dark cells with a home) of a dark cell, or `NO_WAY`. */
  private readonly pocket: Int16Array;
  private readonly queue: Int32Array;
  /** The home cells, `homes[0 .. homeCount − 1]`. */
  readonly homes: Int32Array;
  homeCount = 0;
  pockets = 0;

  constructor(readonly ground: CreatureGround) {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const b of ground) {
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], b.from[k]);
        hi[k] = Math.max(hi[k], b.to[k]);
      }
    }
    [this.x0, this.y0, this.z0] = lo;
    this.sx = hi[0] - lo[0] + 1;
    this.sy = hi[1] - lo[1] + 1;
    this.sz = hi[2] - lo[2] + 1;
    const n = this.sx * this.sy * this.sz;
    if (!(n > 0 && n <= DARK_GRID_MAX)) throw new Error('a dark area is empty or too large');
    this.flags = new Uint8Array(n);
    this.home = new Int16Array(n);
    this.out = new Int16Array(n);
    this.prey = new Int16Array(n).fill(NO_WAY);
    this.pocket = new Int16Array(n);
    this.queue = new Int32Array(n);
    this.homes = new Int32Array(n);
  }

  xOf(i: number): number {
    return this.x0 + (i % this.sx);
  }

  zOf(i: number): number {
    return this.z0 + (Math.floor(i / this.sx) % this.sz);
  }

  yOf(i: number): number {
    return this.y0 + Math.floor(i / (this.sx * this.sz));
  }

  private index(x: number, y: number, z: number): number {
    const gx = x - this.x0;
    const gy = y - this.y0;
    const gz = z - this.z0;
    if (gx < 0 || gy < 0 || gz < 0 || gx >= this.sx || gy >= this.sy || gz >= this.sz) return -1;
    return gx + (gz + gy * this.sz) * this.sx;
  }

  /** The standing cell at (x, y, z), or `NO_WAY`. */
  cellAt(x: number, y: number, z: number): number {
    const i = this.index(x, y, z);
    return i >= 0 && this.flags[i] & STAND ? i : NO_WAY;
  }

  /** The standing cell under feet at (x, y, z), at most `down` cells lower; `NO_WAY`: none. */
  under(x: number, y: number, z: number, down: number): number {
    const bx = Math.floor(x);
    const by = Math.floor(y + 1e-6);
    const bz = Math.floor(z);
    for (let d = 0; d <= down; d++) {
      const i = this.cellAt(bx, by - d, bz);
      if (i >= 0) return i;
    }
    return NO_WAY;
  }

  isLit(i: number): boolean {
    return (this.flags[i] & SAFE) !== 0;
  }

  isHome(i: number): boolean {
    return (this.flags[i] & HOME) !== 0;
  }

  homeWay(i: number): number {
    return this.home[i];
  }

  /** Cells from a lit cell to the nearest dark one, home or not; 0 in the dark, `NO_WAY`: none. */
  outOfLight(i: number): number {
    return this.out[i];
  }

  preyWay(i: number): number {
    return this.prey[i];
  }

  pocketOf(i: number): number {
    return this.pocket[i];
  }

  /** The cell one step from `i` in direction `d` (0–3), at most one up or down; or −1. */
  private step(i: number, d: number): number {
    const { sx, sz, flags } = this;
    const gx = i % sx;
    const gz = Math.floor(i / sx) % sz;
    let j = i;
    if (d === 0) {
      if (gx + 1 >= sx) return -1;
      j++;
    } else if (d === 1) {
      if (gx === 0) return -1;
      j--;
    } else if (d === 2) {
      if (gz + 1 >= sz) return -1;
      j += sx;
    } else {
      if (gz === 0) return -1;
      j -= sx;
    }
    if (flags[j] & STAND) return j;
    const layer = sx * sz;
    if (flags[i] & HEAD && j + layer < flags.length && flags[j + layer] & STAND) return j + layer;
    if (j >= layer && (flags[j - layer] & (STAND | HEAD)) === (STAND | HEAD)) return j - layer;
    return -1;
  }

  /** Works out every cell from the world now; `day`: sky light counts. */
  rebuild(world: CreatureWorld, day: boolean): void {
    const { flags, sx, sy, sz, x0, y0, z0, ground } = this;
    let i = 0;
    for (let y = y0; y < y0 + sy; y++) {
      for (let z = z0; z < z0 + sz; z++) {
        for (let x = x0; x < x0 + sx; x++, i++) {
          flags[i] = 0;
          if (!inGround(ground, x, y, z) || !isStandingCell(world, x, y, z, 1)) continue;
          flags[i] = STAND;
          if (safeLight(world.lightAt?.(x, y, z) ?? 0, day)) flags[i] |= SAFE;
          if (!world.isSolidAt(x, y + 1, z)) flags[i] |= HEAD;
        }
      }
    }
    this.findHomes();
    this.findWays();
    this.prey.fill(NO_WAY);
  }

  /** Home: a dark cell at least `MURKLING_LIGHT_GAP` from every lit standing cell. */
  private findHomes(): void {
    const { flags } = this;
    for (let i = 0; i < flags.length; i++)
      if ((flags[i] & (STAND | SAFE)) === STAND) flags[i] |= HOME;
    const r = MURKLING_LIGHT_GAP - 1;
    for (let i = 0; i < flags.length; i++) {
      if (!(flags[i] & SAFE)) continue;
      const x = this.xOf(i);
      const y = this.yOf(i);
      const z = this.zOf(i);
      for (let dy = -r; dy <= r; dy++) {
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy + dz * dz >= MURKLING_LIGHT_GAP * MURKLING_LIGHT_GAP) continue;
            const j = this.index(x + dx, y + dy, z + dz);
            if (j >= 0) flags[j] &= ~HOME;
          }
        }
      }
    }
    this.homeCount = 0;
    for (let i = 0; i < flags.length; i++) if (flags[i] & HOME) this.homes[this.homeCount++] = i;
  }

  /** The ways home and the pockets: first through the dark, then out of the light. */
  private findWays(): void {
    const { flags, home, pocket, queue } = this;
    home.fill(NO_WAY);
    pocket.fill(NO_WAY);
    // Pockets: each home not reached yet floods its connected dark cells.
    this.pockets = 0;
    for (let h = 0; h < this.homeCount; h++) {
      if (pocket[this.homes[h]] !== NO_WAY) continue;
      const id = this.pockets++;
      let head = 0;
      let tail = 0;
      pocket[this.homes[h]] = id;
      queue[tail++] = this.homes[h];
      while (head < tail) {
        const i = queue[head++];
        for (let d = 0; d < 4; d++) {
          const j = this.step(i, d);
          if (j < 0 || flags[j] & SAFE || pocket[j] !== NO_WAY) continue;
          pocket[j] = id;
          queue[tail++] = j;
        }
      }
    }
    let tail = 0;
    for (let h = 0; h < this.homeCount; h++) {
      home[this.homes[h]] = 0;
      queue[tail++] = this.homes[h];
    }
    this.flood(home, tail, false);
    // Out of the light, from every dark cell: also a corner too small to be a home.
    const { out } = this;
    out.fill(NO_WAY);
    tail = 0;
    for (let i = 0; i < flags.length; i++) {
      if ((flags[i] & (STAND | SAFE)) !== STAND) continue;
      out[i] = 0;
      queue[tail++] = i;
    }
    this.flood(out, tail, true);
  }

  /**
   * Fills `way` from the queue's first `tail` cells in steps of one, through lit cells
   * only (`lit`) or dark ones only.
   */
  private flood(way: Int16Array, tail: number, lit: boolean): void {
    const { flags, queue } = this;
    let head = 0;
    while (head < tail) {
      const i = queue[head++];
      for (let d = 0; d < 4; d++) {
        const j = this.step(i, d);
        if (j < 0 || way[j] !== NO_WAY || ((flags[j] & SAFE) !== 0) !== lit) continue;
        way[j] = way[i] + 1;
        queue[tail++] = j;
      }
    }
  }

  /** Starts a new hunt: `addPrey` for each hunted player's cell, then `endHunt`. */
  beginHunt(): void {
    this.prey.fill(NO_WAY);
    this.preyTail = 0;
  }
  private preyTail = 0;

  addPrey(i: number): void {
    if (this.prey[i] !== NO_WAY) return;
    this.prey[i] = 0;
    this.queue[this.preyTail++] = i;
  }

  endHunt(): void {
    this.flood(this.prey, this.preyTail, false);
  }

  /**
   * The next cell down `way` from `i` (`'home'`, `'out'` or `'prey'`), as far along it as a straight line
   * from (x, z) allows; `i` itself at the end of the way or without one.
   */
  ahead(kind: 'home' | 'out' | 'prey', i: number, x: number, z: number): number {
    const way = kind === 'home' ? this.home : kind === 'out' ? this.out : this.prey;
    if (way[i] <= 0) return i;
    let at = i;
    let best = NO_WAY;
    for (let n = 0; n < 6; n++) {
      let next = NO_WAY;
      for (let d = 0; d < 4; d++) {
        const j = this.step(at, d);
        if (j >= 0 && way[j] !== NO_WAY && way[j] < way[at]) {
          next = j;
          break;
        }
      }
      if (next === NO_WAY) break;
      at = next;
      if (best === NO_WAY || this.clearLine(i, x, z, this.xOf(at) + 0.5, this.zOf(at) + 0.5))
        best = at;
      else break;
    }
    return best === NO_WAY ? i : best;
  }

  /**
   * Whether a creature in cell `i` at (x, z) walks straight to (tx, tz) over cells one step up or
   * down at most; from a dark cell never beside a lit one.
   */
  clearLine(i: number, x: number, z: number, tx: number, tz: number): boolean {
    const lit = this.isLit(i);
    const dx = tx - x;
    const dz = tz - z;
    const length = Math.sqrt(dx * dx + dz * dz);
    const steps = Math.ceil(length / LINE_STEP);
    let y = this.yOf(i);
    for (let n = 1; n <= steps; n++) {
      const px = x + (dx * n) / steps;
      const pz = z + (dz * n) / steps;
      const mid = this.level(Math.floor(px), y, Math.floor(pz));
      if (mid < 0 || (!lit && this.isLit(mid))) return false;
      for (let k = 0; k < 4; k++) {
        const side = this.level(
          Math.floor(px + (k & 1 ? SIDE : -SIDE)),
          y,
          Math.floor(pz + (k & 2 ? SIDE : -SIDE)),
        );
        if (side < 0 || (!lit && this.isLit(side))) return false;
      }
      y = this.yOf(mid);
    }
    return true;
  }

  /** The standing cell of a column at height `y`, one above or one below; or −1. */
  private level(x: number, y: number, z: number): number {
    const same = this.cellAt(x, y, z);
    if (same >= 0) return same;
    const up = this.cellAt(x, y + 1, z);
    return up >= 0 ? up : this.cellAt(x, y - 1, z);
  }
}
