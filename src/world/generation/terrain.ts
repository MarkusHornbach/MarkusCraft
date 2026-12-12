// Terrain generation: a pure function from (seed, chunk coordinates) to block data.
import {
  CHUNK_SIZE,
  CHUNK_VOLUME,
  CLAY_DEPTH,
  CLAY_MIN_WATER_DEPTH,
  ROCK_HEIGHT,
  ROCK_HEIGHT_SHIFT,
  ROCK_SLOPE,
  SEA_LEVEL,
  WORLD_HEIGHT,
} from '../../game/config';
import { smoothstep } from '../../util/math';
import { createNoise2D, fbm2D, type Noise2D } from '../../util/noise';
import { deriveSeed, fnv1a, hash2Float } from '../../util/rng';
import { Block } from '../blocks';
import type { ChestState } from '../blockState';
import { chunkKey } from '../chunk';
import { ColumnCache } from './columnCache';
import { type GenStats, newGenStats } from './stats';
import { CLAY_COLUMN, markClayColumns, placeOres } from './ores';
import {
  BEACH_ABOVE,
  BEACH_BELOW,
  CONTINENT_SCALE,
  DETAIL_SCALE,
  DIRT_DEPTH,
  MAX_SURFACE,
  MIN_SURFACE,
  ROCK_JITTER,
  ROCK_SCALE,
  SALT_ROCK,
} from './terrainRules';
import { TerrainV2 } from './terrainV2';
import { TerrainV3 } from './terrainV3';
import { TerrainV4 } from './terrainV4';
import { TerrainV5 } from './terrainV5';
import type { SpawnPoint } from './spawn';
import { CLASSIC_GEN, type WorldGen, isKnownGeneratorVersion, worldGenKey } from './worldOptions';

export { isKnownGeneratorVersion } from './worldOptions';
import { TREE_CANOPY_RADIUS, hasLeaf, isTreeOrigin, trunkHeight as treeTrunkHeight } from './trees';

export { BEACH_ABOVE, BEACH_BELOW, DIRT_DEPTH, MAX_SURFACE, MIN_SURFACE } from './terrainRules';
const LAYER = CHUNK_SIZE * CHUNK_SIZE;
/** Heights of a chunk's columns plus a rim of one column, for the slope rule. */
const GRID = CHUNK_SIZE + 2;
const HEIGHT_CACHE_CHUNKS = 512;
const ROCK_COLUMN = 3;
const STONE_TOP_CACHE = 4096;

/**
 * Parts of generator version 1 that can be left out. Only tests and dev tools do that:
 * without all three the result is the Phase 1 terrain, the baseline for measurements.
 */
export interface TerrainFeatures {
  rock: boolean;
  ores: boolean;
  clay: boolean;
}
export const ALL_FEATURES: TerrainFeatures = { rock: true, ores: true, clay: true };
export const NO_FEATURES: TerrainFeatures = { rock: false, ores: false, clay: false };

/** Terrain for one world seed. Holds only seed-derived noise tables, no world state. */
export class Terrain {
  readonly seed: number;
  /** Work counters (`src/world/generation/stats.ts`). */
  readonly stats: GenStats = newGenStats();
  private readonly continent: Noise2D;
  private readonly detail: Noise2D;
  private readonly rock: Noise2D;
  // Scratch buffers of `generateChunk`, reused between calls.
  private readonly heights = new Uint8Array(GRID * GRID);
  /** Per column: `ROCK_COLUMN`, 1 where clay is possible, `CLAY_COLUMN` or 0. */
  private readonly flags = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
  /** Column heights of recently generated chunks. A cache only: it never changes results. */
  private readonly heightCache = new Map<string, Uint8Array>();
  /** `stoneTop` of recently asked columns (the radar asks the same ones again). */
  private readonly stoneTops = new ColumnCache(STONE_TOP_CACHE);

  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.continent = createNoise2D(deriveSeed(this.seed, 1));
    this.detail = createNoise2D(deriveSeed(this.seed, 2));
    this.rock = createNoise2D(deriveSeed(this.seed, 3));
  }

  /** Y of the topmost ground block (not counting water or trees) in column (x, z). */
  heightAt(x: number, z: number): number {
    this.stats.heightColumns++;
    // Low-frequency "continent" value decides between basins, plains and hill country.
    const c = fbm2D(this.continent, x * CONTINENT_SCALE, z * CONTINENT_SCALE, 3);
    const d = fbm2D(this.detail, x * DETAIL_SCALE, z * DETAIL_SCALE, 5);
    const base = SEA_LEVEL + 3 + c * 26;
    // Plains stay gentle; the amplitude grows where the continent value is high.
    const amplitude = 5 + 40 * smoothstep(0.05, 0.75, c);
    // Hills only rise (ridged upward), so plains do not get pits of the same depth.
    const hills = amplitude * (d * 0.6 + Math.abs(d) * 0.4);
    const h = Math.round(base + hills);
    return h < MIN_SURFACE ? MIN_SURFACE : h > MAX_SURFACE ? MAX_SURFACE : h;
  }

  /** True if the ground surface of the column is below the water surface. */
  isUnderWater(x: number, z: number): boolean {
    return this.heightAt(x, z) < SEA_LEVEL;
  }

  /** Trunk height of the tree rooted in column (x, z), or 0 if there is none. */
  treeAt(x: number, z: number): number {
    if (!isTreeOrigin(this.seed, x, z)) return 0;
    // Trees need grass: above the beach band and not on bare rock.
    if (this.heightAt(x, z) <= SEA_LEVEL + BEACH_ABOVE) return 0;
    if (this.isRock(x, z)) return 0;
    return treeTrunkHeight(this.seed, x, z);
  }

  /** True if the top block of the column is grass. */
  isGrass(x: number, z: number): boolean {
    return this.heightAt(x, z) > SEA_LEVEL + BEACH_ABOVE && !this.isRock(x, z);
  }

  /**
   * Whether land of height `h` in column (x, z) lies above the rock line: high ground is
   * bare stone. The line wanders by a low-frequency noise and a little per column.
   */
  private aboveRockLine(h: number, x: number, z: number): boolean {
    const reach = ROCK_HEIGHT_SHIFT + ROCK_JITTER;
    // Decided without the noise for most columns.
    if (h < ROCK_HEIGHT - reach) return false;
    if (h >= ROCK_HEIGHT + reach) return true;
    const shift = this.rock(x * ROCK_SCALE, z * ROCK_SCALE) * ROCK_HEIGHT_SHIFT;
    const jitter = (hash2Float(this.seed ^ SALT_ROCK, x, z) * 2 - 1) * ROCK_JITTER;
    return h >= ROCK_HEIGHT + shift + jitter;
  }

  /**
   * True if the land column has a bare stone surface: high ground, or a step of
   * `ROCK_SLOPE` or more to one of its four neighbours. Columns under water are never rock.
   */
  isRock(x: number, z: number): boolean {
    const h = this.cachedHeightAt(x, z);
    if (h < SEA_LEVEL) return false;
    if (this.aboveRockLine(h, x, z)) return true;
    return this.rockOf(
      h,
      x,
      z,
      this.cachedHeightAt(x + 1, z),
      this.cachedHeightAt(x - 1, z),
      this.cachedHeightAt(x, z + 1),
      this.cachedHeightAt(x, z - 1),
    );
  }

  /**
   * The rock rule of a land column of height `h` with its four neighbours' heights: the
   * one decision of `generateChunk` and `isRock`.
   */
  private rockOf(
    h: number,
    x: number,
    z: number,
    e: number,
    w: number,
    s: number,
    n: number,
  ): boolean {
    return (
      h >= SEA_LEVEL &&
      (this.aboveRockLine(h, x, z) ||
        Math.abs(h - e) >= ROCK_SLOPE ||
        Math.abs(h - w) >= ROCK_SLOPE ||
        Math.abs(h - s) >= ROCK_SLOPE ||
        Math.abs(h - n) >= ROCK_SLOPE)
    );
  }

  /** Highest stone cell of the column before the ores (rock: its height; else below the soil). */
  stoneTop(x: number, z: number): number {
    return this.stoneTops.get(x, z, this.computeStoneTop);
  }

  private readonly computeStoneTop = (x: number, z: number): number => {
    const h = this.cachedHeightAt(x, z);
    return this.isRock(x, z) ? h : h - DIRT_DEPTH - 1;
  };

  /** True if generation leaves stone in the cell before the ores are placed. */
  oreHost(x: number, y: number, z: number): boolean {
    return y >= 1 && y <= this.stoneTop(x, z);
  }

  /** Cached column heights of a chunk; 0 marks a column that was not computed yet. */
  private heightsOf(cx: number, cz: number): Uint8Array {
    const cache = this.heightCache;
    const key = chunkKey(cx, cz);
    let heights = cache.get(key);
    if (!heights) {
      // Drop the oldest entry when full.
      if (cache.size >= HEIGHT_CACHE_CHUNKS) {
        for (const oldest of cache.keys()) {
          cache.delete(oldest);
          break;
        }
      }
      heights = new Uint8Array(LAYER);
      cache.set(key, heights);
    }
    return heights;
  }

  /** `heightAt` through the cache: neighbouring chunks ask for the same columns again. */
  private cachedHeightAt(x: number, z: number): number {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const heights = this.heightsOf(cx, cz);
    const i = x - cx * CHUNK_SIZE + (z - cz * CHUNK_SIZE) * CHUNK_SIZE;
    let h = heights[i];
    if (h === 0) heights[i] = h = this.heightAt(x, z);
    return h;
  }

  /**
   * Fills `heights` with the ground heights of the chunk and, for the slope rule, of the
   * columns around it (the four corners of the rim are never read). Returns the highest
   * column of the chunk.
   */
  private fillHeights(cx: number, cz: number, withRim: boolean): number {
    const heights = this.heights;
    const x0 = cx * CHUNK_SIZE;
    const z0 = cz * CHUNK_SIZE;
    const own = withRim ? this.heightsOf(cx, cz) : null;
    let max = 0;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const i = lx + lz * CHUNK_SIZE;
        let h = own ? own[i] : 0;
        if (h === 0) {
          h = this.heightAt(x0 + lx, z0 + lz);
          if (own) own[i] = h;
        }
        heights[lx + 1 + (lz + 1) * GRID] = h;
        if (h > max) max = h;
      }
    }
    if (!withRim) return max;

    // The rim columns belong to the four neighbours. What is computed here is kept in
    // the cache, so the neighbour does not compute it again when it is generated.
    const west = this.heightsOf(cx - 1, cz);
    const east = this.heightsOf(cx + 1, cz);
    const north = this.heightsOf(cx, cz - 1);
    const south = this.heightsOf(cx, cz + 1);
    const last = CHUNK_SIZE - 1;
    for (let i = 0; i < CHUNK_SIZE; i++) {
      let h = west[last + i * CHUNK_SIZE];
      if (h === 0) west[last + i * CHUNK_SIZE] = h = this.heightAt(x0 - 1, z0 + i);
      heights[(i + 1) * GRID] = h;
      h = east[i * CHUNK_SIZE];
      if (h === 0) east[i * CHUNK_SIZE] = h = this.heightAt(x0 + CHUNK_SIZE, z0 + i);
      heights[GRID - 1 + (i + 1) * GRID] = h;
      h = north[i + last * CHUNK_SIZE];
      if (h === 0) north[i + last * CHUNK_SIZE] = h = this.heightAt(x0 + i, z0 - 1);
      heights[i + 1] = h;
      h = south[i];
      if (h === 0) south[i] = h = this.heightAt(x0 + i, z0 + CHUNK_SIZE);
      heights[i + 1 + (GRID - 1) * GRID] = h;
    }
    return max;
  }

  generateChunk(cx: number, cz: number, features: TerrainFeatures = ALL_FEATURES): Uint8Array {
    this.stats.chunks++;
    const blocks = new Uint8Array(CHUNK_VOLUME);
    const x0 = cx * CHUNK_SIZE;
    const z0 = cz * CHUNK_SIZE;

    const heights = this.heights;
    const maxHeight = this.fillHeights(cx, cz, features.rock);

    const flags = this.flags;
    let deepWater = false;
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const g = lx + 1 + (lz + 1) * GRID;
        const h = heights[g];
        const column = lx + lz * CHUNK_SIZE;
        const rock =
          features.rock &&
          this.rockOf(
            h,
            x0 + lx,
            z0 + lz,
            heights[g + 1],
            heights[g - 1],
            heights[g + GRID],
            heights[g - GRID],
          );
        blocks[column] = Block.BEDROCK;
        if (rock) {
          flags[column] = ROCK_COLUMN;
          for (let y = 1; y <= h; y++) blocks[column + y * LAYER] = Block.STONE;
          continue;
        }
        // Clay is possible where the water above the bed is deep enough.
        const deep = SEA_LEVEL - h >= CLAY_MIN_WATER_DEPTH;
        flags[column] = deep ? 1 : 0;
        if (deep) deepWater = true;
        const beach = h >= SEA_LEVEL - BEACH_BELOW && h <= SEA_LEVEL + BEACH_ABOVE;
        const soil = beach ? Block.SAND : Block.DIRT;
        const top = beach ? Block.SAND : h < SEA_LEVEL ? Block.DIRT : Block.GRASS;
        const stoneTop = h - DIRT_DEPTH - 1;
        for (let y = 1; y <= stoneTop; y++) blocks[column + y * LAYER] = Block.STONE;
        for (let y = Math.max(1, stoneTop + 1); y < h; y++) blocks[column + y * LAYER] = soil;
        blocks[column + h * LAYER] = top;
        for (let y = h + 1; y <= SEA_LEVEL; y++) blocks[column + y * LAYER] = Block.WATER;
      }
    }

    if (features.clay && deepWater) {
      markClayColumns(this.seed, x0, z0, flags);
      for (let column = 0; column < LAYER; column++) {
        if (flags[column] !== CLAY_COLUMN) continue;
        const h = heights[(column % CHUNK_SIZE) + 1 + (Math.floor(column / CHUNK_SIZE) + 1) * GRID];
        for (let y = h; y > h - CLAY_DEPTH; y--) blocks[column + y * LAYER] = Block.CLAY;
      }
    }
    if (features.ores) placeOres(this.seed, blocks, x0, z0, maxHeight);
    this.placeTrees(blocks, x0, z0, features.rock);
    return blocks;
  }

  /**
   * Adds every tree whose trunk or canopy touches this chunk. Origins up to the canopy
   * radius outside the border are evaluated, so both sides of a border agree.
   */
  private placeTrees(blocks: Uint8Array, x0: number, z0: number, rockRule: boolean): void {
    const r = TREE_CANOPY_RADIUS;
    for (let oz = z0 - r; oz < z0 + CHUNK_SIZE + r; oz++) {
      for (let ox = x0 - r; ox < x0 + CHUNK_SIZE + r; ox++) {
        if (!isTreeOrigin(this.seed, ox, oz)) continue;
        const inside = ox >= x0 && ox < x0 + CHUNK_SIZE && oz >= z0 && oz < z0 + CHUNK_SIZE;
        // Inside the chunk the height and the rock flag are already known.
        const ground = inside
          ? this.heights[ox - x0 + 1 + (oz - z0 + 1) * GRID]
          : rockRule
            ? this.cachedHeightAt(ox, oz)
            : this.heightAt(ox, oz);
        if (ground <= SEA_LEVEL + BEACH_ABOVE) continue;
        if (rockRule) {
          const rock = inside
            ? this.flags[ox - x0 + (oz - z0) * CHUNK_SIZE] === ROCK_COLUMN
            : this.isRock(ox, oz);
          if (rock) continue;
        }
        const trunk = treeTrunkHeight(this.seed, ox, oz);
        const topLog = ground + trunk;

        // Leaves first; they only fill air, so terrain and other trunks stay intact.
        for (let dy = -2; dy <= 1; dy++) {
          const y = topLog + dy;
          if (y >= WORLD_HEIGHT) continue;
          for (let dz = -r; dz <= r; dz++) {
            const lz = oz + dz - z0;
            if (lz < 0 || lz >= CHUNK_SIZE) continue;
            for (let dx = -r; dx <= r; dx++) {
              const lx = ox + dx - x0;
              if (lx < 0 || lx >= CHUNK_SIZE) continue;
              if (!hasLeaf(this.seed, ox, oz, dx, dy, dz)) continue;
              const i = lx + lz * CHUNK_SIZE + y * LAYER;
              if (blocks[i] === Block.AIR) blocks[i] = Block.LEAVES;
            }
          }
        }

        // Logs win over leaves, which makes the result independent of tree order.
        const lx = ox - x0;
        const lz = oz - z0;
        if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
          for (let y = ground + 1; y <= topLog && y < WORLD_HEIGHT; y++) {
            blocks[lx + lz * CHUNK_SIZE + y * LAYER] = Block.LOG;
          }
        }
      }
    }
  }
}

/**
 * A place the radar points at (Phase 8 part B2b): a mine shaft, a cave entrance or (Phase 8
 * part B3b, generator 4) a shaft's loot chest.
 */
export interface Place {
  kind: 'shaft' | 'cave' | 'chest';
  /**
   * Shaft: the log column at the collar's height; cave: the mouth's lowest air cell open to
   * the sky; chest: the chest's cell.
   */
  x: number;
  y: number;
  z: number;
}

/** What every generator version offers the spawn search, the game and the tools. */
export interface TerrainSource {
  readonly seed: number;
  /** Set (and true) when the spawn search should look for wood near the start point. */
  readonly wantsWood?: boolean;
  heightAt(x: number, z: number): number;
  isUnderWater(x: number, z: number): boolean;
  isGrass(x: number, z: number): boolean;
  isRock(x: number, z: number): boolean;
  treeAt(x: number, z: number): number;
  /**
   * True if generation leaves stone in the cell before the ores are placed: where a vein
   * can put its ore. A generator with caves adds its cave test here.
   */
  oreHost(x: number, y: number, z: number): boolean;
  generateChunk(cx: number, cz: number): Uint8Array;
  /**
   * A generator whose spawn has rules of its own (version 3: no cave below it, shafts
   * placed from it) works it out here, through `findSpawn`; `findSpawn` returns it.
   */
  spawnPoint?(): SpawnPoint;
  /**
   * Appends the places whose cell lies in the area (inclusive), shafts first, each kind in
   * a fixed order; worked out like generation, without generating blocks. Absent: none
   * (versions 1 and 2).
   */
  placesIn?(minX: number, minZ: number, maxX: number, maxZ: number, out: Place[]): void;
  /**
   * The derived contents of a generated loot chest in cell (x, y, z), or null where the
   * generator puts none (Phase 8 part B3b; absent before version 4).
   */
  lootAt?(x: number, y: number, z: number): ChestState | null;
}

const terrains = new Map<string, TerrainSource>();
const TERRAIN_CACHE_SIZE = 4;

/**
 * Returns the (cached) terrain of a seed and generator; the noise tables are built once
 * per pair. Without `gen` it is generator version 1.
 */
export function getTerrain(seed: number, gen: WorldGen = CLASSIC_GEN): TerrainSource {
  if (!isKnownGeneratorVersion(gen.version)) {
    throw new Error(`Unknown generator version ${gen.version}`);
  }
  const key = `${seed >>> 0}/${worldGenKey(gen)}`;
  let terrain = terrains.get(key);
  if (!terrain) {
    // A few stay cached (switching between worlds); the oldest one is dropped.
    if (terrains.size >= TERRAIN_CACHE_SIZE) {
      for (const oldest of terrains.keys()) {
        terrains.delete(oldest);
        break;
      }
    }
    terrain = makeTerrain(seed, gen);
    terrains.set(key, terrain);
  }
  return terrain;
}

/** A new terrain of a seed and generator (generator 5 wraps a fresh one of its base). */
function makeTerrain(seed: number, gen: WorldGen): TerrainSource {
  switch (gen.version) {
    case 1:
      return new Terrain(seed);
    case 2:
      return new TerrainV2(seed, gen.options);
    case 3:
      return new TerrainV3(seed, gen.options);
    case 4:
      return new TerrainV4(seed, gen.options);
    case 5:
      return new TerrainV5(makeTerrain(seed, gen.base), gen.story);
  }
}

/**
 * Pure chunk generator: depends only on its arguments. `gen` is the generator stored with
 * the world; a later version that changes the terrain must keep the older ones working.
 */
export function generateChunk(seed: number, cx: number, cz: number, gen: WorldGen): Uint8Array {
  return getTerrain(seed, gen).generateChunk(cx, cz);
}

/**
 * 32-bit FNV-1a checksum over the block data of the 3 × 3 chunks around the origin. Two
 * devices that compute the same value generate the same terrain for the seed.
 */
export function terrainChecksum(seed: number, gen: WorldGen): number {
  return terrainChecksumAt(seed, gen, 0, 0);
}

/** The same checksum over the 3 × 3 chunks around chunk (cx, cz). */
export function terrainChecksumAt(seed: number, gen: WorldGen, cx: number, cz: number): number {
  let hash: number | undefined;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      hash = fnv1a(generateChunk(seed, cx + dx, cz + dz, gen), hash);
    }
  }
  return hash ?? 0;
}
