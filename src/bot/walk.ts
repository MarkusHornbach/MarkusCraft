// The walk check (Phase 8 part B2a): where a player gets on foot without breaking a block.
//
// A breadth-first search over standing cells: an air or torch cell with a solid cube below
// and a free cell above. A step goes to a 4-neighbour at the same height, one up (a jump,
// with a free cell above the head first) or any number down (`maxDrop` limits it). Water,
// solid blocks and leaves are never entered.
import { WORLD_HEIGHT } from '../game/config';
import { Block, isSupport } from '../world/blocks';

export interface Cell {
  x: number;
  y: number;
  z: number;
}

/** What the walk reads: a block per cell and, for the light floor, block and sky light. */
export interface WalkWorld {
  block(x: number, y: number, z: number): number;
  /** Block light (0–15) of a cell. */
  blockLight?(x: number, y: number, z: number): number;
}

export interface WalkOptions {
  /** Only standing cells whose block light is above this (torch light). Off when undefined. */
  lightAbove?: number;
  /** The search stops after this many cells (default 200 000). */
  maxCells?: number;
  /** Filled with the cells of the way found, start to goal (when one is found). */
  path?: Cell[];
  /** Only cells this accepts are stood on (for example the cells of one tunnel). */
  allowed?: (x: number, y: number, z: number) => boolean;
  /** Horizontal limits (inclusive); the search never leaves them. */
  minX?: number;
  maxX?: number;
  minZ?: number;
  maxZ?: number;
  /**
   * The longest drop a step down may take (Phase 9 part B1: `FALL_FREE_BLOCKS`, no fall
   * damage); unlimited when undefined, so older proofs are unchanged.
   */
  maxDrop?: number;
  /**
   * Story 3 H12: looks first where the way leads towards this cell. Far ways are found many times
   * faster, and may be a few steps longer than the shortest.
   */
  towards?: { readonly x: number; readonly z: number };
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const KEY_OFFSET = 2 ** 20;
const KEY_SPAN = 2 ** 21;

/** Lowest cell a fall looks at. */
const FLOOR_Y = 1;

function isFree(id: number): boolean {
  return id === Block.AIR || id === Block.TORCH;
}

/** An air or torch cell with a solid cube below and a free cell above. */
export function isStanding(world: WalkWorld, x: number, y: number, z: number): boolean {
  return (
    isFree(world.block(x, y, z)) &&
    isFree(world.block(x, y + 1, z)) &&
    isSupport(world.block(x, y - 1, z))
  );
}

/** A cell as one number: text keys were a third of the bot's time. Holds for |x|, |z| < 2^20. */
function key(x: number, y: number, z: number): number {
  return ((x + KEY_OFFSET) * KEY_SPAN + (z + KEY_OFFSET)) * WORLD_HEIGHT + y;
}

/** The cells one step leads to: at the same height, one up, or down over an edge. */
function eachStep(
  world: WalkWorld,
  c: Cell,
  inside: (x: number, z: number) => boolean,
  maxDrop: number,
  visit: (x: number, y: number, z: number) => void,
): void {
  const headroom = isFree(world.block(c.x, c.y + 2, c.z));
  for (const [dx, dz] of DIRS) {
    const nx = c.x + dx;
    const nz = c.z + dz;
    if (!inside(nx, nz)) continue;
    if (isStanding(world, nx, c.y, nz)) {
      visit(nx, c.y, nz);
      continue;
    }
    // One up: a jump needs the cell above the head free on both sides.
    if (headroom && isStanding(world, nx, c.y + 1, nz) && isFree(world.block(nx, c.y + 2, nz))) {
      visit(nx, c.y + 1, nz);
      continue;
    }
    // Down: step over the edge, then fall to the first standing cell.
    if (!isFree(world.block(nx, c.y, nz)) || !isFree(world.block(nx, c.y + 1, nz))) continue;
    for (let y = c.y - 1; y >= FLOOR_Y; y--) {
      if (isFree(world.block(nx, y - 1, nz))) continue;
      if (isStanding(world, nx, y, nz) && c.y - y <= maxDrop) visit(nx, y, nz);
      break;
    }
  }
}

interface Reached extends Cell {
  readonly from: Reached | null;
  readonly steps: number;
}

/** The search that looks towards a cell first (steps so far plus steps still needed at least). */
function guided(
  world: WalkWorld,
  start: Cell,
  goal: (x: number, y: number, z: number) => boolean,
  towards: { readonly x: number; readonly z: number },
  maxCells: number,
  limits: {
    readonly inside: (x: number, z: number) => boolean;
    readonly lit: (x: number, y: number, z: number) => boolean;
    readonly maxDrop: number;
  },
): Cell[] | null {
  const seen = new Set<number>([key(start.x, start.y, start.z)]);
  const queue: (Reached[] | undefined)[] = [];
  let lowest = 0;
  const put = (at: Reached): void => {
    const cost = at.steps + Math.abs(at.x - towards.x) + Math.abs(at.z - towards.z);
    (queue[cost] ??= []).push(at);
    if (cost < lowest) lowest = cost;
  };
  put({ ...start, from: null, steps: 0 });
  while (lowest < queue.length && seen.size < maxCells) {
    const c = queue[lowest]?.pop();
    if (!c) {
      lowest++;
      continue;
    }
    if (goal(c.x, c.y, c.z)) {
      const way: Cell[] = [];
      for (let at: Reached | null = c; at; at = at.from) way.push({ x: at.x, y: at.y, z: at.z });
      return way.reverse();
    }
    eachStep(world, c, limits.inside, limits.maxDrop, (x, y, z) => {
      const k = key(x, y, z);
      if (seen.has(k) || !limits.lit(x, y, z)) return;
      seen.add(k);
      put({ x, y, z, from: c, steps: c.steps + 1 });
    });
  }
  return null;
}

/**
 * Breadth-first search from a standing cell. Returns the steps to the first cell `goal`
 * accepts (0 if the start does), or null if none is reached. A start that is not a
 * standing cell (or not lit enough) reaches nothing.
 */
export function walkTo(
  world: WalkWorld,
  start: Cell,
  goal: (x: number, y: number, z: number) => boolean,
  options: WalkOptions = {},
): number | null {
  const lightAbove = options.lightAbove;
  const allowed = options.allowed;
  const lit = (x: number, y: number, z: number): boolean =>
    (allowed === undefined || allowed(x, y, z)) &&
    (lightAbove === undefined || (world.blockLight?.(x, y, z) ?? 0) > lightAbove);
  const inside = (x: number, z: number): boolean =>
    (options.minX === undefined || x >= options.minX) &&
    (options.maxX === undefined || x <= options.maxX) &&
    (options.minZ === undefined || z >= options.minZ) &&
    (options.maxZ === undefined || z <= options.maxZ);
  if (!isStanding(world, start.x, start.y, start.z) || !lit(start.x, start.y, start.z)) {
    return null;
  }
  const maxCells = options.maxCells ?? 200_000;
  const maxDrop = options.maxDrop ?? Infinity;
  const seen = new Set<number>([key(start.x, start.y, start.z)]);
  const parents = options.path
    ? new Map<number, Cell | null>([[key(start.x, start.y, start.z), null]])
    : null;
  const { towards } = options;
  if (towards) {
    const found = guided(world, start, goal, towards, maxCells, { inside, lit, maxDrop });
    if (found) options.path?.push(...found);
    return found ? found.length - 1 : null;
  }
  let frontier: Cell[] = [start];
  let steps = 0;
  while (frontier.length > 0 && seen.size < maxCells) {
    const next: Cell[] = [];
    for (const c of frontier) {
      if (goal(c.x, c.y, c.z)) {
        if (parents && options.path) {
          const way: Cell[] = [];
          for (let at: Cell | null = c; at; at = parents.get(key(at.x, at.y, at.z)) ?? null)
            way.push(at);
          options.path.push(...way.reverse());
        }
        return steps;
      }
      eachStep(world, c, inside, maxDrop, (x, y, z) => {
        const k = key(x, y, z);
        if (seen.has(k) || !lit(x, y, z)) return;
        seen.add(k);
        parents?.set(k, c);
        next.push({ x, y, z });
      });
    }
    frontier = next;
    steps++;
  }
  return null;
}
