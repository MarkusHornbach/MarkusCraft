// The cells of a story's dark area (Trial 1d): which are lit, dark or home, and the ways through them.
import {
  CHUNK_SIZE,
  DARK_EDGE_MIN,
  DARK_GRID_BUDGET,
  DARK_GRID_MAX,
  MURKLING_LIGHT_GAP,
  WORLD_HEIGHT,
} from '../game/config';
import { type CreatureGround, inGround } from '../creatures/ground';
import type { CreatureWorld } from '../creatures/creaturePhysics';
import { toChunkCoord } from '../world/chunk';
import { safeLight } from './safeLight';

/** Cell flags, worked out: a creature may stand here; the cell is in safe light; it is home. */
const STAND = 1;
const SAFE = 2;
const HOME = 4;
/** The cell above is free: a step up or down passes over this one. */
const HEAD = 8;
/** As read from the world: safe by block light; safe by day; a creature one cell tall fits. */
const LAMP = 16;
const SKY = 32;
const FITS = 64;
/** The lowest standing cell of a column at the edge of the box (`onFoot`). */
const EDGE = 128;
/** What a read writes; the rest is worked out from it. */
const READ = HEAD | LAMP | SKY | FITS;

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

/** The four cells beside a block. */
const BESIDE = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Everything known of the area at one time. The grid has two: one in use, one being built. */
interface Cells {
  readonly flags: Uint8Array;
  /** Steps to the nearest home cell, dark cells never through a lit one; `NO_WAY`: none. */
  readonly home: Int16Array;
  /** Steps out of the light to the nearest dark cell. */
  readonly out: Int16Array;
  /** The pocket (connected dark cells with a home) of a dark cell, or `NO_WAY`. */
  readonly pocket: Int16Array;
  /** The home cells, `homes[0 .. homeCount − 1]`, ascending. */
  readonly homes: Int32Array;
  homeCount: number;
  pockets: number;
}

function cellsOf(n: number): Cells {
  return {
    flags: new Uint8Array(n),
    home: new Int16Array(n).fill(NO_WAY),
    out: new Int16Array(n).fill(NO_WAY),
    pocket: new Int16Array(n).fill(NO_WAY),
    homes: new Int32Array(n),
    homeCount: 0,
    pockets: 0,
  };
}

/** The steps of a build, in order. */
const Phase = {
  IDLE: 0,
  /** The changed chunks' columns are read from the world. */
  READ: 1,
  /** `onFoot`: the cells one can walk to from the edge of the box. */
  FOOT: 2,
  /** Home cells: what lies too near a lit cell is none. */
  HOMES: 3,
  POCKETS: 4,
  WAYS_HOME: 5,
  WAYS_OUT: 6,
} as const;
type Phase = (typeof Phase)[keyof typeof Phase];

/** Every cell nearer than `MURKLING_LIGHT_GAP` to a lit one, as steps on the three axes. */
const GAP: readonly (readonly [number, number, number])[] = (() => {
  const out: [number, number, number][] = [];
  const r = MURKLING_LIGHT_GAP - 1;
  for (let dy = -r; dy <= r; dy++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++)
        if (dx * dx + dy * dy + dz * dz < MURKLING_LIGHT_GAP * MURKLING_LIGHT_GAP)
          out.push([dx, dy, dz]);
  return out;
})();

/**
 * A grid over the box around the area. After a change only the changed chunks' columns are read
 * again, and all work is spread over ticks (Story 3 H3): `note` finds the changes, `work` does
 * at most a budget of it, and the old grid answers until the new one is whole. Neither
 * allocates, nor does `hunt`. `onFoot`: only cells one can walk to from the edge of the box
 * count, so no roof, no tree and no closed room.
 */
export class DarkGrid {
  readonly x0: number;
  readonly y0: number;
  readonly z0: number;
  readonly sx: number;
  readonly sy: number;
  readonly sz: number;
  private live: Cells;
  private next: Cells;
  /** Steps to the nearest hunted player through dark cells. */
  private readonly prey: Int16Array;
  /** The queue of a hunt, and that of a build, which goes on over ticks. */
  private readonly huntQueue: Int32Array;
  private readonly queue: Int32Array;
  /** Cells of the box that belong to the ground; null: all. */
  private readonly inside: Uint8Array | null;

  /** The chunks the box lies in: the stamp last seen, whether to read again, read in this build. */
  private readonly cx0: number;
  private readonly cz0: number;
  private readonly cnx: number;
  private readonly seen: Float64Array;
  private readonly dirty: Uint8Array;
  private readonly done: Uint8Array;

  private phase: Phase = Phase.IDLE;
  /** Day at the last build's start; whether a whole grid exists. */
  private day: boolean | null = null;
  private known = false;
  /** Whether what was read differs from before (else the old answers stay right). */
  private altered = false;
  /** The standing cells of the build, ascending, and the place in the phase's list. */
  private readonly fits: Int32Array;
  private fitCount = 0;
  private cursor = 0;
  private head = 0;
  private tail = 0;
  /** READ: the chunk being read (−1: none) and its next column. */
  private reading = -1;
  private column = 0;
  /** FOOT: where the component being walked starts in the queue, its edge columns so far. */
  private start = 0;
  private edges = 0;

  /** Counters: cells read so far, work done in the last tick and the most in one. */
  cellsRead = 0;
  spent = 0;
  spentMax = 0;

  constructor(
    readonly ground: CreatureGround,
    private readonly onFoot = false,
  ) {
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
    this.live = cellsOf(n);
    this.next = cellsOf(n);
    this.prey = new Int16Array(n).fill(NO_WAY);
    this.huntQueue = new Int32Array(n);
    this.queue = new Int32Array(n);
    this.fits = new Int32Array(n);
    this.inside = null;
    if (ground.length > 1) {
      const inside = new Uint8Array(n);
      for (let i = 0; i < n; i++)
        inside[i] = inGround(ground, this.xOf(i), this.yOf(i), this.zOf(i)) ? 1 : 0;
      this.inside = inside;
    }
    this.cx0 = toChunkCoord(this.x0);
    this.cz0 = toChunkCoord(this.z0);
    this.cnx = toChunkCoord(hi[0]) - this.cx0 + 1;
    const chunks = this.cnx * (toChunkCoord(hi[2]) - this.cz0 + 1);
    this.seen = new Float64Array(chunks).fill(-1);
    this.dirty = new Uint8Array(chunks);
    this.done = new Uint8Array(chunks);
  }

  get homes(): Int32Array {
    return this.live.homes;
  }

  get homeCount(): number {
    return this.live.homeCount;
  }

  get pockets(): number {
    return this.live.pockets;
  }

  /** Whether the grid in use is up to date: worked out, and no change waits. */
  get whole(): boolean {
    return this.known && this.phase === Phase.IDLE && !this.waiting();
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

  /** The index of a cell of the box, or −1. */
  index(x: number, y: number, z: number): number {
    const gx = x - this.x0;
    const gy = y - this.y0;
    const gz = z - this.z0;
    if (gx < 0 || gy < 0 || gz < 0 || gx >= this.sx || gy >= this.sy || gz >= this.sz) return -1;
    return gx + (gz + gy * this.sz) * this.sx;
  }

  /** The standing cell at (x, y, z), or `NO_WAY`. */
  cellAt(x: number, y: number, z: number): number {
    const i = this.index(x, y, z);
    return i >= 0 && this.live.flags[i] & STAND ? i : NO_WAY;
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
    return (this.live.flags[i] & SAFE) !== 0;
  }

  isHome(i: number): boolean {
    return (this.live.flags[i] & HOME) !== 0;
  }

  homeWay(i: number): number {
    return this.live.home[i];
  }

  /** Cells from a lit cell to the nearest dark one, home or not; 0 in the dark, `NO_WAY`: none. */
  outOfLight(i: number): number {
    return this.live.out[i];
  }

  preyWay(i: number): number {
    return this.prey[i];
  }

  pocketOf(i: number): number {
    return this.live.pocket[i];
  }

  /**
   * The cell one step from `i` in direction `d` (0–3), at most one up or down; or −1. `kind`:
   * the flag a cell to stand on has (`STAND`, or `FITS` before `onFoot` is worked out).
   */
  private step(i: number, d: number, flags: Uint8Array, kind: number): number {
    const { sx, sz } = this;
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
    if (flags[j] & kind) return j;
    const layer = sx * sz;
    if (flags[i] & HEAD && j + layer < flags.length && flags[j + layer] & kind) return j + layer;
    if (j >= layer && (flags[j - layer] & (kind | HEAD)) === (kind | HEAD)) return j - layer;
    return -1;
  }

  // --- building (Story 3 H3) -------------------------------------------------------------

  private waiting(): boolean {
    for (let c = 0; c < this.dirty.length; c++) if (this.dirty[c]) return true;
    return false;
  }

  /** Forgets everything: the next build reads the whole area again. */
  forget(): void {
    this.seen.fill(-1);
    this.dirty.fill(0);
    this.phase = Phase.IDLE;
    this.known = false;
  }

  /** Whether every chunk of the area is loaded and lit. */
  loaded(world: CreatureWorld): boolean {
    if (!world.changedAt || !world.lightAt) return false;
    for (let c = 0; c < this.seen.length; c++)
      if (world.changedAt(this.cx0 + (c % this.cnx), this.cz0 + Math.floor(c / this.cnx)) < 0)
        return false;
    return true;
  }

  /** Looks for changed chunks; false while one of the area's is not loaded and lit. */
  note(world: CreatureWorld): boolean {
    if (!world.changedAt || !world.lightAt) return false;
    const { seen, dirty, cnx } = this;
    for (let c = 0; c < seen.length; c++) {
      const at = world.changedAt(this.cx0 + (c % cnx), this.cz0 + Math.floor(c / cnx));
      if (at < 0) return false;
      if (at === seen[c]) continue;
      seen[c] = at;
      dirty[c] = 1;
    }
    return true;
  }

  /**
   * Does at most `budget` cells of work after `note` (a cell read, or one looked at in a later
   * phase, costs one); `day`: sky light counts. True when a build came to its end: the new
   * grid answers from now on. Without a change it does nothing.
   */
  work(world: CreatureWorld, day: boolean, budget = DARK_GRID_BUDGET): boolean {
    this.spent = 0;
    if (this.phase === Phase.IDLE) {
      if (this.known && day === this.day && !this.waiting()) return false;
      this.begin(day);
    }
    let left = budget;
    while (left > 0) {
      const before = this.phase;
      switch (this.phase) {
        case Phase.READ:
          left = this.read(world, left);
          break;
        case Phase.FOOT:
          left = this.walk(left);
          break;
        case Phase.HOMES:
          left = this.keepOff(left);
          break;
        case Phase.POCKETS:
          left = this.fillPockets(left);
          break;
        case Phase.WAYS_HOME:
        case Phase.WAYS_OUT:
          left = this.fillWays(left);
          break;
        case Phase.IDLE:
          break;
      }
      this.spent = budget - left;
      // A phase that did not end waits for the next tick.
      if (this.phase === before || this.phase === Phase.IDLE) break;
    }
    if (this.spent > this.spentMax) this.spentMax = this.spent;
    return this.phase === Phase.IDLE;
  }

  /** Works out every cell from the world now (tests, and what a build must equal). */
  rebuild(world: CreatureWorld, day: boolean): void {
    this.forget();
    this.dirty.fill(1);
    this.work(world, day, Number.MAX_SAFE_INTEGER);
  }

  private begin(day: boolean): void {
    // The other set lacks what the last build found.
    if (this.known) this.next.flags.set(this.live.flags);
    this.altered = !this.known || day !== this.day;
    this.day = day;
    this.done.fill(0);
    this.reading = -1;
    this.phase = Phase.READ;
  }

  /** The next chunk to read, or −1. One read in this build and changed since waits for the next. */
  private nextChunk(): number {
    for (let c = 0; c < this.dirty.length; c++) if (this.dirty[c] && !this.done[c]) return c;
    return -1;
  }

  private read(world: CreatureWorld, budget: number): number {
    let left = budget;
    for (;;) {
      if (this.reading < 0) {
        this.reading = this.nextChunk();
        if (this.reading < 0) break;
        this.dirty[this.reading] = 0;
        this.done[this.reading] = 1;
        this.column = 0;
      }
      // The part of the box in this chunk.
      const cx = (this.cx0 + (this.reading % this.cnx)) * CHUNK_SIZE;
      const cz = (this.cz0 + Math.floor(this.reading / this.cnx)) * CHUNK_SIZE;
      const gx0 = Math.max(0, cx - this.x0);
      const gx1 = Math.min(this.sx, cx - this.x0 + CHUNK_SIZE);
      const gz0 = Math.max(0, cz - this.z0);
      const gz1 = Math.min(this.sz, cz - this.z0 + CHUNK_SIZE);
      const wide = gx1 - gx0;
      const columns = wide * (gz1 - gz0);
      for (; this.column < columns; this.column++) {
        if (left < this.sy) return left;
        left -= this.sy;
        this.readColumn(world, gx0 + (this.column % wide), gz0 + Math.floor(this.column / wide));
      }
      this.reading = -1;
    }
    this.sort();
    return left;
  }

  /** One column from below: a free cell over a solid one, no water in it. */
  private readColumn(world: CreatureWorld, gx: number, gz: number): void {
    const { sy, y0, inside } = this;
    const { flags } = this.next;
    const layer = this.sx * this.sz;
    const x = this.x0 + gx;
    const z = this.z0 + gz;
    let i = gx + gz * this.sx;
    let below = world.isSolidAt(x, y0 - 1, z);
    let solid = world.isSolidAt(x, y0, z);
    for (let y = y0; y < y0 + sy; y++, i += layer) {
      const above = world.isSolidAt(x, y + 1, z);
      let now = 0;
      if (
        below &&
        !solid &&
        y >= 1 &&
        y < WORLD_HEIGHT &&
        (inside === null || inside[i] === 1) &&
        !world.isWaterAt(x, y, z)
      ) {
        const light = world.lightAt?.(x, y, z) ?? 0;
        now = FITS;
        if (!above) now |= HEAD;
        if (safeLight(light, false)) now |= LAMP;
        if (safeLight(light, true)) now |= SKY;
      }
      if ((flags[i] & READ) !== now) {
        flags[i] = now;
        this.altered = true;
      }
      below = solid;
      solid = above;
    }
    this.cellsRead += sy;
  }

  /** After the read: the standing cells in order, and which of them count. */
  private sort(): void {
    if (!this.altered) {
      this.finish(false);
      return;
    }
    const { flags, pocket } = this.next;
    this.fitCount = 0;
    for (let i = 0; i < flags.length; i++) {
      if (flags[i] === 0) continue;
      flags[i] &= READ;
      this.fits[this.fitCount++] = i;
    }
    this.cursor = 0;
    this.head = this.tail = this.start = this.edges = 0;
    if (!this.onFoot) {
      for (let k = 0; k < this.fitCount; k++) flags[this.fits[k]] |= STAND;
      this.light();
      return;
    }
    pocket.fill(NO_WAY);
    this.markEdge();
    this.phase = Phase.FOOT;
  }

  private markEdge(): void {
    const { sx, sz } = this;
    for (let gz = 0; gz < sz; gz++) {
      const step = gz === 0 || gz === sz - 1 ? 1 : Math.max(1, sx - 1);
      for (let gx = 0; gx < sx; gx += step) this.markLowest(gx + gz * sx);
    }
  }

  private markLowest(column: number): void {
    const { flags } = this.next;
    for (let i = column; i < flags.length; i += this.sx * this.sz) {
      if (!(flags[i] & FITS)) continue;
      flags[i] |= EDGE;
      return;
    }
  }

  /**
   * `onFoot`: walks from the edge, one connected piece of land after the other. A piece with
   * fewer than `DARK_EDGE_MIN` cells at the edge is the top of a tree that stands there.
   */
  private walk(budget: number): number {
    const { queue, fits } = this;
    const { flags, pocket: walked } = this.next;
    let left = budget;
    for (;;) {
      while (this.head < this.tail) {
        if (left <= 0) return 0;
        left--;
        const i = queue[this.head++];
        if (flags[i] & EDGE) this.edges++;
        for (let d = 0; d < 4; d++) {
          const j = this.step(i, d, flags, FITS);
          if (j < 0 || walked[j] !== NO_WAY) continue;
          walked[j] = 0;
          queue[this.tail++] = j;
        }
      }
      if (this.edges >= DARK_EDGE_MIN)
        for (let k = this.start; k < this.tail; k++) flags[queue[k]] |= STAND;
      this.start = this.tail;
      this.edges = 0;
      while (
        this.cursor < this.fitCount &&
        (!(flags[fits[this.cursor]] & EDGE) || walked[fits[this.cursor]] !== NO_WAY)
      )
        this.cursor++;
      if (this.cursor >= this.fitCount) break;
      walked[fits[this.cursor]] = 0;
      queue[this.tail++] = fits[this.cursor];
    }
    this.light();
    return left;
  }

  /** Which cells are lit now; every dark one is home until a lit one near it says no. */
  private light(): void {
    const { flags } = this.next;
    const safe = this.day ? LAMP | SKY : LAMP;
    for (let k = 0; k < this.fitCount; k++) {
      const i = this.fits[k];
      if (flags[i] & STAND) flags[i] |= flags[i] & safe ? SAFE : HOME;
    }
    this.cursor = 0;
    this.phase = Phase.HOMES;
  }

  /** Home: a dark cell at least `MURKLING_LIGHT_GAP` from every lit standing cell. */
  private keepOff(budget: number): number {
    const { sx, sy, sz, fits } = this;
    const { flags, homes, pocket } = this.next;
    let left = budget;
    for (; this.cursor < this.fitCount; this.cursor++) {
      if (left <= 0) return 0;
      left--;
      const i = fits[this.cursor];
      if (!(flags[i] & SAFE)) continue;
      const gx = i % sx;
      const gz = Math.floor(i / sx) % sz;
      const gy = Math.floor(i / (sx * sz));
      for (const [dx, dy, dz] of GAP) {
        const x = gx + dx;
        const y = gy + dy;
        const z = gz + dz;
        if (x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz) continue;
        flags[x + (z + y * sz) * sx] &= ~HOME;
      }
    }
    let count = 0;
    for (let k = 0; k < this.fitCount; k++) if (flags[fits[k]] & HOME) homes[count++] = fits[k];
    this.next.homeCount = count;
    this.next.pockets = 0;
    pocket.fill(NO_WAY);
    this.cursor = this.head = this.tail = 0;
    this.phase = Phase.POCKETS;
    return left;
  }

  /** Pockets: each home not reached yet floods its connected dark cells. */
  private fillPockets(budget: number): number {
    const { queue } = this;
    const { flags, homes, homeCount, pocket, home } = this.next;
    let left = budget;
    for (;;) {
      while (this.head < this.tail) {
        if (left <= 0) return 0;
        left--;
        const i = queue[this.head++];
        for (let d = 0; d < 4; d++) {
          const j = this.step(i, d, flags, STAND);
          if (j < 0 || flags[j] & SAFE || pocket[j] !== NO_WAY) continue;
          pocket[j] = pocket[i];
          queue[this.tail++] = j;
        }
      }
      while (this.cursor < homeCount && pocket[homes[this.cursor]] !== NO_WAY) this.cursor++;
      if (this.cursor >= homeCount) break;
      pocket[homes[this.cursor]] = this.next.pockets++;
      queue[this.tail++] = homes[this.cursor];
    }
    // The ways home, through the dark.
    home.fill(NO_WAY);
    this.head = this.tail = 0;
    for (let h = 0; h < homeCount; h++) {
      home[homes[h]] = 0;
      queue[this.tail++] = homes[h];
    }
    this.phase = Phase.WAYS_HOME;
    return left;
  }

  /** The ways in steps of one: home through dark cells only, out of the light through lit ones only. */
  private fillWays(budget: number): number {
    const { queue } = this;
    const { flags, home, out } = this.next;
    const lit = this.phase === Phase.WAYS_OUT;
    const way = lit ? out : home;
    let left = budget;
    while (this.head < this.tail) {
      if (left <= 0) return 0;
      left--;
      const i = queue[this.head++];
      for (let d = 0; d < 4; d++) {
        const j = this.step(i, d, flags, STAND);
        if (j < 0 || way[j] !== NO_WAY || ((flags[j] & SAFE) !== 0) !== lit) continue;
        way[j] = way[i] + 1;
        queue[this.tail++] = j;
      }
    }
    if (lit) {
      this.finish(true);
      return left;
    }
    // Out of the light, from every dark cell: also a corner too small to be a home.
    out.fill(NO_WAY);
    this.head = this.tail = 0;
    for (let k = 0; k < this.fitCount; k++) {
      const i = this.fits[k];
      if ((flags[i] & (STAND | SAFE)) !== STAND) continue;
      out[i] = 0;
      queue[this.tail++] = i;
    }
    this.phase = Phase.WAYS_OUT;
    return left;
  }

  private finish(swap: boolean): void {
    if (swap) {
      const old = this.live;
      this.live = this.next;
      this.next = old;
    }
    this.known = true;
    this.phase = Phase.IDLE;
  }

  /**
   * Whether a cell where a Murkling can stand (dark, with a dark way to a home) lies within
   * `steps` walked steps of the block (x, y, z), a fire, through light or dark.
   */
  darkWithin(x: number, y: number, z: number, steps: number): boolean {
    const { flags, pocket } = this.live;
    const met = new Set<number>();
    let edge: number[] = [];
    const go = (j: number, to: number[]): void => {
      if (j < 0 || met.has(j)) return;
      met.add(j);
      to.push(j);
    };
    // The first step is the one off the fire.
    for (const [dx, dz] of BESIDE)
      for (let dy = -1; dy <= 1; dy++) {
        const j = this.index(x + dx, y + dy, z + dz);
        if (j >= 0 && flags[j] & FITS) go(j, edge);
      }
    for (let n = 1; n <= steps && edge.length > 0; n++) {
      if (edge.some((i) => pocket[i] !== NO_WAY)) return true;
      const next: number[] = [];
      for (const i of edge) for (let d = 0; d < 4; d++) go(this.step(i, d, flags, FITS), next);
      edge = next;
    }
    return false;
  }

  // --- the hunt --------------------------------------------------------------------------

  /** Starts a new hunt: `addPrey` for each hunted player's cell, then `endHunt`. */
  beginHunt(): void {
    this.prey.fill(NO_WAY);
    this.preyTail = 0;
  }
  private preyTail = 0;

  addPrey(i: number): void {
    if (this.prey[i] !== NO_WAY) return;
    this.prey[i] = 0;
    this.huntQueue[this.preyTail++] = i;
  }

  endHunt(): void {
    const { prey, huntQueue } = this;
    const { flags } = this.live;
    let tail = this.preyTail;
    for (let head = 0; head < tail; head++) {
      const i = huntQueue[head];
      for (let d = 0; d < 4; d++) {
        const j = this.step(i, d, flags, STAND);
        if (j < 0 || prey[j] !== NO_WAY || flags[j] & SAFE) continue;
        prey[j] = prey[i] + 1;
        huntQueue[tail++] = j;
      }
    }
  }

  /**
   * The next cell down `way` from `i` (`'home'`, `'out'` or `'prey'`), as far along it as a straight line
   * from (x, z) allows; `i` itself at the end of the way or without one.
   */
  ahead(kind: 'home' | 'out' | 'prey', i: number, x: number, z: number): number {
    const { flags, home, out } = this.live;
    const way = kind === 'home' ? home : kind === 'out' ? out : this.prey;
    if (way[i] <= 0) return i;
    let at = i;
    let best = NO_WAY;
    for (let n = 0; n < 6; n++) {
      let next = NO_WAY;
      for (let d = 0; d < 4; d++) {
        const j = this.step(at, d, flags, STAND);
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
