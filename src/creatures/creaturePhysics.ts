// Creature physics: a box step with gravity and axis-by-axis collision, and the terrain rules.
import {
  CHUNK_SIZE,
  CREATURE_HOP_SPEED,
  CREATURE_MAX_DROP,
  GRAVITY,
  MAX_FALL_SPEED,
  WORLD_HEIGHT,
} from '../game/config';
import { BLOCK_SOLID, Block } from '../world/blocks';
import { type Chunk, blockIndex, toChunkCoord, toLocalCoord } from '../world/chunk';
import { LIGHT_OPEN_SKY } from '../world/light/lightRules';
import type { World } from '../world/World';

/** What creatures know of the world, at integer block coordinates. */
export interface CreatureWorld {
  /** `BLOCK_SOLID` (leaves are solid for creatures); a cell of an unloaded chunk is solid. */
  isSolidAt(x: number, y: number, z: number): boolean;
  isWaterAt(x: number, y: number, z: number): boolean;
  isLoaded(cx: number, cz: number): boolean;
  /**
   * Trial 1d: the packed light of a cell (`packLight`), 0 where the chunk is not lit; and the
   * stamp of a chunk's last change of blocks or light, −1 while it is not loaded and lit.
   * Left out: a world without dark areas, or (a room's host) one that has them in `darkView`.
   */
  lightAt?(x: number, y: number, z: number): number;
  changedAt?(cx: number, cz: number): number;
  /**
   * Story 3 H2, a room's host: the one world a dark area (its id) is read from this tick, its own
   * or the side world, with `lightAt` and `changedAt`. A change of world changes the stamps.
   */
  darkView?(area: number): CreatureWorld;
  /**
   * A room's host (Phase 9A2): chunks of the area around (x, z) that it would read from
   * blocks generated on the side (`FarReader`), and how many of those its awake camps may
   * use together. Left out on a screen's own world: waking costs nothing.
   */
  wakeCost?(x: number, z: number, reach: number): number;
  readonly wakeBudget?: number;
}

/** Slots of the creature view's chunk cache (direct-mapped on the low bits of cx, cz). */
const VIEW_SLOTS_BITS = 3;
const VIEW_SLOTS = 1 << (2 * VIEW_SLOTS_BITS);
const VIEW_MASK = (1 << VIEW_SLOTS_BITS) - 1;

/**
 * A `CreatureWorld` over the blocks of a `World`. Chunk lookups are cached until the set of
 * loaded chunks changes (`World.chunkEpoch`): `World.getChunk` builds a string key on every
 * miss, which the creature tick must not do.
 */
export function creatureWorldOf(world: World): CreatureWorld {
  const keysX = new Int32Array(VIEW_SLOTS);
  const keysZ = new Int32Array(VIEW_SLOTS);
  const filled = new Uint8Array(VIEW_SLOTS);
  const chunks: (Chunk | null)[] = new Array<Chunk | null>(VIEW_SLOTS).fill(null);
  let epoch = -1;
  const chunkOf = (cx: number, cz: number): Chunk | null => {
    if (epoch !== world.chunkEpoch) {
      filled.fill(0);
      epoch = world.chunkEpoch;
    }
    const slot = (cx & VIEW_MASK) | ((cz & VIEW_MASK) << VIEW_SLOTS_BITS);
    if (filled[slot] === 1 && keysX[slot] === cx && keysZ[slot] === cz) return chunks[slot];
    const chunk = world.getChunk(cx, cz) ?? null;
    keysX[slot] = cx;
    keysZ[slot] = cz;
    chunks[slot] = chunk;
    filled[slot] = 1;
    return chunk;
  };
  const blockAt = (x: number, y: number, z: number, outside: number): number => {
    if (y >= WORLD_HEIGHT) return Block.AIR;
    if (y < 0) return Block.BEDROCK;
    const chunk = chunkOf(toChunkCoord(x), toChunkCoord(z));
    if (!chunk) return outside;
    return chunk.blocks[blockIndex(toLocalCoord(x), y, toLocalCoord(z))];
  };
  return {
    // An unloaded cell reads as bedrock (solid), never as water.
    isSolidAt: (x, y, z) => BLOCK_SOLID[blockAt(x, y, z, Block.BEDROCK)] === 1,
    isWaterAt: (x, y, z) => blockAt(x, y, z, Block.AIR) === Block.WATER,
    isLoaded: (cx, cz) => chunkOf(cx, cz) !== null,
    lightAt: (x, y, z) => {
      if (y >= WORLD_HEIGHT) return LIGHT_OPEN_SKY;
      const light = y < 0 ? null : chunkOf(toChunkCoord(x), toChunkCoord(z))?.light;
      return light ? light[blockIndex(toLocalCoord(x), y, toLocalCoord(z))] : 0;
    },
    changedAt: (cx, cz) => {
      const chunk = chunkOf(cx, cz);
      return chunk?.light ? chunk.changed : -1;
    },
  };
}

/** The moving part of a creature, as physics sees it. */
export interface CreatureBody {
  /** Feet: the bottom centre of the box. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  width: number;
  height: number;
  /** A walker steps up one block by itself; a hopper hops while it moves. */
  hops: boolean;
  onGround: boolean;
}

const EPS = 1e-6;
/** Whether the current `stepCreature` may still step up (module state: no allocation). */
let canStep = false;
/** Largest move of one sub-step, so a fast fall never passes through a block. */
const MAX_SUBSTEP = 0.45;

/** Whether the box with feet at (x, y, z) overlaps a solid cell. */
export function boxHitsSolid(
  world: CreatureWorld,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
): boolean {
  const half = width / 2;
  const x0 = Math.floor(x - half + EPS);
  const x1 = Math.floor(x + half - EPS);
  const y0 = Math.floor(y + EPS);
  const y1 = Math.floor(y + height - EPS);
  const z0 = Math.floor(z - half + EPS);
  const z1 = Math.floor(z + half - EPS);
  for (let by = y0; by <= y1; by++) {
    for (let bz = z0; bz <= z1; bz++) {
      for (let bx = x0; bx <= x1; bx++) if (world.isSolidAt(bx, by, bz)) return true;
    }
  }
  return false;
}

/** Cells of head room a box of this height needs. */
export function headCells(height: number): number {
  return Math.ceil(height - EPS);
}

/**
 * One step of `dt` seconds: gravity, the hop, then y, x and z in turn with collision. A
 * walker blocked sideways on the ground steps up one block if the box fits there.
 * Allocates nothing.
 */
export function stepCreature(body: CreatureBody, world: CreatureWorld, dt: number): void {
  const moving = body.vx !== 0 || body.vz !== 0;
  if (body.hops && body.onGround && moving) body.vy = CREATURE_HOP_SPEED;
  body.vy -= GRAVITY * dt;
  if (body.vy < -MAX_FALL_SPEED) body.vy = -MAX_FALL_SPEED;
  const dy = body.vy * dt;
  const dx = body.vx * dt;
  const dz = body.vz * dt;
  // Plain comparisons: `Math.max` with three arguments may allocate.
  let largest = dx < 0 ? -dx : dx;
  const ay = dy < 0 ? -dy : dy;
  const az = dz < 0 ? -dz : dz;
  if (ay > largest) largest = ay;
  if (az > largest) largest = az;
  const steps = largest > MAX_SUBSTEP ? Math.ceil(largest / MAX_SUBSTEP) : 1;
  // At most one step up per step: x and z must not each climb a block.
  canStep = body.onGround && !body.hops;
  body.onGround = false;
  for (let i = 0; i < steps; i++) {
    moveY(body, world, dy / steps);
    moveX(body, world, dx / steps);
    moveZ(body, world, dz / steps);
  }
  if (body.y < 0) body.y = 0;
}

function moveY(body: CreatureBody, world: CreatureWorld, d: number): void {
  if (d === 0) return;
  const y = body.y + d;
  if (!boxHitsSolid(world, body.x, y, body.z, body.width, body.height)) {
    body.y = y;
    return;
  }
  if (d < 0) {
    // Lands on the top of the block below.
    body.y = Math.floor(y + EPS) + 1;
    body.onGround = true;
  } else {
    body.y = Math.floor(y + body.height - EPS) - body.height;
  }
  body.vy = 0;
}

function stepUp(body: CreatureBody, world: CreatureWorld, x: number, z: number): boolean {
  const up = Math.floor(body.y + EPS) + 1;
  if (up + body.height > WORLD_HEIGHT) return false;
  if (boxHitsSolid(world, body.x, up, body.z, body.width, body.height)) return false;
  if (boxHitsSolid(world, x, up, z, body.width, body.height)) return false;
  body.x = x;
  body.z = z;
  body.y = up;
  canStep = false;
  return true;
}

function moveX(body: CreatureBody, world: CreatureWorld, d: number): void {
  if (d === 0) return;
  const x = body.x + d;
  if (!boxHitsSolid(world, x, body.y, body.z, body.width, body.height)) {
    body.x = x;
    return;
  }
  if (canStep && stepUp(body, world, x, body.z)) return;
  const half = body.width / 2;
  body.x =
    d > 0 ? Math.floor(x + half - EPS) - half - EPS : Math.floor(x - half + EPS) + 1 + half + EPS;
  body.vx = 0;
}

function moveZ(body: CreatureBody, world: CreatureWorld, d: number): void {
  if (d === 0) return;
  const z = body.z + d;
  if (!boxHitsSolid(world, body.x, body.y, z, body.width, body.height)) {
    body.z = z;
    return;
  }
  if (canStep && stepUp(body, world, body.x, z)) return;
  const half = body.width / 2;
  body.z =
    d > 0 ? Math.floor(z + half - EPS) - half - EPS : Math.floor(z - half + EPS) + 1 + half + EPS;
  body.vz = 0;
}

/** Returned by `canEnter` for a column a creature must not walk into. */
export const NO_ENTRY = -1;

/**
 * The terrain rules: where a creature standing on feet cell `fromY` of column (fromX,
 * fromZ) would stand in the neighbouring column (toX, toZ), or `NO_ENTRY`. At most one step
 * up; never a feet or below-feet cell of water; never a drop of more than
 * `CREATURE_MAX_DROP`; head room for `cells` cells. Unloaded chunks are solid: never entered.
 */
export function canEnter(
  world: CreatureWorld,
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toZ: number,
  cells: number,
): number {
  if (!world.isLoaded(toChunkCoord(toX), toChunkCoord(toZ))) return NO_ENTRY;
  let feet: number;
  if (world.isSolidAt(toX, fromY, toZ)) {
    // A step up: room above the target block and above the creature's own head.
    feet = fromY + 1;
    if (world.isSolidAt(fromX, fromY + cells, fromZ)) return NO_ENTRY;
  } else {
    feet = NO_ENTRY;
    for (let y = fromY; y >= fromY - CREATURE_MAX_DROP; y--) {
      if (world.isWaterAt(toX, y, toZ)) return NO_ENTRY;
      if (world.isSolidAt(toX, y - 1, toZ)) {
        feet = y;
        break;
      }
    }
    if (feet === NO_ENTRY) return NO_ENTRY;
  }
  if (feet + cells > WORLD_HEIGHT) return NO_ENTRY;
  for (let i = 0; i < cells; i++) if (world.isSolidAt(toX, feet + i, toZ)) return NO_ENTRY;
  if (world.isWaterAt(toX, feet, toZ) || world.isWaterAt(toX, feet - 1, toZ)) return NO_ENTRY;
  return feet;
}

/** Whether a creature `cells` tall can stand with its feet in cell (x, y, z). */
export function isStandingCell(
  world: CreatureWorld,
  x: number,
  y: number,
  z: number,
  cells: number,
): boolean {
  if (y < 1 || y + cells > WORLD_HEIGHT) return false;
  if (!world.isSolidAt(x, y - 1, z)) return false;
  if (world.isWaterAt(x, y, z) || world.isWaterAt(x, y - 1, z)) return false;
  for (let i = 0; i < cells; i++) if (world.isSolidAt(x, y + i, z)) return false;
  return true;
}

/** The highest standing cell of column (x, z) from `top` down to `bottom`, or `NO_ENTRY`. */
export function standingIn(
  world: CreatureWorld,
  x: number,
  z: number,
  top: number,
  bottom: number,
  cells: number,
): number {
  for (let y = top; y >= bottom; y--) if (isStandingCell(world, x, y, z, cells)) return y;
  return NO_ENTRY;
}

/** Whether every chunk within `reach` of column (x, z) is loaded. */
export function areaLoaded(world: CreatureWorld, x: number, z: number, reach: number): boolean {
  const cx0 = Math.floor((x - reach) / CHUNK_SIZE);
  const cx1 = Math.floor((x + reach) / CHUNK_SIZE);
  const cz0 = Math.floor((z - reach) / CHUNK_SIZE);
  const cz1 = Math.floor((z + reach) / CHUNK_SIZE);
  for (let cz = cz0; cz <= cz1; cz++) {
    for (let cx = cx0; cx <= cx1; cx++) if (!world.isLoaded(cx, cz)) return false;
  }
  return true;
}
